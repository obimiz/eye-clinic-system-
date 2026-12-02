import test from "node:test";
import assert from "node:assert/strict";
import { createClinicWorkspace } from "../src/controllers/saas.controller.js";
import { computeEstimatedMrrMinor } from "../src/controllers/platform.controller.js";
import { evaluateTenantAccess } from "../src/middlewares/auth.middleware.js";
import { DEFAULT_SYSTEM_ROLES } from "../src/utils/defaultRoles.js";

const createIsolatedStores = () => {
  const store = {
    orgs: [],
    branches: [],
    users: [],
    roles: [],
    settings: [],
    subs: [],
  };

  const makeModel = (key) => ({
    async exists(query) {
      return store[key].some((doc) => {
        if (query.$or) {
          return query.$or.some((branch) =>
            Object.entries(branch).every(([k, v]) =>
              v instanceof RegExp ? v.test(String(doc[k] || "")) : doc[k] === v
            )
          );
        }
        return Object.entries(query).every(([k, v]) => doc[k] === v);
      });
    },
    async create(doc) {
      const created = { _id: `${key}-${store[key].length + 1}`, ...doc };
      store[key].push(created);
      return created;
    },
    async findOneAndUpdate(filter, update) {
      let existing = store[key].find((doc) =>
        Object.entries(filter).every(([k, v]) => doc[k] === v)
      );
      if (!existing) {
        existing = { _id: `${key}-${store[key].length + 1}`, ...filter, ...(update.$setOnInsert || {}) };
        store[key].push(existing);
      }
      return existing;
    },
    async deleteMany(filter) {
      store[key] = store[key].filter(
        (doc) => !Object.entries(filter).every(([k, v]) => doc[k] === v)
      );
    },
    async deleteOne(filter) {
      const idx = store[key].findIndex((doc) =>
        Object.entries(filter).every(([k, v]) => doc[k] === v)
      );
      if (idx !== -1) store[key].splice(idx, 1);
    },
  });

  return {
    store,
    deps: {
      OrganizationModel: makeModel("orgs"),
      BranchModel: makeModel("branches"),
      UserModel: makeModel("users"),
      RoleModel: makeModel("roles"),
      ClinicSettingsModel: makeModel("settings"),
      SubscriptionModel: makeModel("subs"),
      initClinicSettings: async (orgId) => {
        store.settings.push({ _id: `settings-${store.settings.length + 1}`, organization: orgId });
      },
      loadPlatformSettings: async () => ({ defaultTrialDays: 14, enforceEmailVerificationInProduction: true }),
    },
  };
};

