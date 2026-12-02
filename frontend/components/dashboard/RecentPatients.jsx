import Link from "next/link";
import { ArrowRight, UserRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const date = value => new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
export default function RecentPatients({ patients = [] }) {
  return <Card className="bg-white"><CardHeader className="flex grid-cols-[1fr_auto] items-center"><CardTitle>Recent patients</CardTitle><Link href="/patients" className="flex items-center gap-1 text-sm font-medium text-teal-700">View all <ArrowRight className="size-4"/></Link></CardHeader><CardContent>{patients.length ? <div className="divide-y">{patients.map(patient=><div key={patient._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><div className="flex size-9 items-center justify-center rounded-full bg-teal-50 text-teal-700"><UserRound className="size-4"/></div><div className="min-w-0 flex-1"><p className="truncate font-medium">{patient.firstName} {patient.lastName}</p><p className="text-xs text-zinc-500">{patient.phone}</p></div><time className="text-xs text-zinc-500">{date(patient.createdAt)}</time></div>)}</div> : <div className="py-8 text-center"><p className="font-medium text-zinc-700">No patients registered yet.</p><Link href="/patients/new" className="mt-2 inline-block text-sm text-teal-700">Add your first patient</Link></div>}</CardContent></Card>;
}
