"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, CalendarClock, CreditCard, ShieldCheck, Users } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import ConfirmActionDialog from "@/components/platform/ConfirmActionDialog";
import { formatDate, formatDateTime, formatMoney, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function PlatformClinicDetailPage() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get(`/platform/clinics/${id}`);
      setDetail(res.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load clinic details");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const applyUpdate = async (payload, successLabel) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await platformApi.patch(`/platform/clinics/${id}`, payload);
      setMessage(successLabel);
      setPendingAction(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update clinic");
    } finally {
      setBusy(false);
    }
  };

  const clinic = detail?.clinic;
  const sub = detail?.subscription;

  return (
    <PlatformShell
      title={clinic?.name || "Clinic Details"}
      subtitle={clinic ? `${clinic.slug} · ${clinic.billingEmail}` : "Workspace metadata, subscription history and audit trail"}
      actions={
        <Link
          href="/platform/organizations"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
        >
          <ArrowLeft className="size-3.5" />
          Back to Clinics
        </Link>
      }
    >
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">{message}</p>}

      {loading && !clinic ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-xl bg-white ring-1 ring-zinc-200" />
          <div className="h-56 rounded-xl bg-white ring-1 ring-zinc-200" />
        </div>
      ) : clinic ? (
        <>
          {/* Summary + Controls */}
          <Card className="bg-white">
            <CardContent className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(clinic.status, clinic.trialExpired)}`}>
                    {clinic.trialExpired ? "Trial Expired" : clinic.status.replaceAll("_", " ")}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium capitalize text-zinc-700">
                    Plan: {clinic.plan}
                  </span>
                  <span className="text-xs text-zinc-500">Created {formatDate(clinic.createdAt)}</span>
                </div>
                <p className="text-sm text-zinc-600">
                  Billing Email: <span className="font-medium text-zinc-900">{clinic.billingEmail}</span>
                  {clinic.phone ? ` · Phone: ${clinic.phone}` : ""}
                  {` · Timezone: ${clinic.timezone || "Africa/Lagos"}`}
                </p>
                <p className="text-xs text-zinc-500">
                  Limits: {clinic.limits?.branches ?? 1} branches · {clinic.limits?.staff ?? 10} staff · {clinic.limits?.monthlyPatients ?? 500} patients/month
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => applyUpdate({ extendTrialDays: 14 }, "Trial extended by 14 days.")}>
                  +14d Trial
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => applyUpdate({ extendTrialDays: 30 }, "Trial extended by 30 days.")}>
                  +30d Trial
                </Button>
                {clinic.status !== "active" && (
                  <Button
                    size="sm"
                    disabled={busy}
                    className="bg-teal-700 hover:bg-teal-600 text-white"
                    onClick={() =>
                      setPendingAction({
                        title: `${clinic.status === "suspended" ? "Reactivate" : "Activate"} ${clinic.name}?`,
                        description: "Activate this clinic with a 30-day active subscription period.",
                        confirmLabel: clinic.status === "suspended" ? "Reactivate" : "Activate",
                        destructive: false,
                        payload: { status: "active", activateDays: 30 },
                        successLabel: "Clinic activated for 30 days.",
                      })
                    }
                  >
                    {clinic.status === "suspended" ? "Reactivate" : "Activate (30d)"}
                  </Button>
                )}
                {clinic.status !== "suspended" && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() =>
                      setPendingAction({
                        title: `Suspend ${clinic.name}?`,
                        description: "Operational access will be blocked immediately while preserving clinic records.",
                        confirmLabel: "Suspend clinic",
                        destructive: true,
                        payload: { status: "suspended" },
                        successLabel: "Clinic suspended.",
                      })
                    }
                  >
                    Suspend
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Subscription & Usage Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CalendarClock className="size-4 text-teal-600" />
                  Subscription Snapshot
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <p>Status: <strong className="capitalize">{sub?.status || clinic.status}</strong></p>
                <p>Plan: <strong className="capitalize">{sub?.planName || sub?.plan || clinic.plan}</strong></p>
                <p>
                  Preserved Price:{" "}
                  <strong>
                    {typeof sub?.priceMinor === "number"
                      ? `${formatMoney(sub.priceMinor, sub.currency)} / ${(sub.billingInterval || "MONTHLY").toLowerCase()}`
                      : "Trial / Unset"}
                  </strong>
                </p>
                <p className="text-xs text-zinc-500">
                  Trial Ends: {formatDate(clinic.trialEndsAt)} · Sub Ends: {formatDate(clinic.subscriptionEndsAt)}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Building2 className="size-4 text-teal-600" />
                  Branches ({detail.branches?.length || 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                {detail.branches?.length ? (
                  detail.branches.map((branch) => (
                    <div key={branch._id} className="flex items-center justify-between border-b border-zinc-100 py-1 last:border-0">
                      <span className="font-medium text-zinc-800">
                        {branch.name} {branch.isMain ? "(Main)" : ""}
                      </span>
                      <span className="text-zinc-500">{branch.code}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-zinc-500">No branches configured.</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Users className="size-4 text-teal-600" />
                  Clinic Administrators ({clinic.staffCount} active staff total)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                {detail.admins?.length ? (
                  detail.admins.map((admin) => (
                    <div key={admin._id} className="border-b border-zinc-100 py-1 last:border-0">
                      <p className="font-medium text-zinc-900">{admin.firstName} {admin.lastName}</p>
                      <p className="text-zinc-500">{admin.email} · Last login {formatDate(admin.lastLogin)}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-zinc-500">No clinic admins found.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Billing Transactions */}
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="size-4 text-teal-600" />
                Subscription Billing History
              </CardTitle>
              <CardDescription>Verified and attempted subscription transactions (no patient billing records)</CardDescription>
            </CardHeader>
            <CardContent>
              {detail.transactions?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs text-zinc-500">
                        <th className="py-2 pr-3">Reference</th>
                        <th className="py-2 pr-3">Plan</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {detail.transactions.map((tx) => (
                        <tr key={tx._id}>
                          <td className="py-2.5 pr-3 font-mono text-xs">{tx.txRef}</td>
                          <td className="py-2.5 pr-3 capitalize">{tx.plan} ({tx.billingCycle})</td>
                          <td className="py-2.5 pr-3 font-medium">{formatMoney(tx.amount, tx.currency)}</td>
                          <td className="py-2.5 pr-3">
                            <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(tx.status)}`}>
                              {tx.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-xs text-zinc-500">{formatDateTime(tx.paidAt || tx.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-zinc-500">No subscription transactions for this clinic yet.</p>
              )}
            </CardContent>
          </Card>

          {/* Platform Audit History */}
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-teal-600" />
                Platform Administrative Audit Trail
              </CardTitle>
            </CardHeader>
            <CardContent>
              {detail.auditHistory?.length ? (
                <div className="divide-y divide-zinc-100 text-xs">
                  {detail.auditHistory.map((log) => (
                    <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <span className="font-semibold text-zinc-900">{log.action}</span>
                        <span className="ml-2 text-zinc-500">{log.description}</span>
                        {log.changedFields?.length ? (
                          <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600">
                            Fields: {log.changedFields.join(", ")}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-zinc-500">{formatDateTime(log.createdAt)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-zinc-500">No platform actions recorded for this clinic yet.</p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      <ConfirmActionDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={pendingAction?.title || ""}
        description={pendingAction?.description || ""}
        confirmLabel={pendingAction?.confirmLabel || "Confirm"}
        destructive={Boolean(pendingAction?.destructive)}
        loading={busy}
        onConfirm={() => {
          if (pendingAction) void applyUpdate(pendingAction.payload, pendingAction.successLabel);
        }}
      />
    </PlatformShell>
  );
}
