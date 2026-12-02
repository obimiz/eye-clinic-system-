import { Router } from "express";
import { addAmendment, cancelConsultation, completeConsultation, createEncounter, getEncounter, listEncounters, listPatientEncounters, updateEncounter } from "../controllers/encounter.controller.js";
import { protect, requireAnyPermission, requirePermission } from "../middlewares/auth.middleware.js";

const router = Router();
router.get("/", protect, requirePermission("encounter.read"), listEncounters);
router.post("/", protect, requireAnyPermission("encounter.write", "encounter.triage"), createEncounter);
router.get("/patient/:patientId", protect, requirePermission("encounter.read"), listPatientEncounters);
router.get("/:id", protect, requirePermission("encounter.read"), getEncounter);
router.put("/:id", protect, requireAnyPermission("encounter.write", "encounter.triage"), updateEncounter);
router.patch("/:id", protect, requireAnyPermission("encounter.write", "encounter.triage"), updateEncounter);
router.patch("/:id/complete", protect, requirePermission("encounter.write"), completeConsultation);
router.patch("/:id/cancel", protect, requirePermission("encounter.write"), cancelConsultation);
router.post("/:id/amendments", protect, requirePermission("encounter.write"), addAmendment);
export default router;
