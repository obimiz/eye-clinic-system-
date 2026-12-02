import { Card, CardContent } from "@/components/ui/card";

const TONES = {
  teal: "bg-teal-50 text-teal-700 ring-1 ring-teal-200/60",
  blue: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/60",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/60",
  violet: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/60",
  rose: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/60",
  emerald: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60",
};

export default function StatCard({ title, value, detail, icon: Icon, tone = "teal" }) {
  return (
    <Card className="bg-white transition-all duration-150 hover:border-zinc-300 hover:shadow-sm">
      <CardContent className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-zinc-950">{value}</p>
          {detail && <p className="mt-1 text-xs text-zinc-500">{detail}</p>}
        </div>
        {Icon && (
          <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TONES[tone] || TONES.teal}`}>
            <Icon className="size-5" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
