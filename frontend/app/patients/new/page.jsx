"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import PatientForm from "@/components/patients/PatientForm";

export default function NewPatientPage() {
  const router = useRouter(); const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  const submit = async (payload, confirmDuplicate = false) => { setSaving(true); setError(""); try { const { data } = await API.post("/patients/register", { ...payload, confirmDuplicate }); const returnTo = new URLSearchParams(window.location.search).get("returnTo"); router.push(returnTo ? `${returnTo}?patient=${data.patient._id}` : `/patients/${data.patient._id}`); } catch (err) { if (err.response?.data?.code === "POSSIBLE_DUPLICATE" && window.confirm(`${err.response.data.message}\n\nRegister this person as a separate patient anyway?`)) return submit(payload, true); setError(err.response?.data?.message || "Unable to register patient"); } finally { setSaving(false); } };
  return <AppShell title="Register patient"><div className="mx-auto max-w-6xl"><PatientForm onSubmit={submit} saving={saving} error={error} submitLabel="Register patient" /></div></AppShell>;
}
