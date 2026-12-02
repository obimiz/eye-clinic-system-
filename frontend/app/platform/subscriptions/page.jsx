"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import { formatDate, formatMoney, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function PlatformSubscriptionsPage() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [plan, setPlan] = useState("");
  const [expiringSoon, setExpiringSoon] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get("/platform/subscriptions", {
        params: {
          page,
          limit: 20,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status ? { status } : {}),
          ...(plan ? { plan } : {}),
          ...(expiringSoon ? { expiringSoon: "true" } : {}),
        },
      });
      setRows(res.data.subscriptions || []);
      setTotal(res.data.total || 0);
      setPages(Math.max(res.data.pages || 1, 1));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, plan, expiringSoon]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <PlatformShell title="Subscriptions" subtitle={`${total} clinic subscription records`}>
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
              placeholder="Search clinic name, slug, email..."
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm">
            <option value="">All statuses</option>
            <option value="trialing">Trialing</option>
            <option value="active">Active</option>
            <option value="past_due">Past due</option>
            <option value="paused">Paused</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm">
            <option value="">All plans</option>
            <option value="starter">Starter</option>
            <option value="professional">Professional</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
            <input
              type="checkbox"
              checked={expiringSoon}
              onChange={(e) => {
                setExpiringSoon(e.target.checked);
                setPage(1);
              }}
              className="rounded border-zinc-300"
            />
            Expiring in 14d
          </label>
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
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Preserved Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Period End</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading && !rows.length ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="px-4 py-4"><div className="h-5 rounded bg-zinc-100" /></td>
                    </tr>
                  ))
                ) : rows.length ? (
                  rows.map((sub) => (
                    <tr key={sub._id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-950">{sub.organization?.name || "Unknown clinic"}</div>
                        <div className="text-xs text-zinc-500">{sub.organization?.billingEmail || "—"}</div>
                      </td>
                      <td className="px-4 py-3 capitalize">{sub.planName || sub.plan}</td>
                      <td className="px-4 py-3 text-xs font-medium text-zinc-800">
                        {typeof sub.priceMinor === "number"
                          ? `${formatMoney(sub.priceMinor, sub.currency)} / ${(sub.billingInterval || "MONTHLY").toLowerCase()}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadgeStyle(sub.status, sub.isExpired)}`}>
                          {sub.isExpired ? "Expired" : sub.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-600">{formatDate(sub.currentPeriodEnd)}</td>
                      <td className="px-4 py-3 text-right">
                        {sub.organization?._id && (
                          <Link href={`/platform/organizations/${sub.organization._id}`} className="text-xs font-medium text-teal-700 hover:underline">
                            Open clinic
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">No subscriptions found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-xs text-zinc-600">
              <span>Page {page} of {pages}</span>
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
