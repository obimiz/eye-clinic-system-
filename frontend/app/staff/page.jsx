"use client";
/* eslint-disable react-hooks/exhaustive-deps */
import Link from "next/link";
import { useEffect, useState } from "react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const label = value => String(value || "").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
export default function StaffPage() {
  const [rows, setRows] = useState([]), [search, setSearch] = useState(""), [status, setStatus] = useState(""), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const load = () => { setLoading(true); API.get("/staff", { params: { search: search || undefined, status: status || undefined, limit: 50 } }).then(r => setRows(r.data.staff || [])).catch(e => setError(e.response?.data?.message || "Unable to load staff")).finally(() => setLoading(false)); };
  useEffect(() => { const timer = setTimeout(load, 200); return () => clearTimeout(timer); }, [search, status]);
  return <AppShell title="Staff & user management">
    <div className="mb-5 flex flex-wrap justify-end gap-2"><Button asChild><Link href="/staff/new">Add staff member</Link></Button></div>
    <Card><CardContent className="pt-5"><div className="mb-4 grid gap-3 md:grid-cols-[1fr_220px]"><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, Staff ID, phone or licence"/><select value={status} onChange={e => setStatus(e.target.value)} className="h-10 rounded-lg border bg-white px-3 text-sm"><option value="">All employment statuses</option>{["ACTIVE", "INACTIVE", "ON_LEAVE", "TERMINATED"].map(v => <option key={v} value={v}>{label(v)}</option>)}</select></div>
      {error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error} <button onClick={load} className="underline">Retry</button></p>}
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr className="border-b text-left text-zinc-500">{["Staff ID", "Name", "Type", "Contact", "Account", "Employment", "Actions"].map(h => <th key={h} className="px-2 py-3 font-medium">{h}</th>)}</tr></thead><tbody>{loading ? [...Array(5)].map((_, i) => <tr key={i}><td colSpan="7" className="p-2"><div className="h-10 animate-pulse rounded bg-zinc-100" /></td></tr>) : rows.map(s => <tr key={s._id} className="border-b"><td className="px-2 py-3 font-medium">{s.staffNumber}</td><td className="px-2">{s.firstName} {s.middleName || ""} {s.lastName}<span className="block text-xs text-zinc-500">{s.jobTitle || "—"}</span></td><td className="px-2">{label(s.staffType)}</td><td className="px-2">{s.phone || "—"}<span className="block text-xs text-zinc-500">{s.email || "—"}</span></td><td className="px-2"><span className={`rounded-full px-2 py-1 text-xs ${s.user?.isActive ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>{s.user ? label(s.user.accountStatus || (s.user.isActive ? "ACTIVE" : "DISABLED")) : "No account"}</span></td><td className="px-2">{label(s.employmentStatus)}</td><td className="px-2"><Button asChild size="sm" variant="outline"><Link href={`/staff/${s._id}`}>View</Link></Button></td></tr>)}</tbody></table>{!loading && !rows.length && <p className="py-12 text-center text-zinc-500">No staff members found.</p>}</div>
    </CardContent></Card>
  </AppShell>;
}
