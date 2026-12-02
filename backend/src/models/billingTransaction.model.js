import mongoose from "mongoose";

const schema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  subscription: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription" },
  txRef: { type: String, required: true, unique: true, index: true },
  providerTransactionId: { type: String, sparse: true, unique: true, index: true },
  provider: { type: String, enum: ["flutterwave"], default: "flutterwave" },
  plan: { type: String, enum: ["starter", "professional", "enterprise"], required: true },
  billingCycle: { type: String, enum: ["monthly", "yearly"], required: true },
  amount: { type: Number, required: true, min: 1 },
  currency: { type: String, default: "NGN" },
  status: { type: String, enum: ["pending", "successful", "failed", "cancelled"], default: "pending", index: true },
  checkoutUrl: String,
  customerEmail: String,
  paidAt: Date,
  verifiedAt: Date,
  failureReason: String,
  providerPayload: mongoose.Schema.Types.Mixed,
}, { timestamps: true });

export default mongoose.model("BillingTransaction", schema);
