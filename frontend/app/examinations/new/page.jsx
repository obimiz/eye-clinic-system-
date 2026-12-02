import { redirect } from "next/navigation";

export default async function EyeExaminationRoute({ searchParams }) {
  const params = await searchParams;
  redirect(`/diagnostics/new${params?.patient ? `?patient=${encodeURIComponent(params.patient)}` : ""}`);
}
