import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { getAccessTokenSecret } from "../utils/generateToken.js";
import { hasPermission } from "../config/permissions.js";
import { parseCookies } from "../utils/cookies.js";
import Organization from "../models/organization.model.js";
import Role from "../models/role.model.js";

const stripQuery = (url = "") => String(url).split("?")[0];

const EXPIRED_ALLOWED_PREFIXES = [
  "/api/v1/users/profile",
  "/api/v1/users/logout",
  "/api/v1/auth/change-password",
  "/api/v1/auth/resend-verification",
  "/api/v1/roles/me/permissions",
  "/api/v1/saas/tenant",
  "/api/v1/saas/subscription",
  "/api/v1/saas/billing/",
];

const ESSENTIAL_MEDICAL_READ_PREFIXES = [
  "/api/v1/patients",
  "/api/v1/encounters",
  "/api/v1/consultations",
  "/api/v1/eye-examinations",
  "/api/v1/prescriptions",
];

const SUSPENDED_ADMIN_SUPPORT_PATHS = [
  { method: "GET", prefix: "/api/v1/users/profile" },
  { method: "POST", prefix: "/api/v1/users/logout" },
  { method: "POST", prefix: "/api/v1/auth/change-password" },
  { method: "GET", prefix: "/api/v1/roles/me/permissions" },
  { method: "GET", prefix: "/api/v1/saas/tenant" },
  { method: "GET", prefix: "/api/v1/saas/subscription" },
  { method: "GET", prefix: "/api/v1/saas/billing/transactions" },
];

const matchesPrefix = (pathname, prefix) => {
  if (prefix.endsWith("/")) return pathname.startsWith(prefix);
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
};

export const evaluateTenantAccess = ({
  tenant,
  user,
  method = "GET",
  originalUrl = "",
  now = new Date(),
  enforceEmailVerification = process.env.NODE_ENV === "production",
}) => {
  if (!tenant) {
    return { allowed: false, status: 403, code: "WORKSPACE_INACTIVE", message: "This clinic workspace is not active." };
  }

  const pathname = stripQuery(originalUrl);
  const upperMethod = String(method || "GET").toUpperCase();

  // In production, newly registered users with emailVerified === false must verify before operational access
  // Existing legacy records (emailVerified === undefined) remain unaffected.
  if (
    enforceEmailVerification &&
    user?.emailVerified === false &&
    !EXPIRED_ALLOWED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
  ) {
    return {
      allowed: false,
      status: 403,
      code: "EMAIL_VERIFICATION_REQUIRED",
      message: "Please verify your email address before accessing clinic operations.",
    };
  }

  if (tenant.status === "cancelled") {
    return {
      allowed: false,
      status: 403,
      code: "WORKSPACE_CANCELLED",
      message: "This clinic workspace has been cancelled. Contact platform support.",
    };
  }

  if (tenant.status === "suspended") {
    const isAdminSupportAccess =
      user?.role === "admin" &&
      SUSPENDED_ADMIN_SUPPORT_PATHS.some(
        (rule) => rule.method === upperMethod && matchesPrefix(pathname, rule.prefix)
      );
    if (isAdminSupportAccess) {
      return { allowed: true, mode: "suspended_support" };
    }
    return {
      allowed: false,
      status: 403,
      code: "WORKSPACE_SUSPENDED",
      message: "This clinic workspace is suspended. Contact platform support to reactivate.",
    };
  }

  const isTrialExpired =
    tenant.status === "trial" && Boolean(tenant.trialEndsAt && new Date(tenant.trialEndsAt) < now);
  const isSubscriptionExpired =
    tenant.status === "active" && Boolean(tenant.subscriptionEndsAt && new Date(tenant.subscriptionEndsAt) < now);
  const isPastDue = tenant.status === "past_due";

  if (isTrialExpired || isSubscriptionExpired || isPastDue) {
    if (EXPIRED_ALLOWED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
      return { allowed: true, mode: "expired_account_management" };
    }
    if (
      upperMethod === "GET" &&
      ESSENTIAL_MEDICAL_READ_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
    ) {
      return { allowed: true, mode: "expired_medical_readonly" };
    }
    return {
      allowed: false,
      status: 402,
      code: "SUBSCRIPTION_EXPIRED",
      message: isTrialExpired
        ? "Your clinic trial has expired. Please activate a subscription."
        : "Your clinic subscription has expired. Please renew to continue.",
    };
  }

  return { allowed: true, mode: "active" };
};

