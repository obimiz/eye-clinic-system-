import crypto from "crypto";
import Organization from "../models/organization.model.js";
import Subscription from "../models/subscription.model.js";
import BillingTransaction from "../models/billingTransaction.model.js";
import { createCheckout, createPayloadHash, verifyTransaction, verifyWebhookSignature } from "../utils/flutterwave.js";

const plans = {
  starter: { limits: { branches: 1, staff: 10, monthlyPatients: 500 } },
  professional: { limits: { branches: 5, staff: 50, monthlyPatients: 5000 } },
  enterprise: { limits: { branches: 100, staff: 1000, monthlyPatients: 100000 } },
};

const envName = (plan, cycle, suffix) => `FLW_${plan.toUpperCase()}_${cycle.toUpperCase()}_${suffix}`;
const planConfiguration = (plan, billingCycle) => {
  if (!plans[plan] || !["monthly", "yearly"].includes(billingCycle)) throw new Error("Invalid plan or billing cycle");
  const amount = Number(process.env[envName(plan, billingCycle, "KOBO")]);
  const paymentPlan = Number(process.env[envName(plan, billingCycle, "PLAN_ID")]);
  if (!Number.isInteger(amount) || amount < 100 || !Number.isInteger(paymentPlan) || paymentPlan < 1) throw new Error(`Flutterwave pricing is not configured for ${plan} ${billingCycle}`);
  return { amount, paymentPlan };
};

