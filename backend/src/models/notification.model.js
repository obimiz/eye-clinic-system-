import mongoose from "mongoose";
const schema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  category: { type: String, required: true, index: true },
  channel: { type: String, enum: ["IN_APP", "EMAIL", "SMS", "WHATSAPP"], default: "IN_APP" },
  deliveryStatus: { type: String, enum: ["PENDING", "QUEUED", "SENT", "DELIVERED", "FAILED", "CANCELLED"], default: "DELIVERED" },
  title: { type: String, required: true, maxlength: 200 }, message: { type: String, required: true, maxlength: 2000 },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient" }, appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment" }, invoice: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice" }, opticalOrder: { type: mongoose.Schema.Types.ObjectId, ref: "OpticalOrder" }, inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem" },
  scheduledFor: Date, readAt: Date, archivedAt: Date, dedupeKey: { type: String, index: true }, createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
schema.index({ organization: 1, recipient: 1, readAt: 1, createdAt: -1 });
schema.index({ organization: 1, dedupeKey: 1 }, { unique: true, sparse: true });
export default mongoose.model("Notification", schema);
