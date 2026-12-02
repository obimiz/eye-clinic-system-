"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import { formatDateTime, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function PlatformAuditPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [actorType, setActorType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get("/platform/audit-logs", {
        params: {
          page,
          limit: 25,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(severity ? { severity } : {}),
          ...(actorType ? { actorType } : {}),
        },
      });
      setLogs(res.data.logs || []);
      setTotal(res.data.total || 0);
      setPages(Math.max(res.data.pages || 1, 1));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [page, search, severity, actorType]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <PlatformShell
      title="Audit & Security"
      subtitle="Platform administration and authentication security events (confidential clinical logs excluded)"
    >
      <Card className="bg-white">
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search action, description, entity..."
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
          <select value={severity} onChange={(e) => { setSeverity(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm">
            <option value="">All severities</option>
            <option value="INFO">Info</option>
            <option value="WARNING">Warning</option>
            <option value="CRITICAL">Critical</option>
          </select>
          <select value={actorType} onChange={(e) => { setActorType(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm">
            <option value="">All actors</option>
            <option value="PLATFORM_USER">Platform User</option>
            <option value="USER">Clinic User (Auth)</option>
            <option value="SYSTEM">System / CLI</option>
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
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Clinic / Entity</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading && !logs.length ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="px-4 py-4"><div className="h-5 rounded bg-zinc-100" /></td>
                    </tr>
                  ))
                ) : logs.length ? (
                  logs.map((log) => (
                    <tr key={log._id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-zinc-900">{log.action}</td>
                      <td className="px-4 py-3 text-xs text-zinc-700">
                        <div>{log.actorType}</div>
                        <div className="text-[11px] text-zinc-500">{log.actorRole || "—"}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-700">
                        {log.organization?.name || log.entityType || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeStyle(log.severity)}`}>
                          {log.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-600 max-w-xs truncate">
                        {log.description || (log.changedFields?.length ? `Changed: ${log.changedFields.join(", ")}` : "—")}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">No audit records found.</td>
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
