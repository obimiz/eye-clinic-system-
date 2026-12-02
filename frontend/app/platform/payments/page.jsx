"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, Search, TrendingUp } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import { formatDateTime, formatMoney, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function PlatformPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get("/platform/payments", {
        params: {
          page,
          limit: 20,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status ? { status } : {}),
        },
      });
      setPayments(res.data.payments || []);
      setSummary(res.data.summary || null);
      setTotal(res.data.total || 0);
      setPages(Math.max(res.data.pages || 1, 1));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load payments");
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <PlatformShell
      title="Payments & Revenue"
      subtitle="Distinguish recurring MRR estimates from verified subscription settlements"
    >
      {summary && (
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
              <p className="text-2xl font-bold">{formatMoney(summary.estimatedMrrMinor, summary.currency)}</p>
              <p className="mt-1 text-xs text-zinc-500">Based on active subscriptions&apos; preserved plan pricing.</p>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardDescription>Collected This Month</CardDescription>
              <CardTitle className="flex items-center justify-between">
                <span>Actual Monthly Revenue</span>
                <CreditCard className="size-4 text-emerald-600" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{formatMoney(summary.actualRevenueThisMonthMinor, summary.currency)}</p>
              <p className="mt-1 text-xs text-zinc-500">Verified successful payments this calendar month.</p>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardDescription>Collected All-Time</CardDescription>
              <CardTitle>Total Collected Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{formatMoney(summary.actualRevenueTotalMinor, summary.currency)}</p>
              <p className="mt-1 text-xs text-zinc-500">
                {summary.successfulCount} successful · {summary.pendingCount} pending · {summary.failedCount} failed
              </p>
            </CardContent>
          </Card>
        </section>
      )}

      <Card className="bg-white">
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search clinic, reference, or customer email..."
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm">
            <option value="">All statuses</option>
            <option value="successful">Successful</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </CardContent>
      </Card>

      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <Card className="bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading && !payments.length ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="px-4 py-4"><div className="h-5 rounded bg-zinc-100" /></td>
                    </tr>
                  ))
                ) : payments.length ? (
                  payments.map((tx) => (
                    <tr key={tx._id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3 font-medium text-zinc-950">{tx.organization?.name || "—"}</td>
                      <td className="px-4 py-3 font-mono text-xs text-zinc-600">{tx.txRef}</td>
                      <td className="px-4 py-3 capitalize">{tx.plan} ({tx.billingCycle})</td>
                      <td className="px-4 py-3 font-semibold">{formatMoney(tx.amount, tx.currency)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(tx.status)}`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{formatDateTime(tx.paidAt || tx.createdAt)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                      No subscription billing transactions recorded yet.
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
                <Button size="xs" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="xs" variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </PlatformShell>
  );
}
