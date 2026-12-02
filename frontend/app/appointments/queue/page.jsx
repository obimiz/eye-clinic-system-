"use client";
/* eslint-disable react-hooks/set-state-in-effect */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import AppointmentStatus from "@/components/appointments/AppointmentStatus";
import { useToast } from "@/components/shared/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const elapsed = value => {
  const total = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  return total < 60 ? `${total} min` : `${Math.floor(total / 60)}h ${total % 60}m`;
};

export default function QueuePage() {
  const toast = useToast();
  const [queue, setQueue] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = useCallback(async () => { try { const { data } = await API.get("/appointments/queue"); setQueue(data.queue); setError(""); } catch (requestError) { setError(requestError.response?.data?.message || "Unable to load queue"); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); const timer = setInterval(load, 15000); return () => clearInterval(timer); }, [load]);
  const update = async (id, status) => { try { await API.patch(`/appointments/queue/${id}/status`, { status }); toast.success("Queue updated", `Patient marked as ${status.replaceAll("_", " ")}.`); await load(); } catch (requestError) { const msg = requestError.response?.data?.message || "Unable to update queue"; setError(msg); toast.error("Queue update failed", msg); } };
  const actions = appointment => {
    const status = appointment.queue.status;
    if (status === "waiting") return <><Button size="sm" onClick={() => update(appointment._id, "called")}>Call</Button><Button size="sm" variant="outline" onClick={() => update(appointment._id, "skipped")}>Skip</Button></>;
    if (status === "called") return <Button asChild size="sm"><Link href={`/consultations/new?patientId=${appointment.patient?._id}&appointment=${appointment._id}`}>Start consultation</Link></Button>;
    if (status === "in_consultation") return <Button asChild size="sm" variant="outline"><Link href={`/consultations?patientId=${appointment.patient?._id}`}>View consultation</Link></Button>;
    if (status === "skipped") return <Button size="sm" variant="outline" onClick={() => update(appointment._id, "waiting")}>Return to queue</Button>;
    return null;
  };
  return <AppShell title="Waiting queue"><div className="mb-4 flex justify-between"><p className="text-sm text-zinc-500">Updates automatically every 15 seconds.</p><Button asChild><Link href="/appointments/new?walkIn=1">Add walk-in</Link></Button></div>{error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}<Card><CardContent className="pt-5"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr className="border-b text-left text-zinc-500">{["Queue", "Patient", "Patient ID", "Visit", "Provider", "Arrival", "Waiting", "Status", "Actions"].map(heading => <th key={heading} className="px-2 py-3 font-medium">{heading}</th>)}</tr></thead><tbody>{loading ? [...Array(4)].map((_, index) => <tr key={index}><td colSpan="9" className="p-2"><div className="h-10 animate-pulse rounded bg-zinc-100" /></td></tr>) : queue.map(appointment => <tr key={appointment._id} className="border-b"><td className="px-2 py-3 text-xl font-semibold text-teal-700">{String(appointment.queue.number).padStart(3, "0")}</td><td className="px-2"><Link href={`/appointments/${appointment._id}`} className="font-medium hover:underline">{appointment.patient?.firstName} {appointment.patient?.lastName}</Link></td><td className="px-2">{appointment.patient?.medicalRecordNumber}</td><td className="px-2">{appointment.visitType === "walk_in" ? "Walk-in" : "Appointment"}</td><td className="px-2">Dr. {appointment.doctor?.firstName} {appointment.doctor?.lastName}</td><td className="px-2">{new Date(appointment.queue.joinedAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</td><td className="px-2">{elapsed(appointment.queue.joinedAt)}</td><td className="px-2"><AppointmentStatus status={appointment.queue.status} /></td><td className="px-2"><div className="flex gap-1">{actions(appointment)}</div></td></tr>)}</tbody></table>{!loading && !queue.length && <div className="py-14 text-center"><p className="font-medium">No patients are currently waiting.</p><p className="mt-1 text-sm text-zinc-500">Checked-in appointments and walk-ins will appear here.</p></div>}</div></CardContent></Card></AppShell>;
}
