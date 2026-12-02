import { Router } from "express";
import { addAmendment, cancelConsultation, completeConsultation, createEncounter, getEncounter, listEncounters, listPatientEncounters, updateEncounter } from "../controllers/encounter.controller.js";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";

const router = Router();
router.get("/", protect, requirePermission("encounter.read"), listEncounters);
router.post("/", protect, requirePermission("encounter.write"), createEncounter);
router.get("/patient/:patientId", protect, requirePermission("encounter.read"), listPatientEncounters);
router.get("/:id", protect, requirePermission("encounter.read"), getEncounter);
router.patch("/:id", protect, requirePermission("encounter.write"), updateEncounter);
router.patch("/:id/complete", protect, requirePermission("encounter.write"), completeConsultation);
router.patch("/:id/cancel", protect, requirePermission("encounter.write"), cancelConsultation);
router.post("/:id/amendments", protect, requirePermission("encounter.write"), addAmendment);
export default router;