// ─── Protect Route — checks if user is logged in ─────────────
const protect = async (req, res, next) => {
  try {
    let token;

    // Check if token is in the Authorization header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }
    const cookies = parseCookies(req.headers.cookie);
    const usesCookie = !token && Boolean(cookies.accessToken);
    if (!token) token = cookies.accessToken;

    // No token found
    if (!token) {
      return res.status(401).json({
        message: "Access denied. No token provided. Please log in.",
      });
    }
    if (usesCookie && ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && (!cookies.csrfToken || req.get("x-csrf-token") !== cookies.csrfToken)) {
      return res.status(403).json({ message: "Invalid CSRF token" });
    }

    // Verify token
    const decoded = jwt.verify(token, getAccessTokenSecret());

    // Strict isolation: reject PlatformUser tokens and patient portal tokens on clinic routes
    if (decoded.scope === "PLATFORM") {
      return res.status(403).json({
        message: "Platform credentials cannot access clinic operational routes.",
      });
    }
    if (decoded.type === "patient") {
      return res.status(403).json({
        message: "Patient portal credentials cannot access staff routes.",
      });
    }

    // Find user from token
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        message: "User no longer exists.",
      });
    }

    // Check if user is active
    if (!user.isActive || ["DISABLED", "LOCKED"].includes(user.accountStatus)) {
      return res.status(401).json({
        message: "Your account has been deactivated. Contact admin.",
      });
    }

    // Deprecated legacy User.platform_admin role cannot access clinic operational routes
    if (user.role === "platform_admin") {
      return res.status(403).json({
        message: "Legacy platform_admin access is deprecated. Use PlatformUser authentication at /platform/login.",
      });
    }

    if (!user.organization) {
      return res.status(403).json({ message: "Your account is not assigned to a clinic workspace." });
    }

    const tenant = await Organization.findById(user.organization).select(
      "name slug status plan trialEndsAt subscriptionEndsAt limits settings timezone"
    );

    const access = evaluateTenantAccess({
      tenant,
      user,
      method: req.method,
      originalUrl: req.originalUrl,
    });

    if (!access.allowed) {
      return res.status(access.status).json({ message: access.message, code: access.code });
    }

    req.tenant = tenant;
    req.tenantAccessMode = access.mode;

    if (user.roleRef && user.organization) {
      const assignedRole = await Role.findOne({ _id: user.roleRef, organization: user.organization, isActive: true }).select("permissions").lean();
      user._effectivePermissions = assignedRole?.permissions || [];
    }
    if (req.body && typeof req.body === "object") req.body.organization = user.organization;

    // Attach user to request
    req.user = user;
    next();

  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Invalid token. Please log in again." });
    }
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired. Please log in again." });
    }
    res.status(500).json({ message: "Internal server error", error: error.message });
  }
};
 
// ─── Restrict to Roles — checks if user has permission ───────
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Only ${roles.join(", ")} can do this.`,
      });
    }
    next();
  };
};

const requirePermission = (permission) => (req, res, next) => {
  if (!hasPermission(req.user, permission)) {
    return res.status(403).json({ message: "You do not have permission to perform this action." });
  }
  next();
};

const requireAnyPermission = (...permissions) => (req, res, next) => {
  if (!permissions.some((permission) => hasPermission(req.user, permission))) {
    return res.status(403).json({ message: "You do not have permission to perform this action." });
  }
  next();
};
 
export { protect, requireAnyPermission, requirePermission, restrictTo };
