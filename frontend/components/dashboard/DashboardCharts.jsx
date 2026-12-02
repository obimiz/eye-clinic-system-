import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const day = (value) => new Intl.DateTimeFormat("en-NG", { weekday: "short" }).format(new Date(`${value}T12:00:00`));
const money = (value) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format((value || 0) / 100);

function MiniChart({ title, data = [], currency = false }) {
  const max = Math.max(...data.map((item) => item.value), 1);
  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex h-40 items-end gap-2 border-b border-zinc-200 pb-1.5">
          {data.map((item) => (
            <div
              key={item.date}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              title={`${day(item.date)}: ${currency ? money(item.value) : item.value}`}
            >
              <span className="truncate text-[10px] font-medium text-zinc-500">
                {currency && item.value ? money(item.value) : item.value}
              </span>
              <div
                className="animate-bar-grow w-full max-w-9 rounded-t-md bg-teal-600 transition-colors hover:bg-teal-500"
                style={{ height: `${Math.max((item.value / max) * 100, item.value ? 8 : 3)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          {data.map((item) => (
            <span key={item.date} className="min-w-0 flex-1 text-center text-[10px] text-zinc-500">
              {day(item.date)}
            </span>
          ))}
        </div>
        {!data.some((item) => item.value > 0) && (
          <p className="mt-3 text-center text-xs text-zinc-500">No activity recorded in this period.</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardCharts({ analytics }) {
  return (
    <section className="grid gap-4 xl:grid-cols-3">
      <MiniChart title="Appointments — Last 7 Days" data={analytics?.appointments} />
      <MiniChart title="Patient Visits — Last 7 Days" data={analytics?.visits} />
      <MiniChart title="Revenue — Last 7 Days" data={analytics?.revenue} currency />
    </section>
  );
}
