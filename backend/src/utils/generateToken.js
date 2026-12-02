import jwt from "jsonwebtoken";
import { getAccessTokenSecret, getPlatformTokenSecret, getRefreshTokenSecret } from "../config/env.js";

// Access token (short lived — clinic staff only)
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId, scope: "CLINIC" },
    getAccessTokenSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m" }
  );
};

// Refresh token (long lived — 30 days)
const generateRefreshToken = (userId) => {
  return jwt.sign(
    { id: userId, scope: "CLINIC_REFRESH" },
    getRefreshTokenSecret(),
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d" }
  );
};

// Platform administration token (isolated scope)
const generatePlatformToken = (platformUser) => {
  return jwt.sign(
    { id: platformUser._id, scope: "PLATFORM", role: platformUser.role },
    getPlatformTokenSecret(),
    { expiresIn: process.env.JWT_PLATFORM_EXPIRES_IN || "8h" }
  );
};

export {
  getAccessTokenSecret,
  getPlatformTokenSecret,
  getRefreshTokenSecret,
  generatePlatformToken,
  generateRefreshToken,
  generateToken,
};
