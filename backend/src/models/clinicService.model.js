import mongoose from "mongoose";
const schema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  code: { type: String, trim: true, uppercase: true, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, trim: true, default: "other", maxlength: 80 },
  description: { type: String, trim: true, maxlength: 1000 },
  price: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "NGN", uppercase: true },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
schema.index({ organization: 1, code: 1 }, { unique: true, sparse: true });
schema.index({ organization: 1, name: 1 });
export default mongoose.model("ClinicService", schema);
