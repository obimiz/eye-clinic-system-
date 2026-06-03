"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  LogOut,
  Pill,
  Stethoscope,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import API from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const statCards = [
  {
    title: "Patients",
    key: "patients",
    icon: Users,
    getValue: (stats) => stats?.patients?.total ?? 0,
    getDetail: (stats) => `${stats?.patients?.newThisMonth ?? 0} new this month`,
  },
  {
    title: "Today's Appointments",
    key: "appointments",
    icon: CalendarDays,
    getValue: (stats) => stats?.appointments?.today ?? 0,
    getDetail: (stats) => `${stats?.appointments?.pending ?? 0} pending`,
  },
  {
    title: "Active Staff",
    key: "staff",
    icon: Stethoscope,
    getValue: (stats) => stats?.staff?.total ?? 0,
    getDetail: (stats) => `${stats?.staff?.doctors ?? 0} doctors`,
  },
  {
    title: "Prescriptions",
    key: "prescriptions",
    icon: Pill,
    getValue: (stats) => stats?.prescriptions?.active ?? 0,
    getDetail: (stats) => `${stats?.prescriptions?.thisMonth ?? 0} this month`,
  },
];

function formatDate(value) {
  if (!value) return "Not scheduled";

  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export default function DashboardPage() {
  const { user, logout, refreshProfile } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const [statsResponse, recentResponse] = await Promise.all([
          API.get("/dashboard/stats"),
          API.get("/dashboard/recent"),
        ]);

        if (!active) return;

        setStats(statsResponse.data.stats);
        setRecent(recentResponse.data.recent);

        if (!user) {
          await refreshProfile();
        }
      } catch (requestError) {
        if (!active) return;
        setError(
          requestError.response?.data?.message ||
            "Unable to load dashboard data."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [refreshProfile, user]);

  const displayName = useMemo(() => {
    if (!user) return "Staff";
    return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "Staff";
  }, [user]);

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg bg-teal-600 text-white">
                <Activity className="size-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold leading-6">
                  EyeClinic Dashboard
                </h1>
                <p className="text-sm text-zinc-500">
                  {displayName}
                  {user?.role ? ` · ${user.role}` : ""}
                </p>
              </div>
            </div>
          </div>

          <Button type="button" variant="outline" onClick={logout}>
            <LogOut className="size-4" />
            Logout
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {error ? (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {statCards.map((item) => {
            const Icon = item.icon;

            return (
              <Card key={item.key} className="rounded-lg">
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle>{item.title}</CardTitle>
                  <Icon className="size-5 text-teal-700" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-semibold tracking-normal">
                    {loading ? "..." : item.getValue(stats)}
                  </div>
                  <p className="mt-1 text-sm text-zinc-500">
                    {loading ? "Loading" : item.getDetail(stats)}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle>Today&apos;s Appointments</CardTitle>
              <CardDescription>
                Current schedule from the clinic API
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-100 text-left text-zinc-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">Patient</th>
                      <th className="px-4 py-3 font-medium">Doctor</th>
                      <th className="px-4 py-3 font-medium">Time</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y bg-white">
                    {(recent?.todaysAppointments ?? []).length ? (
                      recent.todaysAppointments.map((appointment) => (
                        <tr key={appointment._id}>
                          <td className="px-4 py-3">
                            {appointment.patient?.firstName}{" "}
                            {appointment.patient?.lastName}
                          </td>
                          <td className="px-4 py-3">
                            Dr. {appointment.doctor?.firstName}{" "}
                            {appointment.doctor?.lastName}
                          </td>
                          <td className="px-4 py-3">{appointment.time}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">
                              {appointment.status}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          className="px-4 py-8 text-center text-zinc-500"
                          colSpan={4}
                        >
                          {loading
                            ? "Loading appointments..."
                            : "No appointments for today."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle>Recent Patients</CardTitle>
              <CardDescription>Latest registrations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(recent?.patients ?? []).length ? (
                recent.patients.map((patient) => (
                  <div
                    key={patient._id}
                    className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {patient.firstName} {patient.lastName}
                      </p>
                      <p className="text-sm text-zinc-500">{patient.phone}</p>
                    </div>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {formatDate(patient.createdAt)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="rounded-lg border px-3 py-8 text-center text-sm text-zinc-500">
                  {loading ? "Loading patients..." : "No patients yet."}
                </p>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
