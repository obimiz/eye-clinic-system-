import mongoose from "mongoose";

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  status: { type: String, enum: ["trial", "active", "past_due", "suspended", "cancelled"], default: "trial", index: true },
  plan: { type: String, enum: ["starter", "professional", "enterprise"], default: "starter" },
  trialEndsAt: Date,
  subscriptionEndsAt: Date,
  billingEmail: { type: String, required: true, lowercase: true, trim: true },
  phone: String,
  country: { type: String, default: "NG" },
  currency: { type: String, default: "NGN" },
  timezone: { type: String, default: "Africa/Lagos" },
  limits: {
    branches: { type: Number, default: 1, min: 1 },
    staff: { type: Number, default: 10, min: 1 },
    monthlyPatients: { type: Number, default: 500, min: 1 },
  },
  settings: { clinicName: String, logoUrl: String, primaryColor: String },
}, { timestamps: true });

export default mongoose.model("Organization", organizationSchema);
