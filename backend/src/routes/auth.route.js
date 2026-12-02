import { Router } from "express";
import {
  forgotPassword,
  resetPassword,
  changePassword,
  refreshToken,
  verifyEmail,
  resendVerification,
} from "../controllers/auth.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { refreshLimiter, resetLimiter } from "../middlewares/rateLimiter.middleware.js";
 
const router = Router();
 
router.post("/forgot-password", resetLimiter, forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.post("/verify-email/:token", verifyEmail);
router.post("/resend-verification", protect, resetLimiter, resendVerification);
router.post("/change-password", protect, changePassword);
router.post("/refresh-token", refreshLimiter, refreshToken);
 
export default router;
