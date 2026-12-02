import { Router } from "express";
import { addStaff, loginUser, logoutUser } from "../controllers/user.controller.js";
import { getAllStaff, getSingleStaff, updateStaff, deleteStaff, changeStaffRole, deactivateStaff, getActiveDoctors } from "../controllers/staff.controller.js";
import { protect, requirePermission, restrictTo } from "../middlewares/auth.middleware.js";
import { loginLimiter } from "../middlewares/rateLimiter.middleware.js";
import Branch from "../models/branch.model.js";
import { getOrCreateClinicSettings } from "../utils/clinicSettings.js";
 
const router = Router();
 
// ─── Public routes ────────────────────────────────────────────
router.post("/login", loginLimiter, loginUser);
 
// ─── Auth routes ──────────────────────────────────────────────
router.post("/logout", protect, logoutUser);
router.get("/profile", protect, async (req, res) => {
  const currentBranch = req.user.branch ? await Branch.findOne({ _id: req.user.branch, organization: req.user.organization }).select("name") : null;
  const clinicSettings = await getOrCreateClinicSettings(req.user.organization);
  const tenant = { ...req.tenant.toObject(), settings: { ...(req.tenant.settings || {}), ...(clinicSettings.branding || {}) }, clinicSettings: clinicSettings.toObject() };
  res.status(200).json({
    message: "Profile fetched successfully",
    user: { ...req.user.toObject(), tenant, currentBranch: currentBranch ? { id: currentBranch._id, name: currentBranch.name } : null },
  });
});
router.get("/doctors", protect, requirePermission("appointment.read"), getActiveDoctors);
 
// ─── Admin only — Staff Management ───────────────────────────
router.post("/add-staff", protect, restrictTo("admin"), addStaff);
router.get("/all", protect, restrictTo("admin"), getAllStaff);
router.delete("/:id", protect, restrictTo("admin"), deleteStaff);
router.put("/:id/role", protect, requirePermission("roles.assign"), changeStaffRole);
router.put("/:id/deactivate", protect, restrictTo("admin"), deactivateStaff);
 
// ─── Protected — any logged in staff ─────────────────────────
router.get("/:id", protect, getSingleStaff);
router.put("/:id", protect, updateStaff);
 
export default router;
