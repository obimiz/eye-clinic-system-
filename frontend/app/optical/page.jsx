"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock3, Glasses, PackageCheck, Plus, Search } from "lucide-react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function OpticalShopPage() {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    API.get("/optical-orders", { params: { limit: 100 } })
      .then((r) => {
        if (active) setOrders(r.data.orders || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const count = (s) => orders.filter((o) => o.status === s).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (!q) return true;
      const name = `${o.patient?.firstName || ""} ${o.patient?.lastName || ""}`.toLowerCase();
      return String(o.orderNumber || "").toLowerCase().includes(q) || name.includes(q);
    });
  }, [orders, search, statusFilter]);

  return (
    <AppShell
      title="Optical Shop"
      subtitle="Manage eyewear orders, lens lab tracking, frames and dispensing"
      actions={
        <>
          <Button variant="outline" size="sm" asChild><Link href="/optical/frames">Frames</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/optical/lenses">Lenses</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/optical/accessories">Accessories</Link></Button>
          <Button size="sm" asChild>
            <Link href="/optical/new">
              <Plus className="size-4" />
              New eyewear order
            </Link>
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Orders" value={orders.length} detail="Loaded optical orders" icon={Glasses} tone="teal" />
          <StatCard title="Pending" value={count("confirmed") + count("pending")} detail="Awaiting fabrication" icon={Clock3} tone="amber" />
          <StatCard title="In Lab / Processing" value={count("processing") + count("sent_to_lab")} detail="Lens fitting & edging" icon={PackageCheck} tone="blue" />
          <StatCard title="Ready for Collection" value={count("ready")} detail="Notify patient for pickup" icon={CheckCircle2} tone="emerald" />
        </div>

        <Card className="bg-white">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Optical Orders</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order # or patient…" className="pl-9" />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 rounded-lg border border-input bg-white px-3 text-sm">
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="sent_to_lab">Sent to lab</option>
                <option value="ready">Ready</option>
                <option value="dispensed">Dispensed</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead>
                  <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                    <th className="px-3 py-3">Order</th>
                    <th className="px-3 py-3">Patient</th>
                    <th className="px-3 py-3">Prescription</th>
                    <th className="px-3 py-3">Total</th>
                    <th className="px-3 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}><td colSpan={5} className="p-3"><div className="h-6 animate-pulse rounded bg-zinc-100" /></td></tr>
                    ))
                  ) : (
                    filtered.map((o) => (
                      <tr key={o._id} className="transition-colors hover:bg-zinc-50/70">
                        <td className="px-3 py-3 font-mono text-xs font-semibold">
                          <Link className="text-teal-700 hover:underline" href={`/optical/${o._id}`}>
                            {o.orderNumber}
                          </Link>
                        </td>
                        <td className="px-3 py-3 font-medium text-zinc-900">
                          {o.patient?.firstName} {o.patient?.lastName}
                        </td>
                        <td className="px-3 py-3 text-xs text-zinc-600">{o.prescription?.prescriptionNumber || "—"}</td>
                        <td className="px-3 py-3 font-medium">
                          ₦{((o.total || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-3 py-3"><StatusBadge status={o.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {!loading && !filtered.length && (
                <div className="py-6">
                  <EmptyState
                    icon={Glasses}
                    title="No optical orders found"
                    description="Create an eyewear order directly from a patient's spectacle prescription."
                    actionLabel="New eyewear order"
                    actionHref="/optical/new"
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
