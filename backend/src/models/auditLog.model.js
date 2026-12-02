import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  actorType: { type: String, enum: ["USER", "PLATFORM_USER", "SYSTEM"], default: "USER" },
  actorRole: String,
  action: { type: String, required: true, index: true },
  entityType: { type: String, required: true, index: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  category: { type: String, index: true },
  severity: { type: String, enum: ["INFO", "WARNING", "CRITICAL"], default: "INFO" },
  description: String,
  changedFields: [String],
  requestId: String,
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  ipAddress: String,
  userAgent: String,
}, { timestamps: true });

auditLogSchema.index({ organization: 1, createdAt: -1 });
auditLogSchema.index({ organization: 1, entityType: 1, entityId: 1, createdAt: -1 });

export default mongoose.model("AuditLog", auditLogSchema);
