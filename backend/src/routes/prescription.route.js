import { Router } from "express";
import {
  createPrescription,
  getPatientPrescriptions,
  getSinglePrescription,
  updatePrescription,
  getAllPrescriptions,
  issuePrescription,
  voidPrescription,
  printPrescription,
} from "../controllers/prescription.controller.js";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";

const router = Router();
router.get("/", protect, requirePermission("prescription.read"), getAllPrescriptions);
 
router.post("/create", protect, requirePermission("prescription.write"), createPrescription);
router.get("/patient/:id", protect, requirePermission("prescription.read"), getPatientPrescriptions);
router.get("/:id/print", protect, requirePermission("prescription.read"), printPrescription);
router.patch("/:id/issue", protect, requirePermission("prescription.write"), issuePrescription);
router.patch("/:id/void", protect, requirePermission("prescription.write"), voidPrescription);
router.get("/:id", protect, requirePermission("prescription.read"), getSinglePrescription);
router.put("/:id", protect, requirePermission("prescription.write"), updatePrescription);
router.patch("/:id", protect, requirePermission("prescription.write"), updatePrescription);

export default router;
