"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Layers,
  PauseCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import { formatDate, formatMoney, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const DISTRIBUTION_COLORS = {
  active: "bg-emerald-500",
  trialing: "bg-sky-500",
  expired_trial: "bg-amber-500",
  past_due: "bg-orange-500",
  suspended: "bg-rose-500",
  cancelled: "bg-zinc-400",
};

function MetricCard({ title, value, detail, icon: Icon, tone = "teal" }) {
  const tones = {
    teal: "bg-teal-50 text-teal-700",
    emerald: "bg-emerald-50 text-emerald-700",
    sky: "bg-sky-50 text-sky-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <Card className="bg-white transition-shadow hover:shadow-sm">
      <CardContent className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-zinc-950">{value}</p>
          <p className="mt-1 text-xs text-zinc-500">{detail}</p>
        </div>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-28 rounded-xl bg-white ring-1 ring-zinc-200" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="h-32 rounded-xl bg-white ring-1 ring-zinc-200" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-xl bg-white ring-1 ring-zinc-200" />
        <div className="h-64 rounded-xl bg-white ring-1 ring-zinc-200" />
      </div>
    </div>
  );
}

export default function PlatformDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    platformApi
      .get("/platform/dashboard")
      .then((res) => {
        if (!active) return;
        setData(res.data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || "Unable to load platform overview");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const maxTrend = Math.max(...(data?.registrationTrend || []).map((b) => b.count), 1);
  const distTotal = Math.max(
    (data?.statusDistribution || []).reduce((sum, item) => sum + item.count, 0),
    1
  );

  return (
    <PlatformShell
      title="Platform Overview"
      subtitle="Live multi-tenant clinic health, subscription distribution and verified revenue."
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setLoading(true);
            setRefreshTick((t) => t + 1);
          }}
        >
          <RefreshCw className="mr-1.5 size-3.5" />
          Refresh
        </Button>
      }
    >
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <OverviewSkeleton />
      ) : data ? (
        <>
          {/* Primary Clinic KPI Row */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <MetricCard
              title="Total Clinics"
              value={data.clinics.total}
              detail={`${data.clinics.newLast30Days ?? 0} in last 30 days`}
              icon={Building2}
              tone="teal"
            />
            <MetricCard
              title="Active Paid"
              value={data.clinics.active}
              detail="Active subscriptions"
              icon={CheckCircle2}
              tone="emerald"
            />
            <MetricCard
              title="Active Trials"
              value={data.clinics.trialing}
              detail="Within trial window"
              icon={CalendarClock}
              tone="sky"
            />
            <MetricCard
              title="Expired Trials"
              value={data.clinics.expiredTrials ?? 0}
              detail="Require renewal/extension"
              icon={AlertTriangle}
              tone="amber"
            />
            <MetricCard
              title="Suspended"
              value={data.clinics.suspended}
              detail={`${data.clinics.cancelled ?? 0} cancelled`}
              icon={PauseCircle}
              tone="rose"
            />
            <MetricCard
              title="New This Month"
              value={data.clinics.newThisMonth}
              detail="Current calendar month"
              icon={UserPlus}
              tone="violet"
            />
          </section>

          {/* Revenue Distinction Row (Estimated MRR vs Actual Collected Revenue) */}
          <section className="grid gap-4 md:grid-cols-3">
            <Card className="bg-white">
              <CardHeader>
                <CardDescription>Recurring Estimate</CardDescription>
                <CardTitle className="flex items-center justify-between">
                  <span>Estimated MRR</span>
                  <TrendingUp className="size-4 text-teal-600" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-zinc-950">
                  {formatMoney(data.revenue?.estimatedMrrMinor || 0, data.revenue?.currency)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">
                  Normalized monthly value from currently active subscriptions using preserved plan pricing.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader>
                <CardDescription>Verified Settlements (This Month)</CardDescription>
                <CardTitle className="flex items-center justify-between">
                  <span>Actual Subscription Revenue</span>
                  <CreditCard className="size-4 text-emerald-600" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-zinc-950">
                  {formatMoney(data.revenue?.actualRevenueThisMonthMinor || 0, data.revenue?.currency)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">
                  Sum of verified successful billing transactions settled this month.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader>
                <CardDescription>Verified Settlements (All-Time)</CardDescription>
                <CardTitle className="flex items-center justify-between">
                  <span>Total Collected Revenue</span>
                  <CreditCard className="size-4 text-sky-600" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-zinc-950">
                  {formatMoney(data.revenue?.actualRevenueTotalMinor || 0, data.revenue?.currency)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">
                  Cumulative verified Flutterwave subscription payments recorded in MongoDB.
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Charts Row: Registration Trend + Status Distribution */}
          <section className="grid gap-4 lg:grid-cols-2">
            <Card className="bg-white">
              <CardHeader>
                <CardTitle>Clinic Registration Trend</CardTitle>
                <CardDescription>New clinic workspaces created over the last 6 months</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex h-44 items-end gap-3 border-b border-zinc-200 pb-2">
                  {(data.registrationTrend || []).map((bucket) => (
                    <div
                      key={bucket.key}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                      title={`${bucket.label}: ${bucket.count} clinic(s)`}
                    >
                      <span className="text-xs font-medium text-zinc-700">{bucket.count}</span>
                      <div
                        className="animate-bar-grow w-full max-w-12 rounded-t-md bg-teal-600 transition-colors hover:bg-teal-500"
                        style={{ height: `${Math.max((bucket.count / maxTrend) * 100, bucket.count ? 10 : 3)}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-3">
                  {(data.registrationTrend || []).map((bucket) => (
                    <span key={bucket.key} className="min-w-0 flex-1 text-center text-xs text-zinc-500">
                      {bucket.label}
                    </span>
                  ))}
                </div>
                {!(data.registrationTrend || []).some((b) => b.count > 0) && (
                  <p className="mt-3 text-center text-xs text-zinc-500">No registrations recorded in the last 6 months.</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader>
                <CardTitle>Subscription Status Distribution</CardTitle>
                <CardDescription>Current workspace lifecycle breakdown across all clinics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  {(data.statusDistribution || []).map((item) =>
                    item.count > 0 ? (
                      <div
                        key={item.key}
                        className={DISTRIBUTION_COLORS[item.key] || "bg-zinc-400"}
                        style={{ width: `${(item.count / distTotal) * 100}%` }}
                        title={`${item.label}: ${item.count}`}
                      />
                    ) : null
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {(data.statusDistribution || []).map((item) => {
                    const pct = data.clinics.total ? Math.round((item.count / data.clinics.total) * 100) : 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`size-2.5 rounded-full ${DISTRIBUTION_COLORS[item.key] || "bg-zinc-400"}`} />
                          <span className="text-xs font-medium text-zinc-700">{item.label}</span>
                        </div>
                        <span className="text-xs font-semibold text-zinc-900">
                          {item.count} <span className="font-normal text-zinc-500">({pct}%)</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Expirations + Quick Actions */}
          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="bg-white lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Upcoming Subscription & Trial Expirations</CardTitle>
                  <CardDescription>Workspaces expiring within the next 14 days</CardDescription>
                </div>
                <Link href="/platform/subscriptions" className="text-xs font-medium text-teal-700 hover:underline">
                  View all
                </Link>
              </CardHeader>
              <CardContent>
                {data.upcomingExpirations?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs text-zinc-500">
                          <th className="py-2 pr-3">Clinic</th>
                          <th className="py-2 pr-3">Plan</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3">Expires</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.upcomingExpirations.map((org) => (
                          <tr key={org._id} className="border-b last:border-0">
                            <td className="py-2.5 pr-3 font-medium text-zinc-900">{org.name}</td>
                            <td className="py-2.5 pr-3 capitalize text-zinc-600">{org.plan}</td>
                            <td className="py-2.5 pr-3">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(org.status)}`}>
                                {org.status}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-xs text-zinc-600">{formatDate(org.expiresAt)}</td>
                            <td className="py-2.5 text-right">
                              <Link href={`/platform/organizations/${org._id}`} className="text-xs font-medium text-teal-700 hover:underline">
                                Manage
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500">
                    No active trials or subscriptions are expiring in the next 14 days.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader>
                <CardTitle>Quick Administrative Actions</CardTitle>
                <CardDescription>Jump directly to common platform workflows</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { href: "/platform/organizations?trialState=expired_trial", label: "Review expired trials", icon: AlertTriangle },
                  { href: "/platform/organizations", label: "Manage clinics & limits", icon: Building2 },
                  { href: "/platform/plans", label: "Configure subscription plans", icon: Layers },
                  { href: "/platform/users", label: "Manage platform operators", icon: Users },
                  { href: "/platform/audit", label: "Inspect audit & security logs", icon: ShieldCheck },
                  { href: "/platform/settings", label: "Configure default trial length", icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:border-teal-300 hover:bg-teal-50/50 hover:text-teal-900"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="size-4 text-teal-700" />
                        {item.label}
                      </span>
                      <ArrowRight className="size-3.5 text-zinc-400" />
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          </section>

          {/* Recent Registrations & Recent Payments */}
          <section className="grid gap-4 lg:grid-cols-2">
            <Card className="bg-white">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Recent Registrations</CardTitle>
                  <CardDescription>Latest clinic workspaces onboarded</CardDescription>
                </div>
                <Link href="/platform/organizations" className="text-xs font-medium text-teal-700 hover:underline">
                  All clinics
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentRegistrations?.length ? (
                  <div className="divide-y divide-zinc-100">
                    {data.recentRegistrations.map((org) => (
                      <div key={org._id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <Link href={`/platform/organizations/${org._id}`} className="truncate font-medium text-zinc-900 hover:text-teal-700 block">
                            {org.name}
                          </Link>
                          <p className="truncate text-xs text-zinc-500">
                            {org.billingEmail} · Registered {formatDate(org.createdAt)}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(org.status, org.trialExpired)}`}>
                          {org.trialExpired ? "Trial Expired" : org.status}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-8 text-center text-xs text-zinc-500">No clinics registered yet.</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Recent Payments</CardTitle>
                  <CardDescription>Latest verified & attempted subscription transactions</CardDescription>
                </div>
                <Link href="/platform/payments" className="text-xs font-medium text-teal-700 hover:underline">
                  All payments
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentPayments?.length ? (
                  <div className="divide-y divide-zinc-100">
                    {data.recentPayments.map((tx) => (
                      <div key={tx._id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">{tx.organization?.name || tx.txRef}</p>
                          <p className="truncate text-xs text-zinc-500 capitalize">
                            {tx.plan} · {tx.billingCycle} · {formatDate(tx.paidAt || tx.createdAt)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-zinc-900">{formatMoney(tx.amount, tx.currency)}</p>
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${getStatusBadgeStyle(tx.status)}`}>
                            {tx.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500">
                    No subscription billing transactions recorded yet.
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </PlatformShell>
  );
}
