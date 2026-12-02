# API overview

All staff routes use `/api/v1` and require the HTTP-only staff session unless marked public. JSON errors contain a `message` field. List routes accept `page` and `limit` (maximum 100).

## SaaS organization

- `POST /saas/onboard` (public): creates a clinic workspace, main branch, owner and trial subscription
- `GET /saas/tenant`, `GET /saas/subscription` (clinic admin): organization, subscription, limits and usage
- Platform administration uses dedicated `PlatformUser` authentication under `/api/v1/platform`:
  - `POST /platform/auth/login` (public), `POST /platform/auth/logout`, `GET /platform/auth/me`
  - `GET /platform/dashboard`, `GET /platform/clinics`, `PATCH /platform/clinics/:id` (extend trial, activate, suspend, reactivate, plan/limits)
  - `GET /platform/plans`, `POST /platform/plans`, `PATCH /platform/plans/:id`
- `GET /saas/platform/organizations`, `PUT /saas/platform/organizations/:id` are deprecated compatibility aliases gated by `PlatformUser` auth
- `GET /saas/billing/plans`, `POST /saas/billing/checkout`, `POST /saas/billing/confirm`
- `GET /saas/billing/transactions`; Flutterwave sends signed events to `POST /saas/flutterwave/webhook`

## Authentication and staff

- `POST /users/login` (public), `POST /users/logout`, `GET /users/profile`
- `POST /auth/forgot-password`, `POST /auth/reset-password/:token` (public)
- `POST /auth/change-password`, `POST /auth/refresh-token`
- `GET /users/doctors`; admin staff CRUD under `/users`

## Clinical operations

- Patients: `/patients/register`, `/patients/all`, `/patients/:id`
- Appointments: `/appointments/book`, `/appointments/all`, `/appointments/:id/status`, `/appointments/:id/cancel`, `/appointments/:id/reschedule`
- Encounters: `POST /encounters`, `GET /encounters/patient/:patientId`, `PUT /encounters/:id`
- Prescriptions: `/prescriptions/create`, `/prescriptions/patient/:id`, `/prescriptions/:id`
- Diagnostics: `GET|POST /diagnostics`, `PUT /diagnostics/:id/complete`
- Schedules: `/schedule`; reminders: `/reminders`

## Commercial operations

- Invoices: `GET|POST /billing`; payments: `POST /billing/:id/payments`
- Inventory: `GET|POST /inventory`; movements: `POST /inventory/:id/movements`
- Prescription dispensing: `GET|POST /dispensing`
- Optical orders: `GET|POST /optical-orders`, `PUT /optical-orders/:id/status`
- Insurance claims: `GET|POST /insurance-claims`, `PUT /insurance-claims/:id`

All money values are integer minor units (kobo).

## Advanced operations

- Surgery: `GET|POST /surgeries`, `PUT /surgeries/:id`
- Branches: `GET|POST /branches`
- Reports: `/reports/operations`, `/reports/audit`
- Patient portal: `/portal/login`, `/portal/logout`, `/portal/summary`; account provisioning is admin-only at `/portal/accounts`
