import Link from "next/link";
import { Activity, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Terms of Service — EyeClinic Cloud",
};

export default function TermsPage() {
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
              <p className="text-xs text-zinc-500">Terms of Service</p>
            </div>
          </div>
          <Link href="/signup" className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline">
            <ArrowLeft className="size-3.5" />
            Back to registration
          </Link>
        </div>

        <article className="mt-6 space-y-6 text-sm leading-relaxed text-zinc-700">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Terms of Service</h1>
            <p className="mt-1 text-xs text-zinc-500">Effective Date: December 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">1. Service Scope & Clinic Workspaces</h2>
            <p>
              EyeClinic Cloud provides a multi-tenant clinical operations platform for licensed eye care practices.
              Each registered clinic receives an isolated workspace for patient records, appointments, examinations,
              prescriptions, optical orders, inventory, and billing.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">2. Account Responsibility & Role Access</h2>
            <p>
              The clinic owner is responsible for managing staff accounts, branch assignments, and role-based permissions
              within their workspace. Credentials must be kept confidential and never shared across individuals.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">3. Free Trials & Subscriptions</h2>
            <p>
              New clinics start with a complimentary trial period configured by the platform. At the end of the trial,
              an active subscription is required to continue creating or modifying operational records. Read-only access
              to existing essential medical records and subscription management remains available during renewal grace periods.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">4. Clinical Responsibility & Data Ownership</h2>
            <p>
              Clinics retain ownership of all patient and clinical data entered into their workspace. Clinical decisions,
              diagnoses, and prescriptions remain solely the responsibility of licensed healthcare professionals.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">5. Security & Acceptable Use</h2>
            <p>
              Users agree not to attempt unauthorized access to other tenant workspaces, bypass security controls, or
              disrupt platform availability. Security events are audited in accordance with healthcare best practices.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
