const ROLE_PERMISSIONS = {
  platform_admin: ["platform.manage"],
  admin: ["*"],
  doctor: ["dashboard.read", "patient.read", "patient.demographics.write", "patient.clinical.read", "patient.clinical.write", "appointment.read", "appointment.write", "appointment.queue", "prescription.read", "prescription.write", "encounter.read", "encounter.write", "diagnostic.read", "diagnostic.write", "surgery.read", "surgery.write"],
  ophthalmologist: ["dashboard.read", "patient.read", "patient.demographics.write", "patient.clinical.read", "patient.clinical.write", "appointment.read", "appointment.write", "appointment.queue", "prescription.read", "prescription.write", "encounter.read", "encounter.write", "diagnostic.read", "diagnostic.write", "surgery.read", "surgery.write"],
  optometrist: ["dashboard.read", "patient.read", "patient.demographics.write", "patient.clinical.read", "patient.clinical.write", "appointment.read", "appointment.write", "appointment.queue", "prescription.read", "prescription.write", "encounter.read", "encounter.write", "diagnostic.read", "diagnostic.write"],
  nurse: ["dashboard.read", "patient.read", "patient.demographics.write", "patient.clinical.read", "patient.clinical.write", "appointment.read", "appointment.queue", "encounter.read", "encounter.triage", "diagnostic.read", "diagnostic.write"],
  receptionist: ["dashboard.read", "patient.read", "patient.demographics.write", "appointment.read", "appointment.write", "appointment.queue", "billing.read", "billing.write", "optical.read"],
  cashier: ["dashboard.read", "patient.read", "billing.read", "billing.write"],
  pharmacist: ["patient.read", "prescription.read", "inventory.read", "inventory.write", "inventory.dispense"],
  optician: ["patient.read", "prescription.read", "optical.read", "optical.write", "inventory.read"],
  technician: ["patient.read", "diagnostic.read", "diagnostic.write"],
  manager: ["dashboard.read", "patient.read", "appointment.read", "billing.read", "insurance.read", "insurance.write", "inventory.read", "inventory.write", "inventory.dispense", "optical.read", "surgery.read", "report.read"],
  auditor: ["dashboard.read", "audit.read", "billing.read", "report.read"],
};

import { LEGACY_ALIASES } from "./rbac.js";

const hasPermission = (user, permission) => {
  if (Array.isArray(user?._effectivePermissions) && (user._effectivePermissions.includes(permission) || user._effectivePermissions.includes(LEGACY_ALIASES[permission]))) return true;
  const permissions = ROLE_PERMISSIONS[user?.role] || [];
  return permissions.includes("*") || permissions.includes(permission) || permissions.includes(LEGACY_ALIASES[permission]);
};

export { ROLE_PERMISSIONS, hasPermission };
