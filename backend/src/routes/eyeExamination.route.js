import { Router } from "express";
import { amendEyeExamination, cancelEyeExamination, completeEyeExamination, createEyeExamination, getConsultationEyeExamination, getEyeExamination, getPatientEyeExaminations, listEyeExaminations, updateEyeExamination } from "../controllers/eyeExamination.controller.js";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";

const router = Router();
router.get("/", protect, requirePermission("diagnostic.read"), listEyeExaminations);
router.post("/", protect, requirePermission("diagnostic.write"), createEyeExamination);
router.get("/patient/:patientId", protect, requirePermission("diagnostic.read"), getPatientEyeExaminations);
router.get("/consultation/:consultationId", protect, requirePermission("diagnostic.read"), getConsultationEyeExamination);
router.get("/:id", protect, requirePermission("diagnostic.read"), getEyeExamination);
router.patch("/:id", protect, requirePermission("diagnostic.write"), updateEyeExamination);
router.patch("/:id/complete", protect, requirePermission("diagnostic.write"), completeEyeExamination);
router.patch("/:id/cancel", protect, requirePermission("diagnostic.write"), cancelEyeExamination);
router.post("/:id/amendments", protect, requirePermission("diagnostic.write"), amendEyeExamination);
export default router;
