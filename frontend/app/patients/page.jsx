"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Archive, CalendarPlus, Eye, Pencil, RotateCcw, Search, UserPlus, Users } from "lucide-react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import StatusBadge from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const age = (dob) => {
  if (!dob) return "—";
  const birth = new Date(dob);
  const now = new Date();
  let value = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) value--;
  return `${value}y`;
};

function PatientsContent() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const initialSearch = searchParams.get("search") || "";

  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState(initialSearch);
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmPatient, setConfirmPatient] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/patients/all", {
        params: { search, gender, status, page, limit: 20 },
      });
      setPatients(data.patients || []);
      setMeta({ total: data.total || 0, pages: data.pages || 1 });
      setError("");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to load patients");
    } finally {
      setLoading(false);
    }
  }, [gender, page, search, status]);

  useEffect(() => {
    const timer = setTimeout(load, 220);
    return () => clearTimeout(timer);
  }, [load]);

  const executeToggle = async (patient) => {
    const action = patient.isActive ? "archive" : "restore";
    setBusy(true);
    try {
      await API.patch(`/patients/${patient._id}/${action}`);
      toast.success(
        patient.isActive ? "Patient archived" : "Patient restored",
        `${patient.firstName} ${patient.lastName} has been ${action}d.`
      );
      setConfirmPatient(null);
      await load();
    } catch (e) {
      const msg = e.response?.data?.message || `Unable to ${action} patient`;
      setError(msg);
      toast.error("Action failed", msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Patients"
      subtitle={`${meta.total.toLocaleString()} registered patient${meta.total === 1 ? "" : "s"}`}
      actions={
        <Button asChild size="sm">
          <Link href="/patients/new">
            <UserPlus className="size-4" />
            Register patient
          </Link>
        </Button>
      }
    >
      <Card className="bg-white">
        <CardContent className="space-y-4 pt-1">
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, MRN, phone or email…"
                className="pl-9"
              />
            </div>
            <select
              aria-label="Filter by gender"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-input bg-white px-3 text-sm"
            >
              <option value="">All genders</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-input bg-white px-3 text-sm"
            >
              <option value="active">Active patients</option>
              <option value="archived">Archived patients</option>
              <option value="all">All statuses</option>
            </select>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {error}{" "}
              <button type="button" onClick={load} className="font-semibold underline">
                Retry
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                  {["Patient ID", "Full Name", "Gender / Age", "Phone", "Last Visit", "Registered", "Status", "Actions"].map((h) => (
                    <th key={h} className="px-3 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={8} className="p-2.5">
                        <div className="h-9 animate-pulse rounded bg-zinc-100" />
                      </td>
                    </tr>
                  ))
                ) : (
                  patients.map((p) => (
                    <tr key={p._id} className="transition-colors hover:bg-zinc-50/70">
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-teal-700">
                        {p.medicalRecordNumber || "Pending"}
                      </td>
                      <td className="px-3 py-3">
                        <Link href={`/patients/${p._id}`} className="font-medium text-zinc-950 hover:text-teal-700 hover:underline">
                          {[p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ")}
                        </Link>
                      </td>
                      <td className="px-3 py-3 capitalize text-zinc-700">
                        {p.gender} · {age(p.dateOfBirth)}
                      </td>
                      <td className="px-3 py-3 text-zinc-700">{p.phone}</td>
                      <td className="px-3 py-3 text-xs text-zinc-600">
                        {p.lastVisit ? new Date(p.lastVisit).toLocaleDateString("en-NG") : "No visits"}
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-600">
                        {new Date(p.createdAt).toLocaleDateString("en-NG")}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={p.isActive ? "active" : "archived"} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          <Button asChild size="icon-sm" variant="ghost" title="View profile">
                            <Link href={`/patients/${p._id}`}><Eye className="size-4" /></Link>
                          </Button>
                          <Button asChild size="icon-sm" variant="ghost" title="Book appointment">
                            <Link href={`/appointments/new?patient=${p._id}`}><CalendarPlus className="size-4" /></Link>
                          </Button>
                          <Button asChild size="icon-sm" variant="ghost" title="Edit demographics">
                            <Link href={`/patients/${p._id}/edit`}><Pencil className="size-4" /></Link>
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            title={p.isActive ? "Archive patient" : "Restore patient"}
                            onClick={() => (p.isActive ? setConfirmPatient(p) : executeToggle(p))}
                          >
                            {p.isActive ? <Archive className="size-4" /> : <RotateCcw className="size-4" />}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {!loading && !patients.length && (
              <div className="py-6">
                <EmptyState
                  icon={Users}
                  title={search ? "No matching patients found" : "No patients registered yet"}
                  description={
                    search
                      ? "Try searching with a different name, phone number, or medical record number."
                      : "Register your first patient to begin clinical encounters, examinations, and prescriptions."
                  }
                  actionLabel={!search ? "Register first patient" : undefined}
                  actionHref={!search ? "/patients/new" : undefined}
                />
              </div>
            )}
          </div>

          {meta.pages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-100 pt-4 text-xs text-zinc-600">
              <span>Page {page} of {meta.pages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= meta.pages} onClick={() => setPage((v) => v + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(confirmPatient)}
        onOpenChange={(open) => {
          if (!open) setConfirmPatient(null);
        }}
        title={`Archive ${confirmPatient?.firstName || ""} ${confirmPatient?.lastName || ""}?`}
        description="Their clinical records, prescriptions, and billing history will be retained and can be restored at any time."
        confirmLabel="Archive patient"
        destructive
        loading={busy}
        onConfirm={() => {
          if (confirmPatient) void executeToggle(confirmPatient);
        }}
      />
    </AppShell>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <PatientsContent />
    </Suspense>
  );
}
