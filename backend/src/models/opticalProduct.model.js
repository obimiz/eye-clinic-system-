import mongoose from "mongoose";
const base = { organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true }, branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true }, code: { type: String, trim: true, uppercase: true, maxlength: 50 }, name: { type: String, required: true, trim: true, maxlength: 180 }, description: { type: String, trim: true, maxlength: 1000 }, sellingPrice: { type: Number, min: 0, required: true }, costPrice: { type: Number, min: 0 }, isActive: { type: Boolean, default: true, index: true }, createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" } };
const frameSchema = new mongoose.Schema({ ...base, brand: String, model: String, category: String, material: String, colour: String, eyeSize: Number, bridgeWidth: Number, templeLength: Number, style: String, notes: String }, { timestamps: true });
const lensSchema = new mongoose.Schema({ ...base, lensType: String, material: String, index: String, coating: String, treatments: [String], notes: String }, { timestamps: true });
const accessorySchema = new mongoose.Schema({ ...base }, { timestamps: true });
for (const schema of [frameSchema, lensSchema, accessorySchema]) schema.index({ organization: 1, code: 1 }, { unique: true, sparse: true });
export const Frame = mongoose.model("OpticalFrame", frameSchema);
export const Lens = mongoose.model("OpticalLens", lensSchema);
export const Accessory = mongoose.model("OpticalAccessory", accessorySchema);
