import mongoose from "mongoose";
const hours = new mongoose.Schema({ open: { type: Boolean, default: false }, start: String, end: String }, { _id: false });
const schema = new mongoose.Schema({ organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true }, code: { type: String, required: true, uppercase: true, trim: true }, name: { type: String, required: true, trim: true }, isMain: { type: Boolean, default: false, index: true }, address: { street: String, line2: String, city: String, state: String, country: { type: String, default: "NG" }, postalCode: String }, phone: String, email: String, whatsapp: String, timezone: { type: String, default: "Africa/Lagos" }, workingHours: { type: Map, of: hours }, isActive: { type: Boolean, default: true }, status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", index: true }, createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" } }, { timestamps: true });
schema.index({ organization: 1, code: 1 }, { unique: true });
schema.index({ organization: 1, isMain: 1 }, { unique: true, partialFilterExpression: { isMain: true } });
schema.pre("save", function () { this.isActive = this.status === "ACTIVE"; });
export default mongoose.model("Branch", schema);
