"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const emptyPatient = { firstName: "", middleName: "", lastName: "", dateOfBirth: "", gender: "", maritalStatus: "", occupation: "", phone: "", alternatePhone: "", email: "", address: { street: "", city: "", state: "" }, emergencyContact: { name: "", relationship: "", phone: "", address: "" }, medical: { conditions: [], currentMedications: [], drugAllergies: [], previousSurgeries: [], familyHistory: "", notes: "" }, eyeHistory: { previousConditions: [], previousSurgery: "", wearsGlasses: false, contactLensUse: false, familyEyeHistory: "", previousEyeInjury: "", ophthalmicMedications: [], notes: "" } };
const listText = (value) => Array.isArray(value) ? value.join(", ") : value || "";
const asList = (value) => value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
const Label = ({ children }) => <span className="text-sm font-medium text-zinc-700">{children}</span>;
const Textarea = (props) => <textarea {...props} className="min-h-24 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />;

export default function PatientForm({ initialValue = emptyPatient, onSubmit, saving, error, submitLabel = "Save patient" }) {
  const [form, setForm] = useState(() => ({ ...emptyPatient, ...initialValue, address: { ...emptyPatient.address, ...initialValue.address }, emergencyContact: { ...emptyPatient.emergencyContact, ...initialValue.emergencyContact }, medical: { ...emptyPatient.medical, ...initialValue.medical }, eyeHistory: { ...emptyPatient.eyeHistory, ...initialValue.eyeHistory } }));
  const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const nested = (group, field, value) => setForm((current) => ({ ...current, [group]: { ...current[group], [field]: value } }));
  const field = (name, label, type = "text", required = false) => <label className="space-y-1"><Label>{label}</Label><Input name={name} type={type} required={required} value={form[name] || ""} onChange={(event) => set(name, event.target.value)} /></label>;
  const textArea = (group, name, label, list = false) => <label className="space-y-1"><Label>{label}</Label><Textarea value={list ? listText(form[group][name]) : form[group][name] || ""} onChange={(event) => nested(group, name, list ? asList(event.target.value) : event.target.value)} /></label>;
  return <form onSubmit={(event) => { event.preventDefault(); onSubmit(form); }} className="space-y-5">
    <Card><CardHeader><CardTitle>Basic information</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {field("firstName", "First name", "text", true)}{field("middleName", "Middle name (optional)")}{field("lastName", "Last name", "text", true)}{field("dateOfBirth", "Date of birth", "date", true)}
      <label className="space-y-1"><Label>Gender</Label><select required value={form.gender} onChange={(e) => set("gender", e.target.value)} className="h-9 w-full rounded-lg border bg-white px-3 text-sm"><option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
      <label className="space-y-1"><Label>Marital status (optional)</Label><select value={form.maritalStatus || ""} onChange={(e) => set("maritalStatus", e.target.value)} className="h-9 w-full rounded-lg border bg-white px-3 text-sm"><option value="">Not specified</option>{["single","married","divorced","widowed","other"].map((value) => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
      {field("occupation", "Occupation (optional)")}
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Contact information</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {field("phone", "Phone number", "tel", true)}{field("alternatePhone", "Alternate phone (optional)")}{field("email", "Email (optional)", "email")}
      <label className="space-y-1 sm:col-span-2 lg:col-span-3"><Label>Residential address</Label><Input required value={form.address.street || ""} onChange={(e) => nested("address", "street", e.target.value)} /></label>
      <label className="space-y-1"><Label>City / Town</Label><Input value={form.address.city || ""} onChange={(e) => nested("address", "city", e.target.value)} /></label><label className="space-y-1"><Label>State</Label><Input value={form.address.state || ""} onChange={(e) => nested("address", "state", e.target.value)} /></label>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Emergency / next-of-kin (optional)</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
      {[["name","Full name"],["relationship","Relationship"],["phone","Phone number"],["address","Address"]].map(([name,label]) => <label key={name} className="space-y-1"><Label>{label}</Label><Input value={form.emergencyContact[name] || ""} onChange={(e) => nested("emergencyContact", name, e.target.value)} /></label>)}
    </CardContent></Card>
    <div className="grid gap-5 lg:grid-cols-2"><Card><CardHeader><CardTitle>Medical history</CardTitle></CardHeader><CardContent className="space-y-4">{textArea("medical", "conditions", "Known medical conditions (comma separated)", true)}{textArea("medical", "currentMedications", "Current medications", true)}{textArea("medical", "drugAllergies", "Drug allergies", true)}{textArea("medical", "previousSurgeries", "Previous surgeries", true)}{textArea("medical", "familyHistory", "Family medical history")}{textArea("medical", "notes", "Relevant notes")}</CardContent></Card>
    <Card><CardHeader><CardTitle>Eye history</CardTitle></CardHeader><CardContent className="space-y-4">{textArea("eyeHistory", "previousConditions", "Previous eye conditions", true)}{textArea("eyeHistory", "previousSurgery", "Previous eye surgery")}<div className="flex flex-wrap gap-5"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.eyeHistory.wearsGlasses} onChange={(e) => nested("eyeHistory", "wearsGlasses", e.target.checked)} /> Wears glasses</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.eyeHistory.contactLensUse} onChange={(e) => nested("eyeHistory", "contactLensUse", e.target.checked)} /> Uses contact lenses</label></div>{textArea("eyeHistory", "familyEyeHistory", "Family history of eye disease")}{textArea("eyeHistory", "previousEyeInjury", "Previous eye injury")}{textArea("eyeHistory", "ophthalmicMedications", "Ophthalmic medications", true)}{textArea("eyeHistory", "notes", "Additional eye-history notes")}</CardContent></Card></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="flex justify-end"><Button disabled={saving}>{saving ? "Saving…" : submitLabel}</Button></div>
  </form>;
}
