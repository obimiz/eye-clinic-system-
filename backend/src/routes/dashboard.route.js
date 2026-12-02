import { Router } from "express";
import { getDashboardOverview, getDashboardStats, getRecentActivity } from "../controllers/dashboard.controller.js";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/stats", protect, requirePermission("dashboard.read"), getDashboardStats);
router.get("/recent", protect, requirePermission("dashboard.read"), getRecentActivity);
router.get("/overview", protect, requirePermission("dashboard.view"), getDashboardOverview);

export default router;
