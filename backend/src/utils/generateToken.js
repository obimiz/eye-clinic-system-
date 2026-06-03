import jwt from "jsonwebtoken";

const ACCESS_TOKEN_SECRET = process.env.JWT_SECRET || "eye-clinic-dev-access-secret";
const REFRESH_TOKEN_SECRET = process.env.JWT_REFRESH_SECRET || "eye-clinic-dev-refresh-secret";
 
// Access token (short lived - 7 days)
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
};
 
// Refresh token (long lived - 30 days)
const generateRefreshToken = (userId) => {
  return jwt.sign(
    { id: userId },
    REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d" }
  );
};
 
export { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET, generateToken, generateRefreshToken };
