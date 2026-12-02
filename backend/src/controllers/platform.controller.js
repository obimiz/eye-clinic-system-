import PlatformUser from "../models/platformUser.model.js";
import PlatformSettings, { getPlatformSettings } from "../models/platformSettings.model.js";
import Organization from "../models/organization.model.js";
import Subscription from "../models/subscription.model.js";
import SubscriptionPlan from "../models/subscriptionPlan.model.js";
import BillingTransaction from "../models/billingTransaction.model.js";
import Branch from "../models/branch.model.js";
import User from "../models/user.model.js";
import AuditLog from "../models/auditLog.model.js";
import { generatePlatformToken } from "../utils/generateToken.js";
import { clearPlatformAuthCookies, setPlatformAuthCookies } from "../utils/cookies.js";
import { getPagination, escapeRegex, isValidObjectId } from "../utils/requestHelpers.js";
import { writePlatformAudit } from "../utils/audit.js";
import { getSmtpConfig } from "../config/env.js";
import { validateOwnerPassword } from "../seed/platformOwner.seed.js";

const PLAN_LIMITS = {
  starter: { branches: 1, staff: 10, monthlyPatients: 500 },
  professional: { branches: 5, staff: 50, monthlyPatients: 5000 },
  enterprise: { branches: 100, staff: 1000, monthlyPatients: 100000 },
};

const VALID_ORG_STATUSES = ["trial", "active", "past_due", "suspended", "cancelled"];
const VALID_PLANS = ["starter", "professional", "enterprise"];
const VALID_PLATFORM_ROLES = ["PLATFORM_OWNER", "PLATFORM_ADMIN", "PLATFORM_SUPPORT"];

const mapOrgToSubscriptionStatus = (orgStatus) => {
  if (orgStatus === "trial") return "trialing";
  if (orgStatus === "suspended") return "paused";
  if (orgStatus === "past_due") return "past_due";
  if (orgStatus === "cancelled") return "cancelled";
  return "active";
};

/**
 * Computes estimated Monthly Recurring Revenue (in minor units / kobo)
 * strictly from currently active subscriptions using their preserved historical
 * priceMinor snapshot (falling back to a matching active SubscriptionPlan only
 * when legacy subscriptions lack a stored priceMinor). Never fabricates figures.
 */
export const computeEstimatedMrrMinor = (activeSubscriptions = [], planRows = []) => {
  const planByCode = new Map(
    planRows.map((plan) => [String(plan.code || "").toUpperCase(), plan])
  );
  let totalMinor = 0;

  for (const sub of activeSubscriptions) {
    if (sub.status !== "active") continue;
    let priceMinor = typeof sub.priceMinor === "number" && sub.priceMinor >= 0 ? sub.priceMinor : null;
    let interval = sub.billingInterval || "MONTHLY";

    if (priceMinor === null) {
      const code = String(sub.planCode || sub.plan || "").toUpperCase();
      const matched = planByCode.get(code);
      if (matched && typeof matched.priceMinor === "number" && matched.priceMinor >= 0) {
        priceMinor = matched.priceMinor;
        interval = matched.billingInterval || "MONTHLY";
      }
    }

    if (priceMinor === null || priceMinor <= 0) continue;
    totalMinor += interval === "YEARLY" ? Math.round(priceMinor / 12) : priceMinor;
  }

  return totalMinor;
};

const buildLastMonthsBuckets = (count = 6, now = new Date()) => {
  const buckets = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }).format(dt);
    buckets.push({ key, label, count: 0 });
  }
  return buckets;
};

const login = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await PlatformUser.findOne({ email }).select("+password");
    if (!user || user.status !== "ACTIVE" || !(await user.matchPassword(password))) {
      await writePlatformAudit(
        req,
        "PLATFORM_LOGIN_FAILED",
        "PlatformUser",
        user?._id,
        { email },
        { category: "AUTHENTICATION", severity: "WARNING", description: "Invalid platform credentials", platformUser: user || undefined }
      ).catch(() => {});
      return res.status(401).json({ message: "Invalid platform credentials" });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = generatePlatformToken(user);
    setPlatformAuthCookies(res, token);

    await writePlatformAudit(
      req,
      "PLATFORM_LOGIN_SUCCESS",
      "PlatformUser",
      user._id,
      { email: user.email },
      { category: "AUTHENTICATION", severity: "INFO", description: "Platform user signed in", platformUser: user }
    ).catch(() => {});

    return res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch {
    return res.status(500).json({ message: "Unable to sign in" });
  }
};

