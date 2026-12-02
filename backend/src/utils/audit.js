import AuditLog from "../models/auditLog.model.js";

const redact = value => { if (!value || typeof value !== "object") return value; const blocked = /password|token|secret|authorization|cookie|apiKey|hash/i; if (Array.isArray(value)) return value.map(redact); return Object.fromEntries(Object.entries(value).filter(([key]) => !blocked.test(key)).map(([key, item]) => [key, typeof item === "object" ? redact(item) : item])); };
const writeAudit = async (req, action, entityType, entityId, metadata = {}, extra = {}) => {
  if (!req.user || !entityId) return;
  return AuditLog.create({
    organization: req.user.organization,
    actor: req.user._id,
    action,
    entityType,
    entityId,
    metadata: redact(metadata), actorRole: req.user.role, branch: extra.branch || req.user.branch, category: extra.category, severity: extra.severity || "INFO", description: extra.description, changedFields: extra.changedFields, requestId: req.id || req.requestId,
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
  });
};

const writeSecurityAudit = async (req, action, metadata = {}, extra = {}) => AuditLog.create({ organization: req.user?.organization, actor: req.user?._id, actorType: req.user ? "USER" : "SYSTEM", actorRole: req.user?.role, action, entityType: extra.entityType || "SECURITY", entityId: extra.entityId || req.user?._id || undefined, metadata: redact(metadata), category: extra.category || "AUTHORIZATION", severity: extra.severity || "WARNING", description: extra.description, branch: req.user?.branch, requestId: req.id || req.requestId, ipAddress: req.ip, userAgent: req.get("user-agent") });

const writePlatformAudit = async (req, action, entityType, entityId, metadata = {}, extra = {}) => {
  const actor = extra.platformUser || req.platformUser;
  return AuditLog.create({
    organization: extra.organization || undefined,
    actor: actor?._id,
    actorType: actor ? "PLATFORM_USER" : "SYSTEM",
    actorRole: actor?.role,
    action,
    entityType: entityType || "PLATFORM",
    entityId: entityId || actor?._id || undefined,
    metadata: redact(metadata),
    category: extra.category || "PLATFORM_ADMIN",
    severity: extra.severity || "INFO",
    description: extra.description,
    changedFields: extra.changedFields,
    requestId: req?.id || req?.requestId,
    ipAddress: req?.ip,
    userAgent: typeof req?.get === "function" ? req.get("user-agent") : undefined,
  });
};

export { writeAudit, writePlatformAudit, writeSecurityAudit, redact };
