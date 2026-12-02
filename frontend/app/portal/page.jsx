"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CalendarDays, LogOut, Pill, ReceiptText } from "lucide-react";
import portalApi from "@/lib/portalApi";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const money = (v) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format((v || 0) / 100);

export default function PatientPortalPage() {
  const router = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    portalApi
      .get("/portal/summary")
      .then((r) => {
        if (active) setData(r.data);
      })
      .catch(() => {
        if (active) router.push("/portal/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  const logout = async () => {
    try {
      await portalApi.post("/portal/logout");
    } catch {
      /* session clears on redirect */
    }
    router.push("/portal/login");
  };

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50">
        <div className="size-6 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
        <span className="ml-3 text-sm text-zinc-600">Loading your patient portal…</span>
      </main>
    );
  }

  const totalDue = (data.invoices || []).reduce((sum, inv) => sum + (inv.balance || 0), 0);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Activity className="size-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-zinc-950">EyeClinic Patient Portal</p>
              <p className="text-[11px] font-mono text-zinc-500">{data.patient?.medicalRecordNumber || "Patient Record"}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="size-3.5" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="animate-page-enter mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Welcome, {data.patient?.firstName} {data.patient?.lastName || ""}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Review your upcoming appointments, eye care prescriptions, and clinic billing summary.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <Card className="bg-white">
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Appointments</p>
                <p className="mt-1 text-2xl font-bold">{data.appointments?.length || 0}</p>
              </div>
              <span className="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <CalendarDays className="size-5" />
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Prescriptions</p>
                <p className="mt-1 text-2xl font-bold">{data.prescriptions?.length || 0}</p>
              </div>
              <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Pill className="size-5" />
              </span>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Balance Due</p>
                <p className="mt-1 text-2xl font-bold">{money(totalDue)}</p>
              </div>
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <ReceiptText className="size-5" />
              </span>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-base">Appointments</CardTitle>
              <CardDescription>Scheduled and recent visits</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.appointments?.length ? (
                data.appointments.map((a) => (
                  <div key={a._id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-zinc-900">
                        {new Date(a.date).toLocaleDateString("en-NG", { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                      <p className="text-zinc-500">{a.time}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))
              ) : (
                <EmptyState icon={CalendarDays} title="No appointments" description="Upcoming visits will appear here." />
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-base">Prescriptions</CardTitle>
              <CardDescription>Issued optical and medication orders</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.prescriptions?.length ? (
                data.prescriptions.map((p) => (
                  <div key={p._id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2.5 text-xs">
                    <span className="font-semibold capitalize text-zinc-900">
                      {String(p.prescriptionType || p.type || "Prescription").replaceAll("_", " ")}
                    </span>
                    <StatusBadge status={p.status} />
                  </div>
                ))
              ) : (
                <EmptyState icon={Pill} title="No prescriptions" description="Issued prescriptions will appear here." />
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-base">Invoices</CardTitle>
              <CardDescription>Clinic billing summary</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.invoices?.length ? (
                data.invoices.map((i) => (
                  <div key={i._id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2.5 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-zinc-900">{i.invoiceNumber}</p>
                      <p className="text-zinc-500">{money(i.balance)} due</p>
                    </div>
                    <StatusBadge status={i.balance > 0 ? "unpaid" : "paid"} label={i.balance > 0 ? "Due" : "Paid"} />
                  </div>
                ))
              ) : (
                <EmptyState icon={ReceiptText} title="No invoices" description="Your clinic invoices will appear here." />
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
