import dotenv from "dotenv";
import mongoose from "mongoose";
import { getMongoUri } from "../config/database.js";
import Patient from "../models/patient.model.js";
import "../app.js";

dotenv.config({ path: "./.env" });
const apply = process.env.APPLY_MIGRATIONS === "true";
try {
  await mongoose.connect(getMongoUri());
  const missing = await Patient.find({ $or: [{ medicalRecordNumber: { $exists: false } }, { medicalRecordNumber: null }] }).select("_id createdAt");
  console.log(`${missing.length} patients require medical record numbers`);
  if (apply) {
    for (const patient of missing) {
      const year = patient.createdAt?.getFullYear?.() || new Date().getFullYear();
      patient.medicalRecordNumber = `EC-${year}-${patient._id.toString().slice(-8).toUpperCase()}`;
      await patient.save();
    }
    const defaultBranchId = process.env.DEFAULT_BRANCH_ID;
    const defaultOrganizationId = process.env.DEFAULT_ORGANIZATION_ID;
    if (defaultOrganizationId && mongoose.isValidObjectId(defaultOrganizationId)) {
      const tenantModels = ["User", "Branch", "Patient", "Appointment", "DoctorSchedule", "Prescription", "Encounter", "Invoice", "InventoryItem", "StockMovement", "DiagnosticOrder", "OpticalOrder", "Surgery", "InsuranceClaim", "Dispense", "PatientAccount", "AuditLog"];
      for (const name of tenantModels) if (mongoose.models[name]) await mongoose.models[name].updateMany({ $or: [{ organization: { $exists: false } }, { organization: null }] }, { $set: { organization: defaultOrganizationId } });
      console.log("Legacy records linked to DEFAULT_ORGANIZATION_ID");
    }
    if (defaultBranchId && mongoose.isValidObjectId(defaultBranchId)) {
      const branchScopedModels = ["User", "Patient", "Appointment", "DoctorSchedule", "Prescription", "Encounter", "Invoice", "InventoryItem", "DiagnosticOrder", "OpticalOrder", "Surgery", "InsuranceClaim", "Dispense"];
      for (const name of branchScopedModels) if (mongoose.models[name]) await mongoose.models[name].updateMany({ $or: [{ branch: { $exists: false } }, { branch: null }] }, { $set: { branch: defaultBranchId } });
      console.log("Unassigned records linked to DEFAULT_BRANCH_ID");
    }
    await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
    console.log("Migration and index synchronization complete");
  } else console.log("Dry run only. Set APPLY_MIGRATIONS=true to apply changes.");
} finally {
  await mongoose.connection.close();
}
