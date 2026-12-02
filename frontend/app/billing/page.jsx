"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleDollarSign, Eye, FilePlus2, ReceiptText, Search, WalletCards } from "lucide-react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const money = (v) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format((v || 0) / 100);

export default function BillingPage() {
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    API.get("/billing", { params: { limit: 100 } })
      .then((r) => {
        if (active) setInvoices(r.data.invoices || []);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || "Unable to load billing records");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const outstanding = invoices.filter((i) => ["unpaid", "part_paid"].includes(i.status));
  const collected = invoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0);

  const query = search.trim().toLowerCase();
  const filtered = invoices.filter((inv) => {
    if (statusFilter && inv.status !== statusFilter) return false;
    if (!query) return true;
    const patientName = `${inv.patient?.firstName || ""} ${inv.patient?.lastName || ""}`.toLowerCase();
    return String(inv.invoiceNumber || "").toLowerCase().includes(query) || patientName.includes(query);
  });

  return (
    <AppShell
      title="Billing & Payments"
      subtitle="Manage clinic invoices, patient balances, and payment collections"
      actions={
        <>
          <Button variant="outline" size="sm" asChild>
            <Link href="/billing/services">Manage services</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/billing/outstanding">Outstanding balances</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/billing/invoices/new">
              <FilePlus2 className="size-4" />
              Create invoice
            </Link>
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            title="Outstanding Balance"
            value={money(outstanding.reduce((s, i) => s + (i.balance || 0), 0))}
            detail={`${outstanding.length} unpaid or partial invoice${outstanding.length === 1 ? "" : "s"}`}
            icon={WalletCards}
            tone="rose"
          />
          <StatCard
            title="Collected (Loaded Invoices)"
            value={money(collected)}
            detail="Payments recorded"
            icon={CircleDollarSign}
            tone="emerald"
          />
          <StatCard
            title="Total Invoices"
            value={loading ? "…" : invoices.length}
            detail="Recent clinic billing records"
            icon={ReceiptText}
            tone="teal"
          />
        </div>

        <Card className="bg-white">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Recent Invoices</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Invoice # or patient…"
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter invoices by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 rounded-lg border border-input bg-white px-3 text-sm"
              >
                <option value="">All statuses</option>
                <option value="unpaid">Unpaid</option>
                <option value="part_paid">Part paid</option>
                <option value="paid">Paid</option>
                <option value="voided">Voided</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            {error && <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                    <th className="px-3 py-3">Invoice</th>
                    <th className="px-3 py-3">Patient</th>
                    <th className="px-3 py-3">Date</th>
                    <th className="px-3 py-3">Total</th>
                    <th className="px-3 py-3">Paid</th>
                    <th className="px-3 py-3">Balance</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}><td colSpan={8} className="p-3"><div className="h-6 animate-pulse rounded bg-zinc-100" /></td></tr>
                    ))
                  ) : (
                    filtered.map((inv) => (
                      <tr key={inv._id} className="transition-colors hover:bg-zinc-50/70">
                        <td className="px-3 py-3 font-mono text-xs font-semibold text-teal-700">{inv.invoiceNumber || "—"}</td>
                        <td className="px-3 py-3 font-medium text-zinc-900">
                          {inv.patient ? `${inv.patient.firstName} ${inv.patient.lastName}` : "—"}
                        </td>
                        <td className="px-3 py-3 text-xs text-zinc-600">
                          {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString("en-NG") : "—"}
                        </td>
                        <td className="px-3 py-3 font-medium">{money(inv.total)}</td>
                        <td className="px-3 py-3 text-emerald-700">{money(inv.amountPaid)}</td>
                        <td className="px-3 py-3 font-semibold text-zinc-900">{money(inv.balance)}</td>
                        <td className="px-3 py-3"><StatusBadge status={inv.status} /></td>
                        <td className="px-3 py-3 text-right">
                          <Button asChild size="xs" variant="outline">
                            <Link href={`/billing/${inv._id}`}>
                              <Eye className="size-3.5" />
                              Open
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {!loading && !filtered.length && (
                <div className="py-6">
                  <EmptyState
                    icon={ReceiptText}
                    title="No invoices found"
                    description="Create a patient invoice to track consultations, optical frames, lenses, and payments."
                    actionLabel="Create first invoice"
                    actionHref="/billing/invoices/new"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