const startCheckout = async (req, res) => {
  let transaction;
  try {
    const plan = req.body.plan;
    const billingCycle = req.body.billingCycle || "monthly";
    const { amount, paymentPlan } = planConfiguration(plan, billingCycle);
    const organization = await Organization.findOne({ _id: req.user.organization, status: { $nin: ["suspended", "cancelled"] } });
    if (!organization) return res.status(404).json({ message: "Active clinic organization not found" });
    const subscription = await Subscription.findOne({ organization: organization._id });
    const txRef = `EYE-${organization._id}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const amountMajor = (amount / 100).toFixed(2);
    const currency = organization.currency || "NGN";
    transaction = await BillingTransaction.create({ organization: organization._id, subscription: subscription?._id, txRef, plan, billingCycle, amount, currency, customerEmail: organization.billingEmail });
    const payload = {
      tx_ref: txRef,
      amount: amountMajor,
      currency,
      redirect_url: process.env.FLW_REDIRECT_URL || `${process.env.FRONTEND_URL}/organization?billing=return`,
      payment_plan: paymentPlan,
      payment_options: "card",
      customer: { email: organization.billingEmail, name: organization.name, phonenumber: organization.phone },
      meta: { organizationId: organization._id.toString(), plan, billingCycle },
      customizations: { title: "EyeClinic Cloud", description: `${plan} ${billingCycle} subscription` },
      configurations: { session_duration: 30, max_retry_attempt: 3 },
    };
    payload.payload_hash = createPayloadHash({ amount: amountMajor, currency, email: organization.billingEmail, txRef });
    const checkout = await createCheckout(payload);
    if (!checkout.data?.link) throw new Error("Flutterwave did not return a checkout link");
    transaction.checkoutUrl = checkout.data.link;
    await transaction.save();
    return res.json({ checkoutUrl: transaction.checkoutUrl, txRef, amount, currency, plan, billingCycle });
  } catch (error) {
    if (transaction) await BillingTransaction.updateOne({ _id: transaction._id }, { status: "failed", failureReason: error.message });
    return res.status(400).json({ message: error.message });
  }
};

const activateSubscription = async ({ transaction, verified, providerTransactionId }) => {
  const data = verified.data || {};
  const status = data.status;
  const verifiedRef = data.tx_ref || data.reference;
  const amountMajor = Number(data.amount ?? data.charged_amount);
  if (!(["successful", "succeeded"].includes(status)) || verifiedRef !== transaction.txRef.split(":")[0] || data.currency !== transaction.currency || Math.round(amountMajor * 100) !== transaction.amount) throw new Error("Flutterwave transaction verification did not match the expected payment");
  const existing = await BillingTransaction.findOne({ providerTransactionId: String(providerTransactionId), status: "successful" });
  if (existing) return existing;
  let record = transaction;
  if (transaction.status === "successful") {
    record = await BillingTransaction.create({ organization: transaction.organization, subscription: transaction.subscription, txRef: `${transaction.txRef.split(":")[0]}:${providerTransactionId}`, providerTransactionId: String(providerTransactionId), plan: transaction.plan, billingCycle: transaction.billingCycle, amount: transaction.amount, currency: transaction.currency, customerEmail: transaction.customerEmail });
  }
  record.status = "successful";
  record.providerTransactionId = String(providerTransactionId);
  record.paidAt = new Date();
  record.verifiedAt = new Date();
  record.providerPayload = data;
  await record.save();
  const now = new Date();
  const currentPeriodEnd = new Date(now);
  if (record.billingCycle === "yearly") currentPeriodEnd.setUTCFullYear(currentPeriodEnd.getUTCFullYear() + 1);
  else currentPeriodEnd.setUTCMonth(currentPeriodEnd.getUTCMonth() + 1);
  await Organization.updateOne({ _id: record.organization }, { status: "active", plan: record.plan, subscriptionEndsAt: currentPeriodEnd, limits: plans[record.plan].limits });
  await Subscription.findOneAndUpdate(
    { organization: record.organization },
    {
      provider: "flutterwave",
      plan: record.plan,
      planCode: record.plan.toUpperCase(),
      planName: record.plan.charAt(0).toUpperCase() + record.plan.slice(1),
      priceMinor: record.amount,
      currency: record.currency || "NGN",
      billingInterval: record.billingCycle === "yearly" ? "YEARLY" : "MONTHLY",
      status: "active",
      currentPeriodStart: now,
      currentPeriodEnd,
      providerCustomerId: String(data.customer?.id || ""),
      providerSubscriptionId: String(data.subscription_id || data.subscription?.id || ""),
    },
    { upsert: true, runValidators: true }
  );
  return record;
};

const flutterwaveWebhook = async (req, res) => {
  try {
    if (!verifyWebhookSignature(req.rawBody, req.headers)) return res.status(401).json({ message: "Invalid Flutterwave signature" });
    const event = req.body.event || req.body.type;
    const data = req.body.data || {};
    if (["subscription.cancelled", "subscription.cancelled.completed"].includes(event)) {
      const providerSubscriptionId = String(data.id || data.subscription_id || "");
      const organization = data.customer?.email ? await Organization.findOne({ billingEmail: String(data.customer.email).toLowerCase() }).select("_id") : null;
      const lookup = providerSubscriptionId ? { provider: "flutterwave", providerSubscriptionId } : organization ? { provider: "flutterwave", organization: organization._id } : null;
      const subscription = lookup ? await Subscription.findOneAndUpdate(lookup, { status: "cancelled", cancelAtPeriodEnd: true }, { new: true }) : null;
      if (subscription) await Organization.updateOne({ _id: subscription.organization }, { subscriptionEndsAt: subscription.currentPeriodEnd });
      return res.sendStatus(200);
    }
    if (event !== "charge.completed") return res.sendStatus(200);
    const txRef = data.tx_ref || data.reference;
    const providerTransactionId = data.id;
    if (!txRef || !providerTransactionId) return res.sendStatus(200);
    const transaction = await BillingTransaction.findOne({ txRef });
    if (!transaction) return res.sendStatus(200);
    if (!["successful", "succeeded"].includes(data.status)) {
      await BillingTransaction.updateOne({ _id: transaction._id, status: { $ne: "successful" } }, { status: "failed", failureReason: data.processor_response || data.status, providerPayload: data });
      if (transaction.status === "successful") {
        await Organization.updateOne({ _id: transaction.organization, status: "active" }, { status: "past_due" });
        await Subscription.updateOne({ organization: transaction.organization, status: "active" }, { status: "past_due" });
      }
      return res.sendStatus(200);
    }
    const verified = await verifyTransaction(providerTransactionId);
    await activateSubscription({ transaction, verified, providerTransactionId });
    return res.sendStatus(200);
  } catch (error) {
    console.error("Flutterwave webhook processing failed", error.message);
    return res.status(500).json({ message: "Webhook processing failed" });
  }
};

const listBillingTransactions = async (req, res) => {
  const transactions = await BillingTransaction.find({ organization: req.user.organization }).sort({ createdAt: -1 }).limit(100).lean();
  return res.json({ transactions });
};

const listPlans = (req, res) => {
  const records = [];
  for (const plan of Object.keys(plans)) for (const billingCycle of ["monthly", "yearly"]) {
    try { const config = planConfiguration(plan, billingCycle); records.push({ plan, billingCycle, amount: config.amount, currency: "NGN", limits: plans[plan].limits }); } catch { /* unconfigured prices are not offered */ }
  }
  return res.json({ plans: records });
};

const confirmCheckout = async (req, res) => {
  try {
    const { transactionId, txRef } = req.body;
    if (!transactionId || !txRef) return res.status(400).json({ message: "Transaction ID and reference are required" });
    const transaction = await BillingTransaction.findOne({ txRef, organization: req.user.organization });
    if (!transaction) return res.status(404).json({ message: "Billing transaction not found" });
    const verified = await verifyTransaction(transactionId);
    const record = await activateSubscription({ transaction, verified, providerTransactionId: transactionId });
    return res.json({ message: "Subscription payment confirmed", transaction: record });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
};

export { confirmCheckout, flutterwaveWebhook, listBillingTransactions, listPlans, startCheckout };
