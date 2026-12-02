"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarCheck2,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  ReceiptText,
  RefreshCw,
  Stethoscope,
  Users,
} from "lucide-react";
import API from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/context/PermissionContext";
import AppShell from "@/components/shared/AppShell";
import StatCard from "@/components/dashboard/StatCard";
import AppointmentsTable from "@/components/dashboard/AppointmentsTable";
import RecentPatients from "@/components/dashboard/RecentPatients";
import AlertsPanel from "@/components/dashboard/AlertsPanel";
import QuickActions from "@/components/dashboard/QuickActions";
import DashboardCharts from "@/components/dashboard/DashboardCharts";
import DashboardSkeleton from "@/components/dashboard/DashboardSkeleton";
import { Button } from "@/components/ui/button";

const money = (value) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format((value || 0) / 100);

const todayLabel = () =>
  new Intl.DateTimeFormat("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

function DashboardContent() {
  const { user } = useAuth();
  const { canAny } = usePermissions();
  const searchParams = useSearchParams();
  const isWelcome = searchParams.get("welcome") === "1";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/dashboard/overview");
      setData(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load the clinic dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    API.get("/dashboard/overview")
      .then((response) => {
        if (active) setData(response.data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Unable to load the clinic dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = data?.summary;
  const canViewBilling = user?.role === "admin" || canAny(["billing.read", "billing.invoices.view"]);

  return (
    <AppShell>
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {isWelcome && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3.5 text-sm text-teal-900">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="size-5 shrink-0 text-teal-600" />
                <div>
                  <p className="font-semibold">Welcome to {data?.clinic?.name || user?.tenant?.name || "your clinic workspace"}!</p>
                  <p className="text-xs text-teal-800">
                    Your main branch, default staff roles, and free trial are active. Register your first patient or invite staff to begin.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button asChild size="sm">
                  <Link href="/patients/new">Register patient</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href="/staff/new">Add staff</Link>
                </Button>
              </div>
            </div>
          )}

          <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
                {greeting()}, {user?.firstName || "Doctor"}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                Operational overview for <span className="font-medium text-zinc-700">{data?.clinic?.name || user?.tenant?.name || "your clinic"}</span>
                {user?.currentBranch?.name ? ` · ${user.currentBranch.name}` : ""}.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <time className="text-xs font-medium text-zinc-500 sm:text-sm">{todayLabel()}</time>
              <Button type="button" variant="outline" size="sm" onClick={load}>
                <RefreshCw className="size-3.5" />
                Refresh
              </Button>
            </div>
          </section>

          {error ? (
            <section className="rounded-xl border border-rose-200 bg-rose-50 p-5">
              <p className="font-semibold text-rose-900">Dashboard unavailable</p>
              <p className="mt-1 text-sm text-rose-700">{error}</p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" size="sm" onClick={load}>Retry</Button>
                <Button asChild size="sm">
                  <Link href="/organization">View subscription</Link>
                </Button>
              </div>
            </section>
          ) : (
            <>
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard
                  title="Total Patients"
                  value={summary?.patients.total ?? 0}
                  detail={`${summary?.patients.newThisMonth ?? 0} new this month`}
                  icon={Users}
                  tone="teal"
                />
                <StatCard
                  title="Today's Appointments"
                  value={summary?.appointments.today ?? 0}
                  detail={`${summary?.appointments.pending ?? 0} pending · ${summary?.appointments.waiting ?? 0} waiting`}
                  icon={CalendarCheck2}
                  tone="blue"
                />
                <StatCard
                  title="Active Staff"
                  value={summary?.staff.active ?? 0}
                  detail={`${summary?.staff.doctors ?? 0} doctor${summary?.staff.doctors === 1 ? "" : "s"}`}
                  icon={Stethoscope}
                  tone="violet"
                />
                {canViewBilling ? (
                  <>
                    <StatCard
                      title="Today's Revenue"
                      value={money(summary?.revenue.today)}
                      detail="Payments collected today"
                      icon={CircleDollarSign}
                      tone="emerald"
                    />
                    <StatCard
                      title="Outstanding Balance"
                      value={money(summary?.revenue.outstandingBalance)}
                      detail={`${summary?.revenue.unpaidInvoices ?? 0} unpaid invoice${summary?.revenue.unpaidInvoices === 1 ? "" : "s"}`}
                      icon={ReceiptText}
                      tone="rose"
                    />
                  </>
                ) : null}
                <StatCard
                  title="Today's Walk-ins"
                  value={summary?.appointments.walkIns ?? 0}
                  detail="Same-day queue entries"
                  icon={Clock3}
                  tone="amber"
                />
              </section>

              <QuickActions />

              <section className="grid gap-4 xl:grid-cols-[2fr_1fr]">
                <AppointmentsTable appointments={data?.todaysAppointments} />
                <RecentPatients patients={data?.recentPatients} />
              </section>

              <section className="grid gap-4 xl:grid-cols-[1fr_2fr]">
                <AlertsPanel alerts={data?.alerts} />
                <div className="xl:col-span-1">
                  <DashboardCharts analytics={data?.analytics} />
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <DashboardContent />
    </Suspense>
  );
}
