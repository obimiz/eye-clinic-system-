import Link from "next/link";
import { Activity, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — EyeClinic Cloud",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-12 text-zinc-900 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Activity className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-zinc-950">EyeClinic Cloud</p>
              <p className="text-xs text-zinc-500">Privacy Policy</p>
            </div>
          </div>
          <Link href="/signup" className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline">
            <ArrowLeft className="size-3.5" />
            Back to registration
          </Link>
        </div>

        <article className="mt-6 space-y-6 text-sm leading-relaxed text-zinc-700">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Privacy Policy</h1>
            <p className="mt-1 text-xs text-zinc-500">Effective Date: December 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">1. Tenant Isolation & Confidentiality</h2>
            <p>
              Every clinic workspace is logically isolated at the database query layer. Platform administrators manage
              workspace subscriptions and operational health only and do not have access to confidential patient clinical records.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">2. Information We Collect</h2>
            <p>
              When you register a clinic, we collect clinic name, owner contact details, work email, and subscription
              billing metadata required to provision and secure your account. Passwords are stored exclusively as
              one-way salted bcrypt hashes and are never logged or exposed.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">3. Session & Authentication Security</h2>
            <p>
              Authentication uses HTTP-only cookies, rotating refresh tokens, CSRF protection, and role-based access
              controls. Security-relevant authentication and administrative actions are recorded in audit logs with
              sensitive secrets redacted.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">4. Data Retention & Clinic Control</h2>
            <p>
              Clinics control their patient, staff, and billing records and may update or archive records within their
              workspace in accordance with applicable healthcare record-keeping laws.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
