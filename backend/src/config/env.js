import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultEnvPath = path.resolve(__dirname, "../../.env");

if (process.env.NODE_ENV !== "test") {
  dotenv.config({ path: process.env.ENV_FILE_PATH || defaultEnvPath });
}

const PLACEHOLDER_PATTERNS = [
  /^replace-with-/i,
  /^your[_-]/i,
  /^change[_-]?me/i,
  /^eye-clinic-dev-/i,
];

const isPlaceholder = (value) => PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value));

export const requireStrongSecret = (name, minLength = 16) => {
  const value = String(process.env[name] || "").trim();
  if (!value) {
    throw new Error(`${name} environment variable is required`);
  }
  if (value.length < minLength) {
    throw new Error(`${name} must be at least ${minLength} characters`);
  }
  if (isPlaceholder(value)) {
    throw new Error(`${name} must not use a placeholder or insecure development default`);
  }
  return value;
};

export const getAccessTokenSecret = () => requireStrongSecret("JWT_SECRET", 16);

export const getRefreshTokenSecret = () => {
  const refreshSecret = requireStrongSecret("JWT_REFRESH_SECRET", 16);
  const accessSecret = getAccessTokenSecret();
  if (refreshSecret === accessSecret) {
    throw new Error("JWT_REFRESH_SECRET must be different from JWT_SECRET");
  }
  return refreshSecret;
};

export const getPlatformTokenSecret = () => {
  if (process.env.JWT_PLATFORM_SECRET) {
    const platformSecret = requireStrongSecret("JWT_PLATFORM_SECRET", 16);
    if (platformSecret === process.env.JWT_REFRESH_SECRET) {
      throw new Error("JWT_PLATFORM_SECRET must be different from JWT_REFRESH_SECRET");
    }
    return platformSecret;
  }
  return getAccessTokenSecret();
};

export const getSmtpConfig = () => {
  const host = String(process.env.EMAIL_HOST || "").trim();
  const port = Number(process.env.EMAIL_PORT || 587);
  const user = String(process.env.EMAIL_USER || "").trim();
  const pass = String(process.env.EMAIL_PASS || "").trim();
  const from = String(process.env.EMAIL_FROM || "").trim();
  const secure = process.env.EMAIL_SECURE === "true" || port === 465;

  const missing = [];
  if (!host || isPlaceholder(host)) missing.push("EMAIL_HOST");
  if (!Number.isInteger(port) || port < 1 || port > 65535) missing.push("EMAIL_PORT");
  if (!user || isPlaceholder(user)) missing.push("EMAIL_USER");
  if (!pass || isPlaceholder(pass)) missing.push("EMAIL_PASS");
  if (!from || isPlaceholder(from)) missing.push("EMAIL_FROM");

  return {
    configured: missing.length === 0,
    missing,
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
};

export const validateRequiredEnv = () => {
  if (!String(process.env.MONGODB_URI || "").trim()) {
    throw new Error("MONGODB_URI environment variable is required");
  }
  getAccessTokenSecret();
  getRefreshTokenSecret();
  getPlatformTokenSecret();

  const smtp = getSmtpConfig();
  return { smtpConfigured: smtp.configured, smtpMissing: smtp.missing };
};
