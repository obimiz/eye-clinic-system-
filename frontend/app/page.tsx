import Link from "next/link";
import { Activity, CalendarDays, ClipboardPlus, ShieldCheck } from "lucide-react";

const features = [
  { Icon: CalendarDays, title: "Appointments", text: "Schedule-aware booking and live clinic queues" },
  { Icon: ClipboardPlus, title: "Clinical records", text: "Structured examinations, diagnostics and prescriptions" },
  { Icon: ShieldCheck, title: "Secure SaaS", text: "Isolated clinic workspaces, role permissions and audit history" },
  { Icon: Activity, title: "Operations", text: "Billing, stock, optical, insurance and reports" },
];

export default function Home() {
  return <main className="min-h-screen bg-slate-950 text-white"><section className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-20"><div className="mb-10 flex items-center gap-3 text-teal-300"><Activity className="size-8"/><span className="text-xl font-semibold">EyeClinic Cloud</span></div><div className="grid items-center gap-12 lg:grid-cols-2"><div><h1 className="text-5xl font-bold tracking-tight sm:text-6xl">Run your eye clinic from one secure cloud workspace.</h1><p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">Manage every branch, patient, appointment, consultation, optical order, invoice and follow-up while keeping each clinic organization isolated.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/signup" className="rounded-lg bg-teal-500 px-5 py-3 font-semibold">Start free trial</Link><Link href="/login" className="rounded-lg border border-slate-600 px-5 py-3 font-semibold">Staff sign in</Link><Link href="/portal/login" className="rounded-lg border border-slate-600 px-5 py-3 font-semibold">Patient portal</Link></div></div><div className="grid gap-4 sm:grid-cols-2">{features.map(({Icon,title,text})=><div key={title} className="rounded-xl border border-slate-700 bg-slate-900 p-5"><Icon className="mb-4 size-6 text-teal-400"/><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-slate-400">{text}</p></div>)}</div></div></section></main>;
}
