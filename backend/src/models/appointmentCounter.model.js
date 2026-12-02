import mongoose from "mongoose";

const appointmentCounterSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  kind: { type: String, enum: ["appointment", "queue"], required: true },
  dateKey: { type: String, default: "permanent" },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", default: null },
  sequence: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

appointmentCounterSchema.index({ organization: 1, kind: 1, dateKey: 1, branch: 1 }, { unique: true });

export default mongoose.model("AppointmentCounter", appointmentCounterSchema);
