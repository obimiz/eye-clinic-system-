import crypto from "crypto";
import Organization from "../models/organization.model.js";
import Subscription from "../models/subscription.model.js";
import Branch from "../models/branch.model.js";
import User from "../models/user.model.js";
import Role from "../models/role.model.js";
import ClinicSettings from "../models/clinicSettings.model.js";
import Patient from "../models/patient.model.js";
import { getPlatformSettings } from "../models/platformSettings.model.js";
import { ensureDefaultRolesForOrganization } from "../utils/defaultRoles.js";
import { getOrCreateClinicSettings } from "../utils/clinicSettings.js";
import { generateRefreshToken, generateToken } from "../utils/generateToken.js";
import { setAuthCookies } from "../utils/cookies.js";
import sendEmail from "../utils/sendEmail.js";
import { emailVerificationEmail } from "../utils/emailTemplates.js";
import { writeSecurityAudit } from "../utils/audit.js";
import { escapeRegex, getPagination, isValidObjectId } from "../utils/requestHelpers.js";

const slugify = value => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const createClinicWorkspace = async (
  payload,
  deps = {}
) => {
  const {
    OrganizationModel = Organization,
    BranchModel = Branch,
    UserModel = User,
    RoleModel = Role,
    ClinicSettingsModel = ClinicSettings,
    SubscriptionModel = Subscription,
    loadPlatformSettings = getPlatformSettings,
    seedRoles = ensureDefaultRolesForOrganization,
    initClinicSettings = getOrCreateClinicSettings,
    deliverEmail = sendEmail,
  } = deps;

  const {
    organizationName,
    slug,
    firstName,
    lastName,
    email,
    password,
    phone,
    timezone = "Africa/Lagos",
  } = payload || {};

  const cleanOrgName = String(organizationName || "").trim();
  const cleanFirstName = String(firstName || "").trim();
  const cleanLastName = String(lastName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");
  const cleanPhone = phone ? String(phone).trim() : undefined;

  if (!cleanOrgName || !cleanFirstName || !cleanLastName || !cleanEmail || !cleanPassword) {
    const err = new Error("Clinic name, owner name, email and password are required");
    err.statusCode = 400;
    throw err;
  }
  if (cleanPassword.length < 12) {
    const err = new Error("Owner password must be at least 12 characters");
    err.statusCode = 400;
    throw err;
  }
  const safeSlug = slugify(slug || cleanOrgName);
  if (!safeSlug) {
    const err = new Error("A valid clinic slug is required");
    err.statusCode = 400;
    throw err;
  }

  const [existingUser, existingOrg] = await Promise.all([
    UserModel.exists({ email: cleanEmail }),
    OrganizationModel.exists({
      $or: [
        { slug: safeSlug },
        { name: new RegExp(`^${escapeRegex(cleanOrgName)}$`, "i") },
      ],
    }),
  ]);

  if (existingUser) {
    const err = new Error("An account with this email already exists");
    err.statusCode = 409;
    throw err;
  }
  if (existingOrg) {
    const err = new Error("A clinic workspace with this name or URL slug already exists");
    err.statusCode = 409;
    throw err;
  }

  const platformSettings = await loadPlatformSettings();
  const trialDays = Number.isInteger(platformSettings?.defaultTrialDays) && platformSettings.defaultTrialDays > 0
    ? platformSettings.defaultTrialDays
    : 14;
  const now = new Date();
  const trialEndsAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);

  const verificationToken = crypto.randomBytes(32).toString("hex");
  const verificationTokenHash = crypto.createHash("sha256").update(verificationToken).digest("hex");
  const verificationExpire = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  let organization;
  try {
    organization = await OrganizationModel.create({
      name: cleanOrgName,
      slug: safeSlug,
      billingEmail: cleanEmail,
      phone: cleanPhone,
      timezone,
      status: "trial",
      plan: "starter",
      trialEndsAt,
      settings: { clinicName: cleanOrgName },
    });

    const branch = await BranchModel.create({
      organization: organization._id,
      code: "MAIN",
      name: `${cleanOrgName} Main Clinic`,
      phone: cleanPhone,
      email: cleanEmail,
      timezone,
      isMain: true,
      status: "ACTIVE",
    });

    await initClinicSettings(organization._id);
    const { roles, adminRole } = await seedRoles(organization._id, RoleModel);

    const owner = await UserModel.create({
      organization: organization._id,
      branch: branch._id,
      firstName: cleanFirstName,
      lastName: cleanLastName,
      email: cleanEmail,
      password: cleanPassword,
      phone: cleanPhone,
      role: "admin",
      roleRef: adminRole?._id,
      isActive: true,
      accountStatus: "ACTIVE",
      emailVerified: false,
      emailVerificationToken: verificationTokenHash,
      emailVerificationExpire: verificationExpire,
    });

    const subscription = await SubscriptionModel.create({
      organization: organization._id,
      plan: organization.plan,
      planCode: "STARTER",
      planName: "Starter Trial",
      priceMinor: 0,
      currency: organization.currency || "NGN",
      billingInterval: "MONTHLY",
      status: "trialing",
      currentPeriodStart: now,
      currentPeriodEnd: trialEndsAt,
    });

    // Send verification email if SMTP is configured; never block local dev onboarding when SMTP is unconfigured
    let verificationEmailSent = false;
    const frontendBase = String(process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
    const verifyURL = `${frontendBase}/verify-email/${verificationToken}`;
    try {
      await deliverEmail({
        to: owner.email,
        subject: `Verify your ${cleanOrgName} EyeClinic workspace`,
        html: emailVerificationEmail(owner.firstName, cleanOrgName, verifyURL),
      });
      verificationEmailSent = true;
    } catch {
      verificationEmailSent = false;
    }

    return {
      organization,
      branch,
      owner,
      subscription,
      trialDays,
      rolesSeeded: roles?.length || 0,
      verificationEmailSent,
      requiresEmailVerification:
        process.env.NODE_ENV === "production" && Boolean(platformSettings?.enforceEmailVerificationInProduction),
    };
  } catch (error) {
    if (organization?._id) {
      await Promise.allSettled([
        UserModel.deleteMany({ organization: organization._id }),
        RoleModel.deleteMany({ organization: organization._id }),
        ClinicSettingsModel.deleteMany({ organization: organization._id }),
        BranchModel.deleteMany({ organization: organization._id }),
        SubscriptionModel.deleteMany({ organization: organization._id }),
        OrganizationModel.deleteOne({ _id: organization._id }),
      ]);
    }
    throw error;
  }
};

const onboardOrganization = async (req, res) => {
  try {
    const {
      organization,
      branch,
      owner,
      trialDays,
      rolesSeeded,
      verificationEmailSent,
      requiresEmailVerification,
    } = await createClinicWorkspace(req.body);

    // Issue immediate session for seamless onboarding
    const accessToken = generateToken(owner._id);
    const refreshToken = generateRefreshToken(owner._id);
    owner.refreshToken = crypto.createHash("sha256").update(refreshToken).digest("hex");
    owner.lastLogin = new Date();
    await owner.save();
    setAuthCookies(res, accessToken, refreshToken);

    req.user = owner;
    await writeSecurityAudit(
      req,
      "CLINIC_ONBOARDED",
      { slug: organization.slug, trialDays, rolesSeeded, verificationEmailSent },
      {
        category: "AUTHENTICATION",
        severity: "INFO",
        entityType: "Organization",
        entityId: organization._id,
        description: `Clinic workspace ${organization.name} registered with ${trialDays}-day trial`,
      }
    ).catch(() => {});

    return res.status(201).json({
      message: "Clinic workspace created",
      organization: {
        id: organization._id,
        name: organization.name,
        slug: organization.slug,
        status: organization.status,
        plan: organization.plan,
        trialEndsAt: organization.trialEndsAt,
        trialDays,
      },
      owner: {
        id: owner._id,
        firstName: owner.firstName,
        lastName: owner.lastName,
        email: owner.email,
        role: owner.role,
        emailVerified: false,
      },
      branch: { id: branch._id, name: branch.name },
      rolesSeeded,
      verificationEmailSent,
      requiresEmailVerification,
    });
  } catch (error) {
    const status = error.statusCode || (error.code === 11000 ? 409 : 400);
    const message = error.code === 11000 ? "Clinic slug or email is already in use" : error.message;
    return res.status(status).json({ message });
  }
};

const tenantSummary = async (req, res) => {
  const organization = await Organization.findById(req.user.organization).lean();
  if (!organization) return res.status(404).json({ message: "Clinic organization not found" });
  const [subscription, branches, staff, patients] = await Promise.all([
    Subscription.findOne({ organization: organization._id }).lean(),
    Branch.countDocuments({ organization: organization._id, isActive: true }),
    User.countDocuments({ organization: organization._id, isActive: true }),
    Patient.countDocuments({ organization: organization._id, isActive: true }),
  ]);
  return res.json({ organization, subscription, usage: { branches, staff, patients }, limits: organization.limits });
};
const subscriptionSummary = async (req,res) => { const organization = await Organization.findById(req.user.organization).select("name status plan trialEndsAt subscriptionEndsAt currency").lean(); const subscription = await Subscription.findOne({organization:req.user.organization}).lean(); return res.json({organization,subscription}); };

const listOrganizations = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const [organizations, total] = await Promise.all([Organization.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Organization.countDocuments(filter)]);
  const subscriptions = await Subscription.find({ organization: { $in: organizations.map(item => item._id) } }).lean();
  const byOrganization = new Map(subscriptions.map(item => [item.organization.toString(), item]));
  return res.json({ organizations: organizations.map(item => ({ ...item, subscription: byOrganization.get(item._id.toString()) || null })), total, page, limit });
};

const updateOrganization = async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid organization ID" });
  const organization = await Organization.findById(req.params.id);
  if (!organization) return res.status(404).json({ message: "Organization not found" });
  for (const field of ["status", "plan", "trialEndsAt"]) if (req.body[field] !== undefined) organization[field] = req.body[field];
  for (const field of ["branches", "staff", "monthlyPatients"]) if (req.body.limits?.[field] !== undefined) organization.limits[field] = req.body.limits[field];
  await organization.save();
  await Subscription.findOneAndUpdate({ organization: organization._id }, { plan: organization.plan, status: organization.status === "trial" ? "trialing" : organization.status === "suspended" ? "paused" : organization.status }, { upsert: true, new: true, runValidators: true });
  return res.json({ message: "Organization updated", organization });
};

const publicConfig = async (_req, res) => {
  const settings = await getPlatformSettings();
  return res.json({
    defaultTrialDays: settings.defaultTrialDays,
    supportEmail: settings.supportEmail,
  });
};

export { listOrganizations, onboardOrganization, publicConfig, tenantSummary, subscriptionSummary, updateOrganization };
