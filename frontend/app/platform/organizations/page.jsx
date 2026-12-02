"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Search } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import ConfirmActionDialog from "@/components/platform/ConfirmActionDialog";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDate, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const PLAN_OPTIONS = ["starter", "professional", "enterprise"];

function PlatformClinicsContent() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const initialTrialState = searchParams.get("trialState") || "";

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [trialStateFilter, setTrialStateFilter] = useState(initialTrialState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [pendingAction, setPendingAction] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get("/platform/clinics", {
        params: {
          page,
          limit: 20,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(planFilter ? { plan: planFilter } : {}),
          ...(trialStateFilter ? { trialState: trialStateFilter } : {}),
        },
      });
      setRows(res.data.clinics || []);
      setTotal(res.data.total || 0);
      setPages(Math.max(res.data.pages || 1, 1));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load clinics");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, planFilter, trialStateFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const executeUpdate = async (id, payload, successLabel) => {
    setBusyId(id);
    setError("");
    setMessage("");
    try {
      await platformApi.patch(`/platform/clinics/${id}`, payload);
      setMessage(successLabel);
      toast.success("Clinic updated", successLabel);
      setPendingAction(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update clinic");
    } finally {
      setBusyId("");
    }
  };

  return (
    <PlatformShell
      title="Clinics"
      subtitle={`${total} registered clinic workspace${total === 1 ? "" : "s"} across the platform`}
    >
      {/* Filters */}
      <Card className="bg-white">
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search clinic name, slug, billing email, phone..."
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setTrialStateFilter("");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm"
          >
            <option value="">All statuses</option>
            <option value="trial">Trial</option>
            <option value="active">Active</option>
            <option value="past_due">Past due</option>
            <option value="suspended">Suspended</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            aria-label="Filter by plan"
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm"
          >
            <option value="">All plans</option>
            {PLAN_OPTIONS.map((p) => (
              <option key={p} value={p} className="capitalize">
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by trial state"
            value={trialStateFilter}
            onChange={(e) => {
              setTrialStateFilter(e.target.value);
              if (e.target.value) setStatusFilter("");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm"
          >
            <option value="">All trial states</option>
            <option value="active_trial">Active trials</option>
            <option value="expired_trial">Expired trials</option>
          </select>
        </CardContent>
      </Card>

      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">{message}</p>}

      <Card className="bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Period End</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading && !rows.length ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="px-4 py-4">
                        <div className="h-5 rounded bg-zinc-100" />
                      </td>
                    </tr>
                  ))
                ) : rows.length ? (
                  rows.map((row) => (
                    <tr key={row._id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/platform/organizations/${row._id}`}
                          className="font-medium text-zinc-950 hover:text-teal-700 inline-flex items-center gap-1"
                        >
                          {row.name}
                          <ExternalLink className="size-3 text-zinc-400" />
                        </Link>
                        <div className="text-xs text-zinc-500">
                          {row.slug} · {row.billingEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Plan for ${row.name}`}
                          disabled={busyId === row._id}
                          value={row.plan}
                          onChange={(e) => {
                            const nextPlan = e.target.value;
                            setPendingAction({
                              id: row._id,
                              title: `Change plan for ${row.name}?`,
                              description: `Switch ${row.name} from ${row.plan} to ${nextPlan}. Workspace plan limits will update accordingly.`,
                              confirmLabel: "Update plan",
                              destructive: false,
                              payload: { plan: nextPlan },
                              successLabel: `Updated plan to ${nextPlan} for ${row.name}`,
                            });
                          }}
                          className="h-8 rounded border border-zinc-200 bg-white px-2 text-xs capitalize"
                        >
                          {PLAN_OPTIONS.map((plan) => (
                            <option key={plan} value={plan}>{plan}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(row.status, row.trialExpired)}`}>
                          {row.trialExpired ? "Trial Expired" : row.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-600">
                        {row.status === "trial"
                          ? `Trial: ${formatDate(row.trialEndsAt)}`
                          : `Sub: ${formatDate(row.subscriptionEndsAt)}`}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-600">
                        {row.branchCount ?? 0} branch{(row.branchCount ?? 0) === 1 ? "" : "es"} · {row.staffCount ?? 0} staff
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busyId === row._id}
                            onClick={() =>
                              executeUpdate(
                                row._id,
                                { extendTrialDays: 14 },
                                `Extended trial by 14 days for ${row.name}`
                              )
                            }
                          >
                            +14d Trial
                          </Button>
                          {row.status !== "active" && (
                            <Button
                              size="xs"
                              disabled={busyId === row._id}
                              className="bg-teal-700 hover:bg-teal-600 text-white"
                              onClick={() =>
                                setPendingAction({
                                  id: row._id,
                                  title: `${row.status === "suspended" ? "Reactivate" : "Activate"} ${row.name}?`,
                                  description: `Set ${row.name} to active status with a 30-day active subscription period.`,
                                  confirmLabel: row.status === "suspended" ? "Reactivate" : "Activate",
                                  destructive: false,
                                  payload: { status: "active", activateDays: 30 },
                                  successLabel: `${row.status === "suspended" ? "Reactivated" : "Activated"} ${row.name}`,
                                })
                              }
                            >
                              {row.status === "suspended" ? "Reactivate" : "Activate"}
                            </Button>
                          )}
                          {row.status !== "suspended" && (
                            <Button
                              size="xs"
                              variant="destructive"
                              disabled={busyId === row._id}
                              onClick={() =>
                                setPendingAction({
                                  id: row._id,
                                  title: `Suspend ${row.name}?`,
                                  description: `Suspending ${row.name} immediately blocks staff operational access until reactivated by a platform administrator.`,
                                  confirmLabel: "Suspend clinic",
                                  destructive: true,
                                  payload: { status: "suspended" },
                                  successLabel: `Suspended ${row.name}`,
                                })
                              }
                            >
                              Suspend
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                      No clinics match your current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-xs text-zinc-600">
              <span>Page {page} of {pages} ({total} total)</span>
              <div className="flex gap-2">
                <Button size="xs" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="xs" variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmActionDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={pendingAction?.title || ""}
        description={pendingAction?.description || ""}
        confirmLabel={pendingAction?.confirmLabel || "Confirm"}
        destructive={Boolean(pendingAction?.destructive)}
        loading={Boolean(pendingAction && busyId === pendingAction.id)}
        onConfirm={() => {
          if (pendingAction) {
            void executeUpdate(pendingAction.id, pendingAction.payload, pendingAction.successLabel);
          }
        }}
      />
    </PlatformShell>
  );
}

export default function PlatformOrganizationsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <PlatformClinicsContent />
    </Suspense>
  );
}
