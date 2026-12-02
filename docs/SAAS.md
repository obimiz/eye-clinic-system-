# SaaS architecture

EyeClinic uses a shared-database, tenant-key architecture. Every clinic is an `Organization`; its branches, users, patients, clinical records and commercial records carry that organization ID. Normal clinic administrators are tenant administrators—not platform administrators—and all operational query filters include their organization automatically.

## Tenant lifecycle

`POST /api/v1/saas/onboard` creates an organization, main branch, owner account and 14-day starter trial. The owner can inspect plan usage at `GET /api/v1/saas/tenant`. Starter defaults are one branch, ten active staff and 500 patient registrations per month. Limits are enforced server-side.

Organization states are `trial`, `active`, `past_due`, `suspended` and `cancelled`. Suspended and cancelled tenants cannot access protected APIs; expired trials receive HTTP 402. Flutterwave hosted checkout and recurring Payment Plans activate subscriptions only after a signed webhook or return-page confirmation is independently verified with Flutterwave.

## Flutterwave setup

1. Create monthly/yearly Payment Plans in Flutterwave for every plan you offer.
2. Configure `FLW_SECRET_KEY`, `FLW_SECRET_HASH`, each `FLW_*_KOBO` price and matching `FLW_*_PLAN_ID` from `backend/.env.example`.
3. Set the Flutterwave dashboard webhook URL to `https://YOUR_API/api/v1/saas/flutterwave/webhook`, select JSON payloads and use the exact same secret hash.
4. Set `FLW_REDIRECT_URL` to the public `/organization` page URL.
5. Exercise test-mode checkout, webhook retries, duplicate delivery, failed renewal and cancellation before switching to live keys.

Prices are stored internally as integer minor units (kobo) and converted to major units only when creating checkout. The server generates the transaction reference and checksum; browser-supplied prices are never trusted. Every successful event is re-queried through Flutterwave transaction verification and checked for reference, exact amount, currency and success status before service is activated. Billing transactions have unique Flutterwave transaction IDs for idempotency.

Official references: [Flutterwave Standard](https://developer.flutterwave.com/v3.0/docs/flutterwave-standard-1), [Payment Plans](https://developer.flutterwave.com/v3.0.0/docs/payment-plans-1), and [webhook security](https://developer.flutterwave.com/docs/webhooks).

## Platform access

Platform administration is isolated on the dedicated `PlatformUser` collection (`PLATFORM_OWNER`, `PLATFORM_ADMIN`, `PLATFORM_SUPPORT`), authenticated via `/api/v1/platform/auth/login` with dedicated HTTP-only cookies (`platformAccessToken` / `platformCsrfToken`) and frontend routes `/platform/login`, `/platform`, and `/platform/organizations`.

Bootstrap the initial platform owner idempotently with:

```bash
cd backend
npm run seed:platform-owner
```

Provide `PLATFORM_OWNER_NAME`, `PLATFORM_OWNER_EMAIL`, and `PLATFORM_OWNER_PASSWORD` (12+ characters with upper/lower/digit/symbol) via environment variables or interactive masked prompt. Platform accounts cannot access clinical records, and clinic accounts cannot access platform routes. The legacy `User.platform_admin` seed (`npm run seed:admin`) is deprecated.

## Legacy database migration

Before enabling the SaaS build for an existing single-clinic database:

1. Back up and test restoration of MongoDB.
2. Create an Organization record and ensure the existing Branch belongs to it.
3. Set `DEFAULT_ORGANIZATION_ID` and `DEFAULT_BRANCH_ID`.
4. Run `npm run migrate` as a dry run.
5. Run again with `APPLY_MIGRATIONS=true` and verify counts and indexes.

Never deploy tenant filtering before backfilling legacy records: records without an organization are intentionally invisible to tenant users.

## Production work still requiring provider choices

- Add queued reconciliation and dunning jobs for prolonged Flutterwave outages and failed renewals.
- Configure tenant-aware object storage paths for diagnostic documents and logos.
- Add transactional email domain verification and tenant-branded templates.
- Define retention, export, deletion and data-processing terms for each market.
- Perform automated tenant-isolation integration and penetration testing against a disposable database.
