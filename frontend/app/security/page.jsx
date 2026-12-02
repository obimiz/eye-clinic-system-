"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import StatCard from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/button";

export default function ClinicSecurityPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    API.get("/audit-logs/overview")
      .then((r) => {
        if (active) setData(r.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppShell
      title="Audit & Security"
      subtitle="Monitor staff sign-in activity and track clinical and administrative changes"
      actions={
        <>
          <Button variant="outline" size="sm" asChild>
            <Link href="/security/login-activity">
              <Activity className="size-4" />
              Login activity
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/security/audit-logs">
              <ShieldCheck className="size-4" />
              Audit logs
            </Link>
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          title="Successful Logins (24h)"
          value={data?.today ?? "—"}
          detail="Authenticated staff sessions in the last 24 hours"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Failed Login Attempts (24h)"
          value={data?.failed ?? "—"}
          detail="Invalid credential attempts recorded for this workspace"
          icon={AlertTriangle}
          tone="amber"
        />
      </div>
    </AppShell>
  );
}
