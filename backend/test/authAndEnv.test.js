import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import {
  getAccessTokenSecret,
  getPlatformTokenSecret,
  getRefreshTokenSecret,
  getSmtpConfig,
  validateRequiredEnv,
} from "../src/config/env.js";
import {
  generatePlatformToken,
  generateRefreshToken,
  generateToken,
} from "../src/utils/generateToken.js";
import {
  clearPlatformAuthCookies,
  setPlatformAuthCookies,
} from "../src/utils/cookies.js";

const withEnv = (overrides, fn) => {
  const prev = {};
  for (const key of Object.keys(overrides)) {
    prev[key] = process.env[key];
    if (overrides[key] === undefined) delete process.env[key];
    else process.env[key] = overrides[key];
  }
  try {
    return fn();
  } finally {
    for (const key of Object.keys(overrides)) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  }
};

test("JWT secrets reject missing, short, placeholder, or identical values", () => {
  withEnv({ JWT_SECRET: undefined, JWT_REFRESH_SECRET: undefined }, () => {
    assert.throws(() => getAccessTokenSecret(), /JWT_SECRET environment variable is required/);
  });

  withEnv({ JWT_SECRET: "short", JWT_REFRESH_SECRET: "a-very-strong-refresh-secret-value" }, () => {
    assert.throws(() => getAccessTokenSecret(), /at least 16 characters/);
  });

  withEnv({ JWT_SECRET: "replace-with-a-long-random-secret" }, () => {
    assert.throws(() => getAccessTokenSecret(), /placeholder|insecure/);
  });

  withEnv({
    JWT_SECRET: "strong-access-secret-1234567890",
    JWT_REFRESH_SECRET: "strong-access-secret-1234567890",
  }, () => {
    assert.throws(() => getRefreshTokenSecret(), /must be different from JWT_SECRET/);
  });

  withEnv({
    MONGODB_URI: "mongodb://127.0.0.1:27017/isolated-test",
    JWT_SECRET: "strong-access-secret-1234567890",
    JWT_REFRESH_SECRET: "strong-refresh-secret-0987654321",
    JWT_PLATFORM_SECRET: "strong-platform-secret-abcdefghij",
  }, () => {
    const status = validateRequiredEnv();
    assert.equal(typeof status.smtpConfigured, "boolean");
    assert.equal(getAccessTokenSecret(), "strong-access-secret-1234567890");
    assert.equal(getRefreshTokenSecret(), "strong-refresh-secret-0987654321");
    assert.equal(getPlatformTokenSecret(), "strong-platform-secret-abcdefghij");
  });
});

test("clinic, refresh, and platform tokens carry strictly isolated scopes", () => {
  withEnv({
    JWT_SECRET: "strong-access-secret-1234567890",
    JWT_REFRESH_SECRET: "strong-refresh-secret-0987654321",
    JWT_PLATFORM_SECRET: "strong-platform-secret-abcdefghij",
  }, () => {
    const access = jwt.verify(generateToken("user-1"), getAccessTokenSecret());
    const refresh = jwt.verify(generateRefreshToken("user-1"), getRefreshTokenSecret());
    const platform = jwt.verify(
      generatePlatformToken({ _id: "plat-1", role: "PLATFORM_OWNER" }),
      getPlatformTokenSecret()
    );

    assert.equal(access.scope, "CLINIC");
    assert.equal(refresh.scope, "CLINIC_REFRESH");
    assert.equal(platform.scope, "PLATFORM");
    assert.equal(platform.role, "PLATFORM_OWNER");

    assert.throws(() => jwt.verify(generateToken("user-1"), getRefreshTokenSecret()));
    assert.throws(() => jwt.verify(generateToken("user-1"), getPlatformTokenSecret()));
  });
});

test("SMTP configuration validation detects incomplete or placeholder values", () => {
  withEnv({
    EMAIL_HOST: "",
    EMAIL_PORT: "587",
    EMAIL_USER: "your_gmail@gmail.com",
    EMAIL_PASS: "",
    EMAIL_FROM: "",
  }, () => {
    const cfg = getSmtpConfig();
    assert.equal(cfg.configured, false);
    assert.ok(cfg.missing.includes("EMAIL_HOST"));
    assert.ok(cfg.missing.includes("EMAIL_USER"));
    assert.ok(cfg.missing.includes("EMAIL_PASS"));
    assert.ok(cfg.missing.includes("EMAIL_FROM"));
  });

  withEnv({
    EMAIL_HOST: "smtp.mailtrap.io",
    EMAIL_PORT: "465",
    EMAIL_USER: "dev-user",
    EMAIL_PASS: "dev-pass-secret",
    EMAIL_FROM: "EyeClinic <no-reply@clinic.test>",
  }, () => {
    const cfg = getSmtpConfig();
    assert.equal(cfg.configured, true);
    assert.equal(cfg.secure, true);
    assert.deepEqual(cfg.missing, []);
  });
});

test("platform auth cookies are isolated from clinic cookies", () => {
  const written = [];
  const cleared = [];
  const res = {
    cookie: (name, value, options) => written.push({ name, value, options }),
    clearCookie: (name, options) => cleared.push({ name, options }),
  };

  setPlatformAuthCookies(res, "platform-jwt");
  assert.deepEqual(written.map((c) => c.name), ["platformAccessToken", "platformCsrfToken"]);
  assert.equal(written.find((c) => c.name === "platformAccessToken").options.httpOnly, true);
  assert.equal(written.find((c) => c.name === "platformCsrfToken").options.httpOnly, false);

  clearPlatformAuthCookies(res);
  assert.deepEqual(cleared.map((c) => c.name), ["platformAccessToken", "platformCsrfToken"]);
});
