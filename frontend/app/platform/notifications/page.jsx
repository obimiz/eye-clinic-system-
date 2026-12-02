"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Bell, Info } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell from "@/components/platform/PlatformShell";
import { formatDateTime, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent } from "@/components/ui/card";

export default function PlatformNotificationsPage() {
  const [items, setItems] = useState([]);
  const [severityFilter, setSeverityFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    platformApi
      .get("/platform/notifications")
      .then((res) => {
        if (active) setItems(res.data.notifications || []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load notifications");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = severityFilter === "all" ? items : items.filter((item) => item.severity === severityFilter);

  const IconFor = (severity) => {
    if (severity === "critical") return <AlertCircle className="size-4 text-rose-600 shrink-0" />;
    if (severity === "warning") return <AlertTriangle className="size-4 text-amber-600 shrink-0" />;
    return <Info className="size-4 text-sky-600 shrink-0" />;
  };

  return (
    <PlatformShell
      title="Notifications"
      subtitle="Live platform operational alerts for expiring trials, suspensions and billing failures"
    >
      <div className="flex flex-wrap gap-2">
        {["all", "critical", "warning", "info"].map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => setSeverityFilter(sev)}
            className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors ${
              severityFilter === sev
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
            }`}
          >
            {sev}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <Card className="bg-white">
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-4 animate-pulse">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 rounded-lg bg-zinc-100" />)}
            </div>
          ) : filtered.length ? (
            <div className="divide-y divide-zinc-100">
              {filtered.map((item) => (
                <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 hover:bg-zinc-50/70">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">{IconFor(item.severity)}</div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-zinc-950">{item.title}</p>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${getStatusBadgeStyle(item.severity)}`}>
                          {item.category?.replaceAll("_", " ")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-600">{item.message}</p>
                      <p className="mt-1 text-[11px] text-zinc-400">{formatDateTime(item.createdAt)}</p>
                    </div>
                  </div>
                  {item.clinicId && (
                    <Link
                      href={`/platform/organizations/${item.clinicId}`}
                      className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                    >
                      Review clinic
                    </Link>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center text-zinc-500">
              <Bell className="mb-2 size-6 text-zinc-300" />
              <p className="text-sm">No platform alerts match this filter.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </PlatformShell>
  );
}