test("createClinicWorkspace provisions workspace, branch, default RBAC roles, configurable trial and verification token", async () => {
  const { store, deps } = createIsolatedStores();
  const sentEmails = [];

  const result = await createClinicWorkspace(
    {
      organizationName: "Sunrise Vision Clinic",
      firstName: "Amina",
      lastName: "Bello",
      email: "amina@sunrisevision.test",
      password: "StrongPassword#2026",
      phone: "+2348000000000",
    },
    {
      ...deps,
      loadPlatformSettings: async () => ({ defaultTrialDays: 21, enforceEmailVerificationInProduction: true }),
      deliverEmail: async (mail) => {
        sentEmails.push(mail);
      },
    }
  );

  assert.equal(store.orgs.length, 1);
  assert.equal(store.branches.length, 1);
  assert.equal(store.settings.length, 1);
  assert.equal(store.roles.length, Object.keys(DEFAULT_SYSTEM_ROLES).length);
  assert.equal(store.users.length, 1);
  assert.equal(store.subs.length, 1);

  assert.equal(result.trialDays, 21);
  assert.equal(result.verificationEmailSent, true);
  assert.equal(result.owner.emailVerified, false);
  assert.ok(result.owner.emailVerificationToken);
  assert.ok(result.owner.roleRef, "Owner should be linked to seeded ADMIN roleRef");
  assert.equal(result.subscription.priceMinor, 0);
  assert.equal(sentEmails.length, 1);
  assert.match(sentEmails[0].html, /\/verify-email\//);

  // Duplicate email rejected with 409
  await assert.rejects(
    () =>
      createClinicWorkspace(
        {
          organizationName: "Another Eye Clinic",
          firstName: "Amina",
          lastName: "Bello",
          email: "amina@sunrisevision.test",
          password: "StrongPassword#2026",
        },
        deps
      ),
    (err) => err.statusCode === 409
  );

  // Duplicate clinic name (case-insensitive) rejected with 409
  await assert.rejects(
    () =>
      createClinicWorkspace(
        {
          organizationName: "sunrise vision clinic",
          firstName: "Tunde",
          lastName: "Ojo",
          email: "tunde@otherclinic.test",
          password: "StrongPassword#2026",
        },
        deps
      ),
    (err) => err.statusCode === 409
  );
});

test("createClinicWorkspace rolls back all tenant records on mid-onboarding failure and works without SMTP in dev", async () => {
  const { store, deps } = createIsolatedStores();

  // Mid-flight failure during Subscription.create must roll back Organization, Branch, Roles, Settings, User
  await assert.rejects(
    () =>
      createClinicWorkspace(
        {
          organizationName: "Rollback Clinic",
          firstName: "Chidi",
          lastName: "Obi",
          email: "chidi@rollback.test",
          password: "StrongPassword#2026",
        },
        {
          ...deps,
          SubscriptionModel: {
            ...deps.SubscriptionModel,
            async create() {
              throw new Error("Simulated subscription write failure");
            },
          },
        }
      ),
    /Simulated subscription write failure/
  );

  assert.equal(store.orgs.length, 0);
  assert.equal(store.branches.length, 0);
  assert.equal(store.roles.length, 0);
  assert.equal(store.settings.length, 0);
  assert.equal(store.users.length, 0);
  assert.equal(store.subs.length, 0);

  // Dev onboarding without SMTP succeeds gracefully with verificationEmailSent: false
  const devResult = await createClinicWorkspace(
    {
      organizationName: "Local Dev Clinic",
      firstName: "Dev",
      lastName: "Owner",
      email: "dev@localclinic.test",
      password: "StrongPassword#2026",
    },
    {
      ...deps,
      deliverEmail: async () => {
        const err = new Error("SMTP unconfigured");
        err.code = "SMTP_NOT_CONFIGURED";
        throw err;
      },
    }
  );
  assert.equal(devResult.verificationEmailSent, false);
  assert.equal(store.orgs.length, 1);
});

test("production email verification enforcement blocks unverified new owners but preserves legacy and verified accounts", () => {
  const activeOrg = { status: "trial", trialEndsAt: new Date("2027-01-01T00:00:00Z") };

  const blocked = evaluateTenantAccess({
    tenant: activeOrg,
    user: { role: "admin", emailVerified: false },
    method: "GET",
    originalUrl: "/api/v1/patients/all",
    enforceEmailVerification: true,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.code, "EMAIL_VERIFICATION_REQUIRED");

  const allowedResend = evaluateTenantAccess({
    tenant: activeOrg,
    user: { role: "admin", emailVerified: false },
    method: "POST",
    originalUrl: "/api/v1/auth/resend-verification",
    enforceEmailVerification: true,
  });
  assert.equal(allowedResend.allowed, true);

  // Legacy account (emailVerified === undefined) remains allowed
  const legacyAllowed = evaluateTenantAccess({
    tenant: activeOrg,
    user: { role: "admin" },
    method: "GET",
    originalUrl: "/api/v1/patients/all",
    enforceEmailVerification: true,
  });
  assert.equal(legacyAllowed.allowed, true);
});

test("computeEstimatedMrrMinor preserves historical subscription pricing and excludes trials/suspended", () => {
  // Plan price increased to 2500000 (₦25,000), but active subscriber 1 kept historical price 1500000 (₦15,000)
  const plans = [
    { code: "STARTER", priceMinor: 2500000, billingInterval: "MONTHLY" },
    { code: "PROFESSIONAL", priceMinor: 4000000, billingInterval: "MONTHLY" },
  ];

  const subscriptions = [
    { status: "active", plan: "starter", planCode: "STARTER", priceMinor: 1500000, billingInterval: "MONTHLY" },
    { status: "active", plan: "professional", planCode: "PROFESSIONAL", priceMinor: 36000000, billingInterval: "YEARLY" },
    { status: "trialing", plan: "starter", priceMinor: 0, billingInterval: "MONTHLY" },
    { status: "paused", plan: "enterprise", priceMinor: 10000000, billingInterval: "MONTHLY" },
  ];

  // Expected MRR = 1,500,000 + (36,000,000 / 12 = 3,000,000) = 4,500,000 minor units
  assert.equal(computeEstimatedMrrMinor(subscriptions, plans), 4500000);
  // Empty / trial-only returns 0 (never fabricated)
  assert.equal(computeEstimatedMrrMinor([{ status: "trialing", plan: "starter" }], plans), 0);
});
