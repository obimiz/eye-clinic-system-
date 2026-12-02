import mongoose from "mongoose";
const schema = new mongoose.Schema({ organization: { type: mongoose.Schema.Types.ObjectId, required: true }, kind: { type: String, required: true }, value: { type: Number, default: 0 } }); schema.index({ organization: 1, kind: 1 }, { unique: true }); export default mongoose.model("OpticalCounter", schema);
