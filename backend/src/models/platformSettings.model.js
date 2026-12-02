import mongoose from "mongoose";

const platformSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true, index: true },
    defaultTrialDays: { type: Number, default: 14, min: 1, max: 365 },
    enforceEmailVerificationInProduction: { type: Boolean, default: true },
    supportEmail: { type: String, default: "support@eyeclinic.com", trim: true, lowercase: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "PlatformUser" },
  },
  { timestamps: true }
);

const PlatformSettings = mongoose.model("PlatformSettings", platformSettingsSchema);

export const DEFAULT_PLATFORM_SETTINGS = Object.freeze({
  key: "default",
  defaultTrialDays: 14,
  enforceEmailVerificationInProduction: true,
  supportEmail: "support@eyeclinic.com",
});

export const getPlatformSettings = async () => {
  try {
    const doc = await PlatformSettings.findOne({ key: "default" }).lean();
    if (!doc) return { ...DEFAULT_PLATFORM_SETTINGS };
    return { ...DEFAULT_PLATFORM_SETTINGS, ...doc };
  } catch {
    return { ...DEFAULT_PLATFORM_SETTINGS };
  }
};

export default PlatformSettings;
