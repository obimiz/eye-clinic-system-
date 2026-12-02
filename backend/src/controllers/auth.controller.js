// Password reset, change password, refresh token
 
import crypto from "crypto";
import User from "../models/user.model.js";
import { generateToken, generateRefreshToken, getRefreshTokenSecret } from "../utils/generateToken.js";
import sendEmail from "../utils/sendEmail.js";
import { passwordResetEmail, emailVerificationEmail } from "../utils/emailTemplates.js";
import Organization from "../models/organization.model.js";
import jwt from "jsonwebtoken";
import { clearAuthCookies, parseCookies, setAuthCookies } from "../utils/cookies.js";
import { writeSecurityAudit } from "../utils/audit.js";
 
// ─── Forgot Password ──────────────────────────────────────────
// POST /api/v1/auth/forgot-password
// Access: Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
 
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }
 
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      // Don't reveal if email exists or not
      return res.status(200).json({
        message: "If that email exists, a reset link has been sent.",
      });
    }
 
    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
 
    // Hash token before saving
    user.passwordResetToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
 
    // Expires in 10 minutes
    user.passwordResetExpire = Date.now() + 10 * 60 * 1000;
    await user.save();
 
    // Send email
    const frontendBase = String(process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
    const resetURL = `${frontendBase}/reset-password/${resetToken}`;
 
    try {
      await sendEmail({ to: user.email, subject: "EyeClinic — Password Reset Request", html: passwordResetEmail(user.firstName, resetURL) });
    } catch (emailError) {
      user.passwordResetToken = undefined;
      user.passwordResetExpire = undefined;
      await user.save();
      if (emailError.code === "SMTP_NOT_CONFIGURED") {
        return res.status(503).json({
          message: "Password reset email service is not configured. Contact your administrator.",
        });
      }
      throw emailError;
    }

    req.user = user;
    await writeSecurityAudit(
      req,
      "PASSWORD_RESET_REQUESTED",
      { email: user.email },
      { category: "AUTHENTICATION", severity: "INFO", entityType: "USER", entityId: user._id, description: "Password reset link issued" }
    ).catch(() => {});
 
    res.status(200).json({
      message: "If that email exists, a reset link has been sent.",
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Reset Password ───────────────────────────────────────────
// POST /api/v1/auth/reset-password/:token
// Access: Public
const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    const { token } = req.params;
 
    if (!password) {
      return res.status(400).json({ message: "New password is required" });
    }
 
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }
 
    // Hash the token from URL to compare with stored hash
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");
 
    // Find user with valid token that hasn't expired
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpire: { $gt: Date.now() },
    });
 
    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }
 
    // Set new password
    user.password = password;
    user.mustChangePassword = false;
    user.refreshToken = undefined;
    user.passwordResetToken = undefined;
    user.passwordResetExpire = undefined;
    await user.save();

    req.user = user;
    await writeSecurityAudit(
      req,
      "PASSWORD_RESET_COMPLETED",
      { email: user.email },
      { category: "AUTHENTICATION", severity: "INFO", entityType: "USER", entityId: user._id, description: "Password reset completed and active refresh sessions revoked" }
    ).catch(() => {});
 
    res.status(200).json({ message: "Password reset successfully. Please log in." });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Change Password ──────────────────────────────────────────
// POST /api/v1/auth/change-password
// Access: Protected (logged in user)
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
 
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new password are required" });
    }
 
    if (newPassword.length < 8) {
      return res.status(400).json({ message: "New password must be at least 8 characters" });
    }
 
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: "New password must be different from current password" });
    }
 
    // Get user with password
    const user = await User.findById(req.user._id).select("+password");
 
    // Verify current password
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }
 
    // Update password
    user.password = newPassword;
    user.mustChangePassword = false;
    user.refreshToken = undefined;
    await user.save();
 
    // Generate new tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);
    user.refreshToken = crypto.createHash("sha256").update(refreshToken).digest("hex");
    await user.save();
    setAuthCookies(res, token, refreshToken);
 
    res.status(200).json({
      message: "Password changed successfully",
      token,
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Refresh Token ────────────────────────────────────────────
// POST /api/v1/auth/refresh-token
// Access: Public (with refresh token)
const refreshToken = async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const refreshToken = req.body.refreshToken || cookies.refreshToken;
 
    if (!refreshToken) {
      return res.status(401).json({ message: "Refresh token is required" });
    }
    if (!req.body.refreshToken && (!cookies.csrfToken || req.get("x-csrf-token") !== cookies.csrfToken)) return res.status(403).json({ message: "Invalid CSRF token" });
 
    // Verify refresh token
    const decoded = jwt.verify(refreshToken, getRefreshTokenSecret());
    if (decoded.scope && decoded.scope !== "CLINIC_REFRESH") {
      clearAuthCookies(res);
      return res.status(403).json({ message: "Invalid refresh token scope" });
    }
 
    const user = await User.findById(decoded.id).select("+refreshToken");
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Invalid refresh token" });
    }
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    if (!user.refreshToken || user.refreshToken !== tokenHash) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "Refresh token has been revoked" });
    }
 
    // Generate new access token
    const newToken = generateToken(user._id);
    const newRefreshToken = generateRefreshToken(user._id);
    user.refreshToken = crypto.createHash("sha256").update(newRefreshToken).digest("hex");
    await user.save();
    setAuthCookies(res, newToken, newRefreshToken);
 
    res.status(200).json({
      message: "Token refreshed successfully",
      token: newToken,
    });
 
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Refresh token expired. Please log in again." });
    }
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Verify Email ─────────────────────────────────────────────
// POST /api/v1/auth/verify-email/:token
// Access: Public
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token || token.length < 16) {
      return res.status(400).json({ message: "Invalid verification token" });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired verification link" });
    }

    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationToken = undefined;
    user.emailVerificationExpire = undefined;
    await user.save();

    req.user = user;
    await writeSecurityAudit(
      req,
      "EMAIL_VERIFIED",
      { email: user.email },
      { category: "AUTHENTICATION", severity: "INFO", entityType: "USER", entityId: user._id, description: "Account email verified" }
    ).catch(() => {});

    return res.status(200).json({ message: "Email verified successfully." });
  } catch (error) {
    return res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};

// ─── Resend Verification Email ────────────────────────────────
// POST /api/v1/auth/resend-verification
// Access: Protected
const resendVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "Account not found" });
    if (user.emailVerified !== false) {
      return res.status(200).json({ message: "Your email address is already verified." });
    }

    const verificationToken = crypto.randomBytes(32).toString("hex");
    user.emailVerificationToken = crypto.createHash("sha256").update(verificationToken).digest("hex");
    user.emailVerificationExpire = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const org = user.organization ? await Organization.findById(user.organization).select("name").lean() : null;
    const frontendBase = String(process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
    const verifyURL = `${frontendBase}/verify-email/${verificationToken}`;

    try {
      await sendEmail({
        to: user.email,
        subject: `Verify your ${org?.name || "EyeClinic"} email address`,
        html: emailVerificationEmail(user.firstName, org?.name || "EyeClinic", verifyURL),
      });
    } catch (emailError) {
      if (emailError.code === "SMTP_NOT_CONFIGURED") {
        return res.status(503).json({
          message: "Verification email service is not configured. Contact your administrator.",
        });
      }
      throw emailError;
    }

    return res.status(200).json({ message: "Verification email sent. Please check your inbox." });
  } catch (error) {
    return res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};

export { forgotPassword, resetPassword, changePassword, refreshToken, verifyEmail, resendVerification };
 
 
