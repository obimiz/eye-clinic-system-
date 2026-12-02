import test from "node:test";
import assert from "node:assert/strict";
import { evaluateTenantAccess } from "../src/middlewares/auth.middleware.js";

const now = new Date("2026-12-02T12:00:00.000Z");
const pastDate = new Date("2026-09-11T12:00:00.000Z");
const futureDate = new Date("2027-01-15T12:00:00.000Z");

test("active trial and active subscription permit full access", () => {
  const activeTrial = { status: "trial", trialEndsAt: futureDate };
  const activeSub = { status: "active", subscriptionEndsAt: futureDate };

  assert.equal(
    evaluateTenantAccess({ tenant: activeTrial, user: { role: "doctor" }, method: "POST", originalUrl: "/api/v1/encounters", now }).allowed,
    true
  );
  assert.equal(
    evaluateTenantAccess({ tenant: activeSub, user: { role: "admin" }, method: "POST", originalUrl: "/api/v1/billing", now }).allowed,
    true
  );
});

test("expired trial allows account/subscription management and read-only essential medical records, but blocks writes and other modules", () => {
  const expiredTrial = { status: "trial", trialEndsAt: pastDate };
  const doctor = { role: "doctor" };
  const admin = { role: "admin" };

  // Allowed account & subscription routes
  for (const [method, url] of [
    ["GET", "/api/v1/users/profile"],
    ["POST", "/api/v1/users/logout"],
    ["POST", "/api/v1/auth/change-password"],
    ["GET", "/api/v1/roles/me/permissions"],
    ["GET", "/api/v1/saas/tenant"],
    ["GET", "/api/v1/saas/subscription"],
    ["GET", "/api/v1/saas/billing/plans"],
    ["POST", "/api/v1/saas/billing/checkout"],
  ]) {
    const res = evaluateTenantAccess({ tenant: expiredTrial, user: admin, method, originalUrl: url, now });
    assert.equal(res.allowed, true, `Expected ${method} ${url} to be allowed`);
  }

  // Allowed controlled read-only GET access to essential medical records
  for (const url of [
    "/api/v1/patients/all?page=1",
    "/api/v1/patients/123/profile",
    "/api/v1/encounters/patient/123",
    "/api/v1/consultations/123",
    "/api/v1/eye-examinations/patient/123",
    "/api/v1/prescriptions/patient/123",
  ]) {
    const res = evaluateTenantAccess({ tenant: expiredTrial, user: doctor, method: "GET", originalUrl: url, now });
    assert.equal(res.allowed, true, `Expected GET ${url} to be allowed read-only`);
    assert.equal(res.mode, "expired_medical_readonly");
  }

  // Blocked writes on medical records and non-essential operational routes -> HTTP 402
  for (const [method, url] of [
    ["POST", "/api/v1/patients/register"],
    ["PATCH", "/api/v1/patients/123"],
    ["POST", "/api/v1/encounters"],
    ["POST", "/api/v1/prescriptions/create"],
    ["GET", "/api/v1/billing"],
    ["POST", "/api/v1/appointments/book"],
    ["GET", "/api/v1/inventory"],
    ["POST", "/api/v1/users/add-staff"],
  ]) {
    const res = evaluateTenantAccess({ tenant: expiredTrial, user: admin, method, originalUrl: url, now });
    assert.equal(res.allowed, false, `Expected ${method} ${url} to be blocked`);
    assert.equal(res.status, 402);
    assert.equal(res.code, "SUBSCRIPTION_EXPIRED");
  }
});

test("suspended clinic blocks clinical/operational access and non-admin staff, while preserving admin subscription/support view", () => {
  const suspended = { status: "suspended" };
  const admin = { role: "admin" };
  const doctor = { role: "doctor" };

  // Admin can view profile, logout, change password, permissions, tenant & billing history
  for (const [method, url] of [
    ["GET", "/api/v1/users/profile"],
    ["POST", "/api/v1/users/logout"],
    ["POST", "/api/v1/auth/change-password"],
    ["GET", "/api/v1/roles/me/permissions"],
    ["GET", "/api/v1/saas/tenant"],
    ["GET", "/api/v1/saas/subscription"],
    ["GET", "/api/v1/saas/billing/transactions"],
  ]) {
    const res = evaluateTenantAccess({ tenant: suspended, user: admin, method, originalUrl: url, now });
    assert.equal(res.allowed, true, `Expected suspended admin ${method} ${url} to be allowed`);
    assert.equal(res.mode, "suspended_support");
  }

  // Suspended clinic blocks clinical reads/writes and non-admin staff with 403
  for (const [user, method, url] of [
    [admin, "GET", "/api/v1/patients/all"],
    [admin, "POST", "/api/v1/encounters"],
    [admin, "POST", "/api/v1/saas/billing/checkout"],
    [doctor, "GET", "/api/v1/users/profile"],
    [doctor, "GET", "/api/v1/patients/all"],
  ]) {
    const res = evaluateTenantAccess({ tenant: suspended, user, method, originalUrl: url, now });
    assert.equal(res.allowed, false);
    assert.equal(res.status, 403);
    assert.equal(res.code, "WORKSPACE_SUSPENDED");
  }
});

test("cancelled clinic blocks all protected endpoints with 403", () => {
  const cancelled = { status: "cancelled" };
  const res = evaluateTenantAccess({ tenant: cancelled, user: { role: "admin" }, method: "GET", originalUrl: "/api/v1/saas/tenant", now });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 403);
  assert.equal(res.code, "WORKSPACE_CANCELLED");
});
