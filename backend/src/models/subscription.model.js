import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, unique: true, index: true },
  provider: { type: String, enum: ["manual", "flutterwave", "paystack", "stripe"], default: "manual" },
  providerCustomerId: String,
  providerSubscriptionId: String,
  plan: { type: String, enum: ["starter", "professional", "enterprise"], default: "starter" },
  planCode: { type: String, trim: true, uppercase: true },
  planName: { type: String, trim: true },
  priceMinor: { type: Number, min: 0 },
  currency: { type: String, default: "NGN", uppercase: true },
  billingInterval: { type: String, enum: ["MONTHLY", "YEARLY"], default: "MONTHLY" },
  status: { type: String, enum: ["trialing", "active", "past_due", "paused", "cancelled"], default: "trialing" },
  currentPeriodStart: Date,
  currentPeriodEnd: Date,
  cancelAtPeriodEnd: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model("Subscription", subscriptionSchema);
