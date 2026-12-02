import { Router } from "express";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";
import { getSettings, updateSection } from "../controllers/settings.controller.js";
const router = Router();
router.get("/", protect, requirePermission("settings.view"), getSettings);
router.patch("/:section", protect, requirePermission("settings.manage"), updateSection);
export default router;
