import User from "../models/user.model.js";
import crypto from "crypto";
import { generateRefreshToken, generateToken } from "../utils/generateToken.js";
import { clearAuthCookies, setAuthCookies } from "../utils/cookies.js";
import Organization from "../models/organization.model.js";
import Branch from "../models/branch.model.js";
import { getOrCreateClinicSettings } from "../utils/clinicSettings.js";
import { writeSecurityAudit } from "../utils/audit.js";



// ─── Add Staff (Admin only) ───────────────────────────────────
// POST /api/v1/users/add-staff
// Access: Admin only
const addStaff = async (req, res) => {
  try {
    const { firstName, lastName, email, password, role, phone, specialization, licenceNumber, department, branch } = req.body;

    // Basic validation
    if (!firstName || !lastName || !email || !password || !role) {
      return res.status(400).json({
        message: "First name, last name, email, password and role are required!",
      });
    }
    const organization = await Organization.findById(req.user.organization).select("limits.staff");
    if (!organization) return res.status(404).json({ message: "Clinic organization not found" });
    const staffCount = await User.countDocuments({ organization: req.user.organization, isActive: true });
    if (staffCount >= organization.limits.staff) return res.status(409).json({ message: "Your subscription staff limit has been reached" });
    if (branch && !await Branch.exists({ _id: branch, organization: req.user.organization, isActive: true })) return res.status(400).json({ message: "Branch does not belong to this clinic" });
 
    // Check if staff already exists
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: "Staff with this email already exists!" });
    }
 
    // Create staff
    const staff = await User.create({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password,
      role,
      phone,
      specialization,
      licenceNumber,
      department,
      organization: req.user.organization,
      branch,
      isActive: true,
    });
 
    res.status(201).json({
      message: `${role} added successfully`,
      staff: {
        id: staff._id,
        firstName: staff.firstName,
        lastName: staff.lastName,
        email: staff.email,
        role: staff.role,
        phone: staff.phone,
        specialization: staff.specialization,
        department: staff.department,
      },
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error: error.message });
  }
};
 
// ─── Login ────────────────────────────────────────────────────
// POST /api/v1/users/login
// Access: Public
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
 
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required!" });
    }
 
    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
 
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }
 
    // Check if account is active
    if (!user.isActive || ["DISABLED", "LOCKED"].includes(user.accountStatus)) {
      return res.status(403).json({ message: "Your account has been deactivated. Contact admin." });
    }
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      req.user = user;
      await writeSecurityAudit(req, "LOGIN_FAILED", { reasonCategory: "INVALID_CREDENTIALS", email: user.email }, { category: "AUTHENTICATION", entityType: "USER", entityId: user._id, description: "Invalid credentials" });
      return res.status(400).json({ message: "Invalid email or password" });
    }
    let tenant = null;
    let currentBranch = null;
    if (user.role === "platform_admin") {
      return res.status(403).json({
        message: "Legacy platform_admin login is deprecated. Sign in with a PlatformUser account at /platform/login.",
      });
    }
    if (!user.organization) {
      return res.status(403).json({ message: "Your account is not assigned to a clinic workspace." });
    }
    tenant = await Organization.findById(user.organization).select("name slug status plan trialEndsAt subscriptionEndsAt limits settings phone billingEmail currency timezone");
    if (!tenant || tenant.status === "cancelled") {
      return res.status(403).json({ message: "This clinic workspace is not active." });
    }
    if (tenant.status === "suspended" && user.role !== "admin") {
      return res.status(403).json({ message: "This clinic workspace is suspended. Contact your clinic administrator or platform support." });
    }
    const clinicSettings = await getOrCreateClinicSettings(user.organization);
    tenant = { ...tenant.toObject(), settings: { ...(tenant.settings || {}), ...(clinicSettings.branding || {}) }, clinicSettings: clinicSettings.toObject() };
    if (user.branch) currentBranch = await Branch.findOne({ _id: user.branch, organization: user.organization }).select("name");
 
    // Update last login
    user.lastLogin = new Date();
    await user.save();
    await writeSecurityAudit(req, "LOGIN_SUCCESS", { email: user.email }, { category: "AUTHENTICATION", severity: "INFO", description: "User signed in successfully", entityType: "USER", entityId: user._id });
 
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);
    user.refreshToken = crypto.createHash("sha256").update(refreshToken).digest("hex");
    await user.save();
    setAuthCookies(res, token, refreshToken);
    res.status(200).json({
      message: "Logged in successfully",
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
        specialization: user.specialization,
        department: user.department,
        organization: user.organization,
        branch: user.branch,
        currentBranch: currentBranch ? { id: currentBranch._id, name: currentBranch.name } : null,
        tenant,
      },
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Logout ───────────────────────────────────────────────────
// POST /api/v1/users/logout
// Access: Protected
const logoutUser = async (req, res) => {
  try {
    await writeSecurityAudit(req, "LOGOUT", {}, { category: "AUTHENTICATION", severity: "INFO", description: "User signed out", entityType: "USER", entityId: req.user._id });
    await User.findByIdAndUpdate(req.user._id, { $unset: { refreshToken: 1 } });
    clearAuthCookies(res);
    res.status(200).json({
      message: "Logged out successfully",
      token: null,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};

export { addStaff, loginUser, logoutUser };
