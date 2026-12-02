"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const read = (value, path) => path.split(".").reduce((v, key) => v?.[key], value);

export default function ResourceTable({
  title,
  subtitle,
  endpoint,
  responseKey,
  columns,
  createHref,
  createLabel = "Create record",
}) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    API.get(endpoint, { params: { limit: 100 } })
      .then(({ data }) => {
        if (!active) return;
        setRows(data[responseKey] || data.records || []);
        setError("");
      })
      .catch((e) => {
        if (!active) return;
        setError(e.response?.data?.message || `Unable to load ${title.toLowerCase()}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint, responseKey, title]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      columns.some((col) => {
        const val = read(row, col.key);
        return String(val ?? "").toLowerCase().includes(q);
      })
    );
  }, [rows, search, columns]);

  return (
    <AppShell
      title={title}
      subtitle={subtitle}
      actions={
        createHref ? (
          <Button asChild size="sm">
            <Link href={createHref}>
              <Plus className="size-4" />
              {createLabel}
            </Link>
          </Button>
        ) : null
      }
    >
      <Card className="bg-white">
        <CardContent className="space-y-4 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter ${title.toLowerCase()}…`}
                className="pl-9"
              />
            </div>
            <span className="text-xs text-zinc-500">
              {filteredRows.length} of {rows.length} record{rows.length === 1 ? "" : "s"}
            </span>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                  {columns.map((c) => (
                    <th key={c.key} className="px-3 py-3">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={columns.length} className="px-3 py-3.5">
                        <div className="h-5 rounded bg-zinc-100" />
                      </td>
                    </tr>
                  ))
                ) : (
                  filteredRows.map((row, index) => (
                    <tr key={row._id || index} className="transition-colors hover:bg-zinc-50/70">
                      {columns.map((c) => (
                        <td key={c.key} className="px-3 py-3 text-zinc-800">
                          {c.format ? c.format(read(row, c.key), row) : read(row, c.key) ?? "—"}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {!loading && !filteredRows.length && !error && (
              <div className="py-6">
                <EmptyState
                  title={search ? "No matching records" : `No ${title.toLowerCase()} yet`}
                  description={search ? "Try adjusting your search query." : `Get started by adding your first entry.`}
                  actionLabel={!search && createHref ? createLabel : undefined}
                  actionHref={!search ? createHref : undefined}
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
