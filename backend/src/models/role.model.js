import mongoose from "mongoose";
const schema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  description: String,
  permissions: { type: [String], default: [] },
  isSystem: { type: Boolean, default: false },
  isEditable: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
schema.index({ organization: 1, code: 1 }, { unique: true });
export default mongoose.model("Role", schema);
