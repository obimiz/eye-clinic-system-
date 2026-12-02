import Role from "../models/role.model.js";
import { ROLE_PERMISSIONS } from "../config/permissions.js";

export const OWNER_PERMISSIONS = [
  "dashboard.read",
  "patient.read",
  "patient.demographics.write",
  "appointment.read",
  "appointment.write",
  "appointment.queue",
  "billing.read",
  "billing.write",
  "optical.read",
  "optical.write",
  "inventory.read",
  "inventory.write",
  "inventory.dispense",
  "report.read",
  "settings.manage",
  "staff.view",
  "staff.create",
  "staff.update",
  "staff.create_account",
  "staff.disable_account",
  "staff.send_password_reset",
  "roles.view",
  "roles.create",
  "roles.update",
  "roles.assign",
  "roles.delete",
];

export const DEFAULT_SYSTEM_ROLES = {
  OWNER: OWNER_PERMISSIONS,
  ADMIN: ["*"],
  DOCTOR: ROLE_PERMISSIONS.doctor,
  OPHTHALMOLOGIST: ROLE_PERMISSIONS.ophthalmologist,
  OPTOMETRIST: ROLE_PERMISSIONS.optometrist,
  RECEPTIONIST: ROLE_PERMISSIONS.receptionist,
  CASHIER: ROLE_PERMISSIONS.cashier,
  OPTICIAN: ROLE_PERMISSIONS.optician,
  INVENTORY_STAFF: ROLE_PERMISSIONS.pharmacist,
};

export const ensureDefaultRolesForOrganization = async (organizationId, RoleModel = Role) => {
  const entries = Object.entries(DEFAULT_SYSTEM_ROLES);
  const roles = await Promise.all(
    entries.map(([code, permissions]) =>
      RoleModel.findOneAndUpdate(
        { organization: organizationId, code },
        {
          $setOnInsert: {
            name: code.replaceAll("_", " "),
            description: `Default ${code.toLowerCase().replaceAll("_", " ")} role`,
            permissions,
            isSystem: true,
            isEditable: false,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      )
    )
  );
  const adminRole = roles.find((role) => role?.code === "ADMIN") || null;
  return { roles, adminRole };
};
