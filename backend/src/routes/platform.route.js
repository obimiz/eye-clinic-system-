import { Router } from "express";
import {
  login,
  logout,
  me,
  dashboard,
  clinics,
  getClinicDetail,
  plans,
  createPlan,
  updatePlan,
  updateClinic,
  listSubscriptions,
  listPayments,
  listPlatformUsers,
  createPlatformUser,
  updatePlatformUser,
  listPlatformNotifications,
  listPlatformAuditLogs,
  getSettings,
  updateSettings,
} from "../controllers/platform.controller.js";
import { platformProtect, requirePlatformRole } from "../middlewares/platform.middleware.js";
import { loginLimiter } from "../middlewares/rateLimiter.middleware.js";

const router = Router();

router.post("/auth/login", loginLimiter, login);

router.use(platformProtect);

router.post("/auth/logout", logout);
router.get("/auth/me", me);
router.get("/dashboard", dashboard);
router.get("/clinics", clinics);
router.get("/clinics/:id", getClinicDetail);
router.patch("/clinics/:id", requirePlatformRole("PLATFORM_OWNER", "PLATFORM_ADMIN"), updateClinic);
router.get("/plans", plans);
router.post("/plans", requirePlatformRole("PLATFORM_OWNER"), createPlan);
router.patch("/plans/:id", requirePlatformRole("PLATFORM_OWNER", "PLATFORM_ADMIN"), updatePlan);
router.get("/subscriptions", listSubscriptions);
router.get("/payments", listPayments);
router.get("/users", requirePlatformRole("PLATFORM_OWNER", "PLATFORM_ADMIN"), listPlatformUsers);
router.post("/users", requirePlatformRole("PLATFORM_OWNER"), createPlatformUser);
router.patch("/users/:id", requirePlatformRole("PLATFORM_OWNER"), updatePlatformUser);
router.get("/notifications", listPlatformNotifications);
router.get("/audit-logs", listPlatformAuditLogs);
router.get("/settings", getSettings);
router.patch("/settings", requirePlatformRole("PLATFORM_OWNER"), updateSettings);

export default router;
