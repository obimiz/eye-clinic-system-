import mongoose from "mongoose";

const patientCounterSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, unique: true, index: true },
  sequence: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

export default mongoose.model("PatientCounter", patientCounterSchema);
