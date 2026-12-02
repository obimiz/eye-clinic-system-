import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { bootstrapPlatformOwner, validateOwnerPassword } from "../src/seed/platformOwner.seed.js";
import { recoverAccount } from "../src/scripts/recoverAccount.js";
import { platformProtect, requirePlatformRole } from "../src/middlewares/platform.middleware.js";
import { protect } from "../src/middlewares/auth.middleware.js";
import { generatePlatformToken, generateToken } from "../src/utils/generateToken.js";

const makeRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test("bootstrapPlatformOwner enforces strong passwords and is idempotent", async () => {
  assert.ok(validateOwnerPassword("short1!"));
  assert.ok(validateOwnerPassword("alllowercase123!"));
  assert.equal(validateOwnerPassword("StrongOwner#2026"), null);

  const records = [];
  const FakePlatformUser = {
    async findOne(query) {
      return (
        records.find((r) =>
          Object.entries(query).every(([k, v]) => r[k] === v)
        ) || null
      );
    },
    async create(doc) {
      const created = { _id: `plat-${records.length + 1}`, ...doc };
      records.push(created);
      return created;
    },
  };

  const first = await bootstrapPlatformOwner({
    name: "Platform Owner",
    email: "owner@example.com",
    password: "StrongOwner#2026",
    PlatformUserModel: FakePlatformUser,
  });
  assert.equal(first.created, true);
  assert.equal(first.user.role, "PLATFORM_OWNER");
  assert.equal(records.length, 1);

  const second = await bootstrapPlatformOwner({
    name: "Another Owner",
    email: "second@example.com",
    password: "AnotherOwner#2026",
    PlatformUserModel: FakePlatformUser,
  });
  assert.equal(second.created, false);
  assert.equal(second.reason, "owner_exists");
  assert.equal(records.length, 1);
});

test("clinic and platform tokens are bidirectionally isolated", async () => {
  const prevAccess = process.env.JWT_SECRET;
  const prevRefresh = process.env.JWT_REFRESH_SECRET;
  const prevPlatform = process.env.JWT_PLATFORM_SECRET;

  process.env.JWT_SECRET = "isolated-test-access-secret-123456";
  process.env.JWT_REFRESH_SECRET = "isolated-test-refresh-secret-654321";
  delete process.env.JWT_PLATFORM_SECRET;

  try {
    const clinicToken = generateToken("507f1f77bcf86cd799439011");
    const platformToken = generatePlatformToken({
      _id: "507f1f77bcf86cd799439012",
      role: "PLATFORM_OWNER",
    });

    // Clinic token MUST be rejected by platformProtect
    const res1 = makeRes();
    let next1 = false;
    await platformProtect(
      { headers: { authorization: `Bearer ${clinicToken}` }, method: "GET", get: () => "" },
      res1,
      () => { next1 = true; }
    );
    assert.equal(next1, false);
    assert.equal(res1.statusCode, 403);

    // Platform token MUST be rejected by clinic protect
    const res2 = makeRes();
    let next2 = false;
    await protect(
      { headers: { authorization: `Bearer ${platformToken}` }, method: "GET", originalUrl: "/api/v1/patients/all", get: () => "" },
      res2,
      () => { next2 = true; }
    );
    assert.equal(next2, false);
    assert.equal(res2.statusCode, 403);
    assert.match(res2.body.message, /Platform credentials cannot access clinic/);

    // Platform cookie mutation without matching CSRF token MUST be rejected (403)
    const res3 = makeRes();
    let next3 = false;
    await platformProtect(
      {
        headers: { cookie: `platformAccessToken=${platformToken}; platformCsrfToken=abc123` },
        method: "PATCH",
        get: () => "wrong-csrf",
      },
      res3,
      () => { next3 = true; }
    );
    assert.equal(next3, false);
    assert.equal(res3.statusCode, 403);

    // requirePlatformRole enforces allowed platform roles
    const res4 = makeRes();
    let next4 = false;
    requirePlatformRole("PLATFORM_OWNER")({ platformUser: { role: "PLATFORM_SUPPORT" } }, res4, () => { next4 = true; });
    assert.equal(next4, false);
    assert.equal(res4.statusCode, 403);

    const res5 = makeRes();
    let next5 = false;
    requirePlatformRole("PLATFORM_OWNER")({ platformUser: { role: "PLATFORM_OWNER" } }, res5, () => { next5 = true; });
    assert.equal(next5, true);
  } finally {
    if (prevAccess === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = prevAccess;
    if (prevRefresh === undefined) delete process.env.JWT_REFRESH_SECRET; else process.env.JWT_REFRESH_SECRET = prevRefresh;
    if (prevPlatform === undefined) delete process.env.JWT_PLATFORM_SECRET; else process.env.JWT_PLATFORM_SECRET = prevPlatform;
  }
});

test("recoverAccount supports reset-link and temp-password modes with session revocation and audit logging", async () => {
  const audits = [];
  const fakeUser = {
    _id: "user-1",
    organization: "org-1",
    email: "owner@clinic.test",
    isActive: true,
    accountStatus: "ACTIVE",
    refreshToken: "old-session-hash",
    mustChangePassword: false,
    savedCount: 0,
    async save() {
      this.savedCount += 1;
    },
  };

  const FakeUserModel = {
    async findOne({ email }) {
      return email === fakeUser.email ? fakeUser : null;
    },
  };
  const FakeAuditModel = {
    async create(entry) {
      audits.push(entry);
      return entry;
    },
  };

  // Mode 1: reset-link
  const res1 = await recoverAccount({
    email: "owner@clinic.test",
    mode: "reset-link",
    operatorReason: "Developer lost local password",
    UserModel: FakeUserModel,
    AuditLogModel: FakeAuditModel,
    frontendUrl: "http://localhost:3000",
  });
  assert.ok(res1.resetUrl.startsWith("http://localhost:3000/reset-password/"));
  const rawToken = res1.resetUrl.split("/").pop();
  const expectedHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  assert.equal(fakeUser.passwordResetToken, expectedHash);
  assert.equal(fakeUser.refreshToken, undefined);
  assert.equal(audits[0].action, "ADMIN_RECOVERY_RESET_TOKEN_ISSUED");

  // Mode 2: temp-password
  fakeUser.refreshToken = "another-session-hash";
  const res2 = await recoverAccount({
    email: "owner@clinic.test",
    mode: "temp-password",
    tempPassword: "TempRecovery#2026",
    operatorReason: "Authorized dev recovery",
    UserModel: FakeUserModel,
    AuditLogModel: FakeAuditModel,
  });
  assert.equal(res2.mustChangePassword, true);
  assert.equal(fakeUser.mustChangePassword, true);
  assert.equal(fakeUser.refreshToken, undefined);
  assert.equal(fakeUser.passwordResetToken, undefined);
  assert.equal(audits[1].action, "ADMIN_RECOVERY_TEMP_PASSWORD_SET");

  // Disabled account rejected
  fakeUser.accountStatus = "DISABLED";
  await assert.rejects(
    () =>
      recoverAccount({
        email: "owner@clinic.test",
        mode: "reset-link",
        operatorReason: "Should fail",
        UserModel: FakeUserModel,
        AuditLogModel: FakeAuditModel,
      }),
    /disabled or locked/
  );
});
