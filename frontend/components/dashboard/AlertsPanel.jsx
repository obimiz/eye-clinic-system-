import Link from "next/link";
import { AlertCircle, Bell, Boxes, CreditCard, UserRoundCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const icons = { waiting: UserRoundCheck, billing: CreditCard, inventory: Boxes, follow_up: Bell };
export default function AlertsPanel({ alerts = [] }) {
  return <Card className="bg-white"><CardHeader><CardTitle>Alerts & notifications</CardTitle></CardHeader><CardContent>{alerts.length ? <div className="space-y-2">{alerts.map((alert,index)=>{const Icon=icons[alert.type]||AlertCircle;return <Link key={`${alert.type}-${index}`} href={alert.href} className="flex gap-3 rounded-lg border p-3 hover:bg-zinc-50"><div className="mt-0.5 text-amber-600"><Icon className="size-4"/></div><div><p className="font-medium">{alert.title}</p><p className="mt-0.5 text-xs leading-5 text-zinc-500">{alert.detail}</p></div></Link>})}</div> : <div className="py-8 text-center text-sm text-zinc-500"><Bell className="mx-auto mb-2 size-6 text-zinc-400"/><p>No urgent alerts.</p></div>}</CardContent></Card>;
}
