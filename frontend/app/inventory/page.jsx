"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Clock3, Package, PackageX, Plus, Search } from "lucide-react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    API.get("/inventory", { params: { limit: 100 } })
      .then((r) => {
        if (active) setItems(r.data.items || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const low = items.filter((i) => i.stockStatus === "LOW_STOCK");
  const out = items.filter((i) => i.stockStatus === "OUT_OF_STOCK");
  const exp = items.filter((i) => i.expiryStatus === "EXPIRING_SOON" || i.expiryStatus === "EXPIRED");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (stockFilter && i.stockStatus !== stockFilter) return false;
      if (!q) return true;
      return (
        String(i.name || "").toLowerCase().includes(q) ||
        String(i.sku || "").toLowerCase().includes(q) ||
        String(i.category || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, stockFilter]);

  return (
    <AppShell
      title="Inventory"
      subtitle="Track ophthalmic drops, consumables, stock levels and expiry alerts"
      actions={
        <>
          <Button variant="outline" size="sm" asChild><Link href="/inventory/movements">Stock movements</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/inventory/low-stock">Low stock</Link></Button>
          <Button size="sm" asChild>
            <Link href="/inventory/new">
              <Plus className="size-4" />
              Add inventory item
            </Link>
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Items" value={items.length} detail="Active inventory SKUs" icon={Package} tone="teal" />
          <StatCard title="Low Stock" value={low.length} detail="At or below reorder level" icon={AlertTriangle} tone="amber" />
          <StatCard title="Out of Stock" value={out.length} detail="Needs immediate restock" icon={PackageX} tone="rose" />
          <StatCard title="Expiring / Expired" value={exp.length} detail="Requires batch inspection" icon={Clock3} tone="violet" />
        </div>

        <Card className="bg-white">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Inventory Catalog</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, name or category…" className="pl-9" />
              </div>
              <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="h-10 rounded-lg border border-input bg-white px-3 text-sm">
                <option value="">All stock levels</option>
                <option value="IN_STOCK">In stock</option>
                <option value="LOW_STOCK">Low stock</option>
                <option value="OUT_OF_STOCK">Out of stock</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead>
                  <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                    <th className="px-3 py-3">SKU</th>
                    <th className="px-3 py-3">Item Name</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Stock on Hand</th>
                    <th className="px-3 py-3">Stock Status</th>
                    <th className="px-3 py-3">Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}><td colSpan={6} className="p-3"><div className="h-6 animate-pulse rounded bg-zinc-100" /></td></tr>
                    ))
                  ) : (
                    filtered.map((i) => (
                      <tr key={i._id} className="transition-colors hover:bg-zinc-50/70">
                        <td className="px-3 py-3 font-mono text-xs font-semibold">
                          <Link className="text-teal-700 hover:underline" href={`/inventory/${i._id}`}>
                            {i.sku}
                          </Link>
                        </td>
                        <td className="px-3 py-3 font-medium text-zinc-900">{i.name}</td>
                        <td className="px-3 py-3 capitalize text-zinc-600">{String(i.category || "—").replaceAll("_", " ")}</td>
                        <td className="px-3 py-3 font-medium">{i.quantity} {i.unit}</td>
                        <td className="px-3 py-3"><StatusBadge status={i.stockStatus} /></td>
                        <td className="px-3 py-3">
                          {i.expiryStatus ? <StatusBadge status={i.expiryStatus} /> : <span className="text-xs text-zinc-400">—</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {!loading && !filtered.length && (
                <div className="py-6">
                  <EmptyState
                    icon={Package}
                    title="No inventory items found"
                    description="Add ophthalmic medications, contact lenses, or clinic supplies to track stock levels."
                    actionLabel="Add first item"
                    actionHref="/inventory/new"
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
