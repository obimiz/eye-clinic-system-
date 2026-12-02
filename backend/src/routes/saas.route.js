import { Router } from "express";
import { listOrganizations, onboardOrganization, publicConfig, tenantSummary, subscriptionSummary, updateOrganization } from "../controllers/saas.controller.js";
import { protect, restrictTo } from "../middlewares/auth.middleware.js";
import { platformProtect, requirePlatformRole } from "../middlewares/platform.middleware.js";
import { onboardingLimiter } from "../middlewares/rateLimiter.middleware.js";
import { confirmCheckout, listBillingTransactions, listPlans, startCheckout } from "../controllers/flutterwave.controller.js";

const deprecateLegacyPlatformRoute = (req, res, next) => {
  res.setHeader("Deprecation", "true");
  res.setHeader("X-Deprecation-Notice", "Use /api/v1/platform/clinics with PlatformUser authentication.");
  next();
};

const router = Router();
router.get("/public-config", publicConfig);
router.post("/onboard", onboardingLimiter, onboardOrganization);
router.get("/tenant", protect, restrictTo("admin"), tenantSummary);
router.get("/subscription", protect, restrictTo("admin"), subscriptionSummary);
router.post("/billing/checkout", protect, restrictTo("admin"), startCheckout);
router.post("/billing/confirm", protect, restrictTo("admin"), confirmCheckout);
router.get("/billing/transactions", protect, restrictTo("admin"), listBillingTransactions);
router.get("/billing/plans", protect, restrictTo("admin"), listPlans);
// Deprecated legacy platform endpoints — consolidated onto PlatformUser authentication
router.get("/platform/organizations", deprecateLegacyPlatformRoute, platformProtect, requirePlatformRole("PLATFORM_OWNER", "PLATFORM_ADMIN"), listOrganizations);
router.put("/platform/organizations/:id", deprecateLegacyPlatformRoute, platformProtect, requirePlatformRole("PLATFORM_OWNER", "PLATFORM_ADMIN"), updateOrganization);
export default router;
