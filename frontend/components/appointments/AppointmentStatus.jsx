import { Badge } from "@/components/ui/badge";

const styles = { pending: "border-amber-200 bg-amber-50 text-amber-700", confirmed: "border-blue-200 bg-blue-50 text-blue-700", checked_in: "border-cyan-200 bg-cyan-50 text-cyan-700", in_triage: "border-violet-200 bg-violet-50 text-violet-700", in_consultation: "border-indigo-200 bg-indigo-50 text-indigo-700", completed: "border-emerald-200 bg-emerald-50 text-emerald-700", cancelled: "border-red-200 bg-red-50 text-red-700", no_show: "border-zinc-300 bg-zinc-100 text-zinc-700" };
export const label = value => value?.replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase()) || "Unknown";
export default function AppointmentStatus({ status }) { return <Badge variant="outline" className={styles[status]}>{label(status)}</Badge>; }