const logout = async (req, res) => {
  try {
    await writePlatformAudit(
      req,
      "PLATFORM_LOGOUT",
      "PlatformUser",
      req.platformUser?._id,
      { email: req.platformUser?.email },
      { category: "AUTHENTICATION", severity: "INFO", description: "Platform user signed out" }
    ).catch(() => {});
    clearPlatformAuthCookies(res);
    return res.json({ message: "Platform session ended" });
  } catch {
    return res.status(500).json({ message: "Unable to sign out" });
  }
};

const me = async (req, res) => {
  const user = req.platformUser;
  return res.json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
    },
  });
};

const dashboard = async (req, res) => {
  try {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const sixMonthsStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

    const [
      total,
      active,
      trialing,
      expiredTrials,
      pastDue,
      suspended,
      cancelled,
      newThisMonth,
      newLast30Days,
      monthPaymentsAgg,
      totalPaymentsAgg,
      activeSubs,
      planRows,
      trendAgg,
      upcomingExpiringOrgs,
      recentRegistrations,
      recentPayments,
    ] = await Promise.all([
      Organization.countDocuments(),
      Organization.countDocuments({ status: "active" }),
      Organization.countDocuments({ status: "trial", $or: [{ trialEndsAt: { $gte: now } }, { trialEndsAt: null }] }),
      Organization.countDocuments({ status: "trial", trialEndsAt: { $lt: now } }),
      Organization.countDocuments({ status: "past_due" }),
      Organization.countDocuments({ status: "suspended" }),
      Organization.countDocuments({ status: "cancelled" }),
      Organization.countDocuments({ createdAt: { $gte: monthStart } }),
      Organization.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      BillingTransaction.aggregate([
        { $match: { status: "successful", createdAt: { $gte: monthStart } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      BillingTransaction.aggregate([
        { $match: { status: "successful" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Subscription.find({ status: "active" }).select("status plan planCode priceMinor billingInterval currency").lean(),
      SubscriptionPlan.find({ isActive: true }).select("code priceMinor billingInterval currency").lean(),
      Organization.aggregate([
        { $match: { createdAt: { $gte: sixMonthsStart } } },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
      ]),
      Organization.find({
        $or: [
          { status: "trial", trialEndsAt: { $gte: now, $lte: fourteenDaysAhead } },
          { status: "active", subscriptionEndsAt: { $gte: now, $lte: fourteenDaysAhead } },
        ],
      })
        .select("name slug status plan billingEmail trialEndsAt subscriptionEndsAt")
        .sort({ trialEndsAt: 1, subscriptionEndsAt: 1 })
        .limit(10)
        .lean(),
      Organization.find()
        .select("name slug status plan billingEmail trialEndsAt subscriptionEndsAt createdAt")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      BillingTransaction.find()
        .populate("organization", "name slug")
        .select("organization txRef plan billingCycle amount currency status paidAt createdAt")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const buckets = buildLastMonthsBuckets(6, now);
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const row of trendAgg) {
      const key = `${row._id.year}-${String(row._id.month).padStart(2, "0")}`;
      const bucket = bucketMap.get(key);
      if (bucket) bucket.count = row.count;
    }

    const estimatedMrrMinor = computeEstimatedMrrMinor(activeSubs, planRows);
    const actualRevenueThisMonthMinor = monthPaymentsAgg[0]?.total || 0;
    const actualRevenueTotalMinor = totalPaymentsAgg[0]?.total || 0;

    return res.json({
      clinics: {
        total,
        active,
        trialing,
        expiredTrials,
        pastDue,
        suspended,
        cancelled,
        expired: cancelled,
        newThisMonth,
        newLast30Days,
      },
      revenue: {
        estimatedMrrMinor,
        actualRevenueThisMonthMinor,
        actualRevenueTotalMinor,
        currency: "NGN",
      },
      subscriptionRevenue: actualRevenueThisMonthMinor,
      registrationTrend: buckets,
      statusDistribution: [
        { key: "active", label: "Active", count: active },
        { key: "trialing", label: "Active Trial", count: trialing },
        { key: "expired_trial", label: "Expired Trial", count: expiredTrials },
        { key: "past_due", label: "Past Due", count: pastDue },
        { key: "suspended", label: "Suspended", count: suspended },
        { key: "cancelled", label: "Cancelled", count: cancelled },
      ],
      upcomingExpirations: upcomingExpiringOrgs.map((org) => ({
        _id: org._id,
        name: org.name,
        slug: org.slug,
        status: org.status,
        plan: org.plan,
        billingEmail: org.billingEmail,
        expiresAt: org.status === "trial" ? org.trialEndsAt : org.subscriptionEndsAt,
      })),
      recentRegistrations: recentRegistrations.map((org) => ({
        ...org,
        trialExpired: org.status === "trial" && Boolean(org.trialEndsAt && new Date(org.trialEndsAt) < now),
      })),
      recentPayments,
    });
  } catch {
    return res.status(500).json({ message: "Unable to load platform dashboard" });
  }
};

const clinics = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const now = new Date();
    const filter = {};

    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search), "i");
      filter.$or = [{ name: rx }, { billingEmail: rx }, { phone: rx }, { slug: rx }];
    }
    if (req.query.status && VALID_ORG_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.plan && VALID_PLANS.includes(req.query.plan)) {
      filter.plan = req.query.plan;
    }
    if (req.query.trialState === "expired_trial") {
      filter.status = "trial";
      filter.trialEndsAt = { $lt: now };
    } else if (req.query.trialState === "active_trial") {
      filter.status = "trial";
      filter.$and = [...(filter.$and || []), { $or: [{ trialEndsAt: { $gte: now } }, { trialEndsAt: null }] }];
    }

    const [rows, total] = await Promise.all([
      Organization.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Organization.countDocuments(filter),
    ]);

    const ids = rows.map((x) => x._id);
    const [subs, branches, staff] = await Promise.all([
      Subscription.find({ organization: { $in: ids } }).lean(),
      Branch.aggregate([
        { $match: { organization: { $in: ids }, isActive: true } },
        { $group: { _id: "$organization", count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { organization: { $in: ids }, isActive: true } },
        { $group: { _id: "$organization", count: { $sum: 1 } } },
      ]),
    ]);

    const subMap = new Map(subs.map((x) => [String(x.organization), x]));
    const branchMap = new Map(branches.map((x) => [String(x._id), x.count]));
    const staffMap = new Map(staff.map((x) => [String(x._id), x.count]));

    return res.json({
      clinics: rows.map((org) => ({
        ...org,
        trialExpired: org.status === "trial" && Boolean(org.trialEndsAt && new Date(org.trialEndsAt) < now),
        subscriptionExpired: org.status === "active" && Boolean(org.subscriptionEndsAt && new Date(org.subscriptionEndsAt) < now),
        subscription: subMap.get(String(org._id)) || null,
        branchCount: branchMap.get(String(org._id)) || 0,
        staffCount: staffMap.get(String(org._id)) || 0,
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch {
    return res.status(500).json({ message: "Unable to load clinics" });
  }
};

const getClinicDetail = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid clinic ID" });
    }
    const org = await Organization.findById(req.params.id).lean();
    if (!org) return res.status(404).json({ message: "Clinic not found" });

    const now = new Date();
    const [subscription, branches, activeStaffCount, ownerUsers, transactions, auditHistory] = await Promise.all([
      Subscription.findOne({ organization: org._id }).lean(),
      Branch.find({ organization: org._id }).select("name code status isMain isActive createdAt").sort({ isMain: -1, createdAt: 1 }).lean(),
      User.countDocuments({ organization: org._id, isActive: true }),
      User.find({ organization: org._id, role: "admin" }).select("firstName lastName email isActive accountStatus emailVerified lastLogin createdAt").lean(),
      BillingTransaction.find({ organization: org._id }).select("txRef plan billingCycle amount currency status paidAt createdAt failureReason").sort({ createdAt: -1 }).limit(25).lean(),
      AuditLog.find({ organization: org._id, actorType: "PLATFORM_USER" }).select("action actorRole severity description changedFields metadata createdAt").sort({ createdAt: -1 }).limit(25).lean(),
    ]);

    return res.json({
      clinic: {
        ...org,
        trialExpired: org.status === "trial" && Boolean(org.trialEndsAt && new Date(org.trialEndsAt) < now),
        subscriptionExpired: org.status === "active" && Boolean(org.subscriptionEndsAt && new Date(org.subscriptionEndsAt) < now),
        branchCount: branches.filter((b) => b.isActive !== false).length,
        staffCount: activeStaffCount,
      },
      subscription,
      branches,
      admins: ownerUsers,
      transactions,
      auditHistory,
    });
  } catch {
    return res.status(500).json({ message: "Unable to load clinic details" });
  }
};

const plans = async (req, res) => {
  return res.json({ plans: await SubscriptionPlan.find().sort({ priceMinor: 1 }).lean() });
};

const createPlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.create({
      ...req.body,
      code: String(req.body.code || "").toUpperCase(),
    });
    await writePlatformAudit(req, "platform.plan.created", "SubscriptionPlan", plan._id, { code: plan.code, name: plan.name, priceMinor: plan.priceMinor }).catch(() => {});
    return res.status(201).json({ plan });
  } catch (e) {
    return res.status(400).json({ message: e.code === 11000 ? "Plan code already exists" : e.message });
  }
};

const updatePlan = async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: "Plan not found" });
  const plan = await SubscriptionPlan.findById(req.params.id);
  if (!plan) return res.status(404).json({ message: "Plan not found" });

  // Updating SubscriptionPlan.priceMinor never retroactively alters existing Subscription.priceMinor snapshots
  const changedFields = [];
  for (const k of ["name", "description", "priceMinor", "currency", "billingInterval", "trialDays", "features", "limits", "isActive", "isPublic", "isDefault"]) {
    if (req.body[k] !== undefined) {
      plan[k] = req.body[k];
      changedFields.push(k);
    }
  }
  await plan.save();
  await writePlatformAudit(req, "platform.plan.updated", "SubscriptionPlan", plan._id, { code: plan.code, priceMinor: plan.priceMinor }, { changedFields }).catch(() => {});
  return res.json({ plan });
};

const updateClinic = async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid clinic ID" });
  }
  const org = await Organization.findById(req.params.id);
  if (!org) return res.status(404).json({ message: "Clinic not found" });

  const previousStatus = org.status;
  const previousPlan = org.plan;
  const changedFields = [];
  const now = new Date();

  if (req.body.status !== undefined) {
    if (!VALID_ORG_STATUSES.includes(req.body.status)) {
      return res.status(400).json({ message: "Invalid organization status" });
    }
    org.status = req.body.status;
    changedFields.push("status");
  }

  if (req.body.plan !== undefined) {
    if (!VALID_PLANS.includes(req.body.plan)) {
      return res.status(400).json({ message: "Invalid subscription plan" });
    }
    org.plan = req.body.plan;
    if (!req.body.limits) {
      org.limits = { ...PLAN_LIMITS[req.body.plan] };
    }
    changedFields.push("plan");
  }

  if (req.body.extendTrialDays !== undefined) {
    const days = Number(req.body.extendTrialDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return res.status(400).json({ message: "extendTrialDays must be an integer between 1 and 365" });
    }
    const base = org.trialEndsAt && new Date(org.trialEndsAt) > now ? new Date(org.trialEndsAt) : now;
    org.trialEndsAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
    if (!req.body.status) {
      org.status = "trial";
    }
    changedFields.push("trialEndsAt");
  } else if (req.body.trialEndsAt !== undefined) {
    const parsedTrialEnd = new Date(req.body.trialEndsAt);
    if (Number.isNaN(parsedTrialEnd.getTime())) {
      return res.status(400).json({ message: "Invalid trialEndsAt date" });
    }
    org.trialEndsAt = parsedTrialEnd;
    changedFields.push("trialEndsAt");
  }

  if (req.body.subscriptionEndsAt !== undefined) {
    const parsedSubEnd = new Date(req.body.subscriptionEndsAt);
    if (Number.isNaN(parsedSubEnd.getTime())) {
      return res.status(400).json({ message: "Invalid subscriptionEndsAt date" });
    }
    org.subscriptionEndsAt = parsedSubEnd;
    changedFields.push("subscriptionEndsAt");
  } else if (req.body.activateDays !== undefined) {
    const days = Number(req.body.activateDays);
    if (!Number.isInteger(days) || days < 1 || days > 1095) {
      return res.status(400).json({ message: "activateDays must be an integer between 1 and 1095" });
    }
    const base = org.subscriptionEndsAt && new Date(org.subscriptionEndsAt) > now ? new Date(org.subscriptionEndsAt) : now;
    org.subscriptionEndsAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
    org.status = "active";
    changedFields.push("subscriptionEndsAt");
  } else if (org.status === "active" && (!org.subscriptionEndsAt || new Date(org.subscriptionEndsAt) <= now)) {
    org.subscriptionEndsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    changedFields.push("subscriptionEndsAt");
  }

  if (req.body.limits && typeof req.body.limits === "object") {
    for (const field of ["branches", "staff", "monthlyPatients"]) {
      if (req.body.limits[field] !== undefined) {
        const val = Number(req.body.limits[field]);
        if (!Number.isInteger(val) || val < 1) {
          return res.status(400).json({ message: `limits.${field} must be a positive integer` });
        }
        org.limits[field] = val;
        changedFields.push(`limits.${field}`);
      }
    }
  }

  await org.save();

  const existingSub = await Subscription.findOne({ organization: org._id }).lean();
  const subscriptionStatus = mapOrgToSubscriptionStatus(org.status);
  const currentPeriodEnd = org.status === "trial" ? org.trialEndsAt : org.subscriptionEndsAt;

  // Preserve historical priceMinor unless switching plans or activating a subscription without a recorded price
  const subUpdate = {
    status: subscriptionStatus,
    plan: org.plan,
    planCode: org.plan.toUpperCase(),
    ...(currentPeriodEnd ? { currentPeriodEnd } : {}),
  };

  if (org.plan !== previousPlan || (org.status === "active" && typeof existingSub?.priceMinor !== "number")) {
    const matchedPlan = await SubscriptionPlan.findOne({ code: org.plan.toUpperCase(), isActive: true }).lean();
    if (matchedPlan) {
      subUpdate.planName = matchedPlan.name;
      subUpdate.priceMinor = matchedPlan.priceMinor;
      subUpdate.currency = matchedPlan.currency || org.currency || "NGN";
      subUpdate.billingInterval = matchedPlan.billingInterval || "MONTHLY";
    }
  }

  const subscription = await Subscription.findOneAndUpdate(
    { organization: org._id },
    subUpdate,
    { upsert: true, new: true, runValidators: true }
  );

  await writePlatformAudit(
    req,
    "platform.clinic.updated",
    "Organization",
    org._id,
    { previousStatus, nextStatus: org.status, previousPlan, plan: org.plan, trialEndsAt: org.trialEndsAt, subscriptionEndsAt: org.subscriptionEndsAt },
    { organization: org._id, changedFields, description: `Updated clinic ${org.name}` }
  ).catch(() => {});

  return res.json({ organization: org, subscription });
};

const listSubscriptions = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const now = new Date();
    const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const filter = {};

    if (req.query.status && ["trialing", "active", "past_due", "paused", "cancelled"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.plan && VALID_PLANS.includes(req.query.plan)) {
      filter.plan = req.query.plan;
    }
    if (req.query.expiringSoon === "true") {
      filter.currentPeriodEnd = { $gte: now, $lte: fourteenDaysAhead };
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search), "i");
      const matchingOrgs = await Organization.find({ $or: [{ name: rx }, { slug: rx }, { billingEmail: rx }] }).select("_id").lean();
      filter.organization = { $in: matchingOrgs.map((o) => o._id) };
    }

    const [rows, total] = await Promise.all([
      Subscription.find(filter)
        .populate("organization", "name slug status plan billingEmail trialEndsAt subscriptionEndsAt")
        .sort({ currentPeriodEnd: 1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Subscription.countDocuments(filter),
    ]);

    return res.json({
      subscriptions: rows.map((sub) => ({
        ...sub,
        isExpired: Boolean(sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) < now && ["trialing", "active"].includes(sub.status)),
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch {
    return res.status(500).json({ message: "Unable to load subscriptions" });
  }
};

const listPayments = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const filter = {};

    if (req.query.status && ["pending", "successful", "failed", "cancelled"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.plan && VALID_PLANS.includes(req.query.plan)) {
      filter.plan = req.query.plan;
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search), "i");
      const matchingOrgs = await Organization.find({ $or: [{ name: rx }, { slug: rx }, { billingEmail: rx }] }).select("_id").lean();
      filter.$or = [{ txRef: rx }, { customerEmail: rx }, { organization: { $in: matchingOrgs.map((o) => o._id) } }];
    }

    const [payments, total, totalAgg, monthAgg, statusAgg, activeSubs, planRows] = await Promise.all([
      BillingTransaction.find(filter)
        .populate("organization", "name slug")
        .select("organization txRef provider providerTransactionId plan billingCycle amount currency status customerEmail paidAt verifiedAt failureReason createdAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BillingTransaction.countDocuments(filter),
      BillingTransaction.aggregate([{ $match: { status: "successful" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
      BillingTransaction.aggregate([{ $match: { status: "successful", createdAt: { $gte: monthStart } } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
      BillingTransaction.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Subscription.find({ status: "active" }).select("status plan planCode priceMinor billingInterval currency").lean(),
      SubscriptionPlan.find({ isActive: true }).select("code priceMinor billingInterval currency").lean(),
    ]);

    const statusCounts = Object.fromEntries(statusAgg.map((row) => [row._id, row.count]));

    return res.json({
      payments,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      summary: {
        estimatedMrrMinor: computeEstimatedMrrMinor(activeSubs, planRows),
        actualRevenueTotalMinor: totalAgg[0]?.total || 0,
        actualRevenueThisMonthMinor: monthAgg[0]?.total || 0,
        successfulCount: statusCounts.successful || 0,
        failedCount: statusCounts.failed || 0,
        pendingCount: statusCounts.pending || 0,
        currency: "NGN",
      },
    });
  } catch {
    return res.status(500).json({ message: "Unable to load payments" });
  }
};

const listPlatformUsers = async (req, res) => {
  try {
    const users = await PlatformUser.find()
      .select("name email role status lastLoginAt createdAt updatedAt")
      .sort({ createdAt: 1 })
      .lean();
    return res.json({ users });
  } catch {
    return res.status(500).json({ message: "Unable to load platform users" });
  }
};

const createPlatformUser = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const role = String(req.body.role || "PLATFORM_ADMIN").toUpperCase();

    if (!name || !email) {
      return res.status(400).json({ message: "Name and email are required" });
    }
    if (!VALID_PLATFORM_ROLES.includes(role)) {
      return res.status(400).json({ message: "Invalid platform role" });
    }
    const passwordError = validateOwnerPassword(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }
    if (await PlatformUser.exists({ email })) {
      return res.status(409).json({ message: "A platform user with this email already exists" });
    }

    const created = await PlatformUser.create({ name, email, password, role, status: "ACTIVE" });
    await writePlatformAudit(req, "platform.user.created", "PlatformUser", created._id, { email: created.email, role: created.role }).catch(() => {});

    return res.status(201).json({
      user: { id: created._id, name: created.name, email: created.email, role: created.role, status: created.status, createdAt: created.createdAt },
    });
  } catch (e) {
    return res.status(e.code === 11000 ? 409 : 400).json({ message: e.code === 11000 ? "Email already exists" : e.message });
  }
};

const updatePlatformUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: "Platform user not found" });
    const target = await PlatformUser.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "Platform user not found" });

    const isSelf = String(target._id) === String(req.platformUser._id);
    if (isSelf && req.body.status === "DISABLED") {
      return res.status(400).json({ message: "You cannot disable your own platform account" });
    }

    const demotingOwner =
      target.role === "PLATFORM_OWNER" &&
      ((req.body.status && req.body.status !== "ACTIVE") || (req.body.role && req.body.role !== "PLATFORM_OWNER"));

    if (demotingOwner) {
      const activeOwners = await PlatformUser.countDocuments({ role: "PLATFORM_OWNER", status: "ACTIVE" });
      if (activeOwners <= 1) {
        return res.status(409).json({ message: "Cannot disable or demote the last active PLATFORM_OWNER" });
      }
    }

    const changedFields = [];
    if (req.body.name !== undefined && String(req.body.name).trim()) {
      target.name = String(req.body.name).trim();
      changedFields.push("name");
    }
    if (req.body.role !== undefined) {
      const nextRole = String(req.body.role).toUpperCase();
      if (!VALID_PLATFORM_ROLES.includes(nextRole)) return res.status(400).json({ message: "Invalid platform role" });
      target.role = nextRole;
      changedFields.push("role");
    }
    if (req.body.status !== undefined) {
      if (!["ACTIVE", "DISABLED"].includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
      target.status = req.body.status;
      changedFields.push("status");
    }

    await target.save();
    await writePlatformAudit(req, "platform.user.updated", "PlatformUser", target._id, { email: target.email, role: target.role, status: target.status }, { changedFields }).catch(() => {});

    return res.json({
      user: { id: target._id, name: target.name, email: target.email, role: target.role, status: target.status, lastLoginAt: target.lastLoginAt },
    });
  } catch {
    return res.status(500).json({ message: "Unable to update platform user" });
  }
};

const listPlatformNotifications = async (req, res) => {
  try {
    const now = new Date();
    const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [expiredTrials, expiringSoon, suspendedOrgs, failedPayments, recentOrgs] = await Promise.all([
      Organization.find({ status: "trial", trialEndsAt: { $lt: now } }).select("name slug trialEndsAt billingEmail").sort({ trialEndsAt: -1 }).limit(20).lean(),
      Organization.find({ status: "trial", trialEndsAt: { $gte: now, $lte: sevenDaysAhead } }).select("name slug trialEndsAt billingEmail").sort({ trialEndsAt: 1 }).limit(20).lean(),
      Organization.find({ status: "suspended" }).select("name slug updatedAt billingEmail").sort({ updatedAt: -1 }).limit(20).lean(),
      BillingTransaction.find({ status: "failed", createdAt: { $gte: thirtyDaysAgo } }).populate("organization", "name slug").select("organization txRef amount currency failureReason createdAt").sort({ createdAt: -1 }).limit(15).lean(),
      Organization.find({ createdAt: { $gte: sevenDaysAgo } }).select("name slug createdAt billingEmail").sort({ createdAt: -1 }).limit(10).lean(),
    ]);

    const notifications = [
      ...expiredTrials.map((org) => ({
        id: `expired-trial-${org._id}`,
        severity: "warning",
        category: "TRIAL_EXPIRED",
        title: `Trial expired: ${org.name}`,
        message: `Trial ended on ${new Date(org.trialEndsAt).toLocaleDateString("en-NG")}. Extend trial or activate subscription.`,
        clinicId: org._id,
        createdAt: org.trialEndsAt,
      })),
      ...expiringSoon.map((org) => ({
        id: `expiring-trial-${org._id}`,
        severity: "warning",
        category: "TRIAL_EXPIRING",
        title: `Trial expiring soon: ${org.name}`,
        message: `Trial ends on ${new Date(org.trialEndsAt).toLocaleDateString("en-NG")}.`,
        clinicId: org._id,
        createdAt: org.trialEndsAt,
      })),
      ...suspendedOrgs.map((org) => ({
        id: `suspended-${org._id}`,
        severity: "critical",
        category: "CLINIC_SUSPENDED",
        title: `Suspended clinic: ${org.name}`,
        message: `Workspace is suspended (${org.billingEmail}).`,
        clinicId: org._id,
        createdAt: org.updatedAt,
      })),
      ...failedPayments.map((tx) => ({
        id: `failed-tx-${tx._id}`,
        severity: "critical",
        category: "PAYMENT_FAILED",
        title: `Failed payment: ${tx.organization?.name || tx.txRef}`,
        message: `${tx.currency} ${((tx.amount || 0) / 100).toLocaleString("en-NG")} failed${tx.failureReason ? ` (${tx.failureReason})` : ""}.`,
        clinicId: tx.organization?._id || null,
        createdAt: tx.createdAt,
      })),
      ...recentOrgs.map((org) => ({
        id: `new-clinic-${org._id}`,
        severity: "info",
        category: "NEW_REGISTRATION",
        title: `New clinic registered: ${org.name}`,
        message: `${org.slug} (${org.billingEmail}) started a trial workspace.`,
        clinicId: org._id,
        createdAt: org.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return res.json({ notifications, total: notifications.length });
  } catch {
    return res.status(500).json({ message: "Unable to load platform notifications" });
  }
};

const listPlatformAuditLogs = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    // Strictly scope to platform & security logs — never expose clinical/patient audit records
    const baseFilter = {
      $or: [
        { actorType: "PLATFORM_USER" },
        { category: { $in: ["PLATFORM_ADMIN", "AUTHENTICATION", "AUTHORIZATION"] } },
      ],
    };

    const conditions = [baseFilter];
    if (req.query.severity && ["INFO", "WARNING", "CRITICAL"].includes(req.query.severity)) {
      conditions.push({ severity: req.query.severity });
    }
    if (req.query.category) {
      conditions.push({ category: String(req.query.category).toUpperCase() });
    }
    if (req.query.actorType && ["PLATFORM_USER", "USER", "SYSTEM"].includes(req.query.actorType)) {
      conditions.push({ actorType: req.query.actorType });
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search), "i");
      conditions.push({ $or: [{ action: rx }, { description: rx }, { entityType: rx }] });
    }

    const filter = conditions.length === 1 ? baseFilter : { $and: conditions };

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate("organization", "name slug")
        .select("organization actorType actorRole action entityType entityId category severity description changedFields metadata ipAddress createdAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.json({
      logs,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch {
    return res.status(500).json({ message: "Unable to load platform audit logs" });
  }
};

const getSettings = async (req, res) => {
  try {
    const settings = await getPlatformSettings();
    const smtp = getSmtpConfig();
    const flutterwaveConfigured = Boolean(process.env.FLW_SECRET_KEY && process.env.FLW_SECRET_HASH);

    return res.json({
      settings: {
        defaultTrialDays: settings.defaultTrialDays,
        enforceEmailVerificationInProduction: settings.enforceEmailVerificationInProduction,
        supportEmail: settings.supportEmail,
        updatedAt: settings.updatedAt || null,
      },
      integrations: {
        smtpConfigured: smtp.configured,
        smtpMissing: smtp.missing,
        flutterwaveConfigured,
        environment: process.env.NODE_ENV || "development",
        planLimits: PLAN_LIMITS,
      },
    });
  } catch {
    return res.status(500).json({ message: "Unable to load platform settings" });
  }
};

const updateSettings = async (req, res) => {
  try {
    const update = { updatedBy: req.platformUser._id };
    const changedFields = [];

    if (req.body.defaultTrialDays !== undefined) {
      const days = Number(req.body.defaultTrialDays);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return res.status(400).json({ message: "defaultTrialDays must be an integer between 1 and 365" });
      }
      update.defaultTrialDays = days;
      changedFields.push("defaultTrialDays");
    }

    if (req.body.enforceEmailVerificationInProduction !== undefined) {
      update.enforceEmailVerificationInProduction = Boolean(req.body.enforceEmailVerificationInProduction);
      changedFields.push("enforceEmailVerificationInProduction");
    }

    if (req.body.supportEmail !== undefined) {
      const email = String(req.body.supportEmail || "").trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "A valid supportEmail is required" });
      }
      update.supportEmail = email;
      changedFields.push("supportEmail");
    }

    const doc = await PlatformSettings.findOneAndUpdate(
      { key: "default" },
      { $set: update },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    await writePlatformAudit(req, "platform.settings.updated", "PlatformSettings", doc._id, update, { changedFields }).catch(() => {});

    return res.json({
      settings: {
        defaultTrialDays: doc.defaultTrialDays,
        enforceEmailVerificationInProduction: doc.enforceEmailVerificationInProduction,
        supportEmail: doc.supportEmail,
        updatedAt: doc.updatedAt,
      },
    });
  } catch {
    return res.status(500).json({ message: "Unable to update platform settings" });
  }
};

export {
  login,
  logout,
  me,
  dashboard,
  clinics,
  getClinicDetail,
  plans,
  createPlan,
  updatePlan,
  updateClinic,
  listSubscriptions,
  listPayments,
  listPlatformUsers,
  createPlatformUser,
  updatePlatformUser,
  listPlatformNotifications,
  listPlatformAuditLogs,
  getSettings,
  updateSettings,
};
