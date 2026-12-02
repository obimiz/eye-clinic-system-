# EyeClinic Management System

EyeClinic is a multi-tenant SaaS clinical operations platform built with Express, MongoDB, Next.js and React.

## Current modules

- Staff authentication with rotating HTTP-only refresh cookies
- Role-derived permissions
- Self-service clinic onboarding, trial subscriptions and tenant-enforced plan limits
- Organization-level isolation with multiple branches per clinic
- Patient registration, search and medical record numbers
- Doctor schedules, appointment rescheduling and live check-in/triage/consultation queues
- Clinical encounters with structured eye measurements and sign-off locking
- Prescriptions, reminders and dashboard statistics
- Audit records for core patient, appointment and encounter changes
- Billing, payments, inventory, prescription dispensing, diagnostics, optical orders and operational reports
- Surgery planning, insurance claims, branches and a separate patient portal
- Platform organization console with trial activation, suspension and subscription usage
- Flutterwave hosted checkout, recurring payment plans, signed webhooks and verified subscription activation

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and configure `MONGODB_URI`, distinct `JWT_SECRET` and `JWT_REFRESH_SECRET` values (minimum 16 characters each; use `#` for comments, never `//`), and SMTP settings (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM`) for password reset emails.
2. Copy `frontend/.env.example` to `frontend/.env.local`.
3. Run `npm install` inside both `backend` and `frontend`.
4. Run `npm run dev` in each directory. The defaults are API port 8000 and frontend port 3000.
5. To bootstrap the initial platform super-admin (`PlatformUser` with role `PLATFORM_OWNER`), run `npm run seed:platform-owner` inside `backend/` (via `PLATFORM_OWNER_*` env vars or interactive masked prompt), then sign in at `http://localhost:3000/platform/login`.

Before deploying an existing database, create an organization and branch, set `DEFAULT_ORGANIZATION_ID` and `DEFAULT_BRANCH_ID`, then run `npm run migrate` in `backend` for a dry run. Review the count, then run with `APPLY_MIGRATIONS=true` to assign legacy records and synchronize indexes. Back up the database first. See `docs/SAAS.md`.

## Verification

- Backend: `npm test`
- Frontend: `npm run lint` and `npm run build`
- Readiness: `GET /ready`; liveness: `GET /health`

## Security notes

Use long, different JWT secrets in production, HTTPS for both applications, a restricted MongoDB account, protected backups, and a production mail provider. The legacy bearer-token response remains temporarily available for API compatibility; browser clients use HTTP-only cookies.

## Delivery status

The three delivery phases are implemented. Production launch still requires clinic-specific acceptance testing, real provider credentials, a verified backup/restore exercise, HTTPS, and review of clinical forms and permissions by the clinic's responsible professionals.
