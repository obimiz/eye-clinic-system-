"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import PrescriptionEditor from "@/components/prescriptions/PrescriptionEditor";

const queryContext = () => { if (typeof window === "undefined") return { patientId: "", context: {} }; const q = new URLSearchParams(window.location.search); return { patientId: q.get("patient") || q.get("patientId") || "", context: { consultation: q.get("consultation") || q.get("encounter") || undefined, eyeExamination: q.get("eyeExamination") || q.get("examination") || undefined, appointment: q.get("appointment") || undefined } }; };
export default function NewPrescription() {
  const router = useRouter(); const initial = queryContext(); const [patientId, setPatientId] = useState(initial.patientId); const [patient, setPatient] = useState(null); const [patients, setPatients] = useState([]); const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  useEffect(() => { API.get("/patients/all", { params: { limit: 100, status: "active" } }).then((r) => setPatients(r.data.patients || [])).catch(() => {}); }, []);
  useEffect(() => { if (patientId) API.get(`/patients/${patientId}`).then((r) => setPatient(r.data.patient)).catch((e) => setError(e.response?.data?.message || "Unable to load patient")); }, [patientId]);
  const save = async (payload, issue) => { setSaving(true); setError(""); try { const { data } = await API.post("/prescriptions/create", { ...payload, ...initial.context, status: issue ? "issued" : "draft" }); router.push(`/prescriptions/${data.prescription._id}`); } catch (e) { setError(e.response?.data?.message || "Unable to save prescription"); } finally { setSaving(false); } };
  return <AppShell title="Create prescription">{!patient && <div className="mx-auto max-w-2xl rounded-xl border bg-white p-5"><label className="text-sm font-medium">Select patient<select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-white px-3"><option value="">Select patient</option>{patients.map((p) => <option key={p._id} value={p._id}>{p.medicalRecordNumber} · {p.firstName} {p.lastName}</option>)}</select></label>{error && <p className="mt-3 text-sm text-red-600">{error}</p>}</div>}{patient && <PrescriptionEditor patient={patient} allergies={patient.allergies || patient.medical?.allergies} saving={saving} error={error} onSave={(p) => save(p, false)} onIssue={(p) => save(p, true)} />}</AppShell>;
}
