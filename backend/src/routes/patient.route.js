import { Router } from "express";
import {
  registerPatient,
  getAllPatients,
  getSinglePatient,
  updatePatient,
  deletePatient,
  getPatientByName,
  getPatientProfile,
  archivePatient,
  restorePatient,
} from "../controllers/patient.controller.js";
import { protect, requirePermission, restrictTo } from "../middlewares/auth.middleware.js";

const router = Router();
 
router.post("/register", protect, requirePermission("patient.demographics.write"), registerPatient);
router.get("/all", protect, requirePermission("patient.read"), getAllPatients);
router.get("/search/:name", protect, requirePermission("patient.read"), getPatientByName);
router.get("/:id/profile", protect, requirePermission("patient.read"), getPatientProfile);
router.get("/:id", protect, requirePermission("patient.read"), getSinglePatient);
router.put("/:id", protect, requirePermission("patient.demographics.write"), updatePatient);
router.patch("/:id", protect, requirePermission("patient.demographics.write"), updatePatient);
router.patch("/:id/archive", protect, requirePermission("patient.demographics.write"), archivePatient);
router.patch("/:id/restore", protect, requirePermission("patient.demographics.write"), restorePatient);
router.delete("/:id", protect, restrictTo("admin"), deletePatient);

export default router;
