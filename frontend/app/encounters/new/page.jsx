import { redirect } from "next/navigation";

export default async function LegacyEncounterRoute({ searchParams }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params?.patient) query.set("patientId", params.patient);
  if (params?.patientId) query.set("patientId", params.patientId);
  if (params?.appointment) query.set("appointment", params.appointment);
  redirect(`/consultations/new${query.size ? `?${query.toString()}` : ""}`);
}
