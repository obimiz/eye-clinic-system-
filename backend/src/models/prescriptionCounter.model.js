import mongoose from "mongoose";
const schema = new mongoose.Schema({ organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", unique: true }, value: { type: Number, default: 0 } });
export default mongoose.model("PrescriptionCounter", schema);
