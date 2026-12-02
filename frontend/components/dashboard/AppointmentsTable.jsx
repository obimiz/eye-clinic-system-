import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_LABELS = {
  checked_in: "Checked-in",
  in_triage: "Waiting",
  in_consultation: "In progress",
  no_show: "No show",
};

const formatType = (value) =>
  value?.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase()) || "—";

export default function AppointmentsTable({ appointments = [] }) {
  return (
    <Card className="bg-white">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">Today&apos;s appointments</CardTitle>
        <Link href="/appointments" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline">
          View all <ArrowRight className="size-3.5" />
        </Link>
      </CardHeader>
      <CardContent>
        {appointments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                  <th className="pb-2.5 pr-3">Time</th>
                  <th className="pb-2.5 pr-3">Patient</th>
                  <th className="pb-2.5 pr-3">Provider</th>
                  <th className="pb-2.5 pr-3">Type</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {appointments.map((item) => (
                  <tr key={item._id} className="transition-colors hover:bg-zinc-50/70">
                    <td className="py-3 pr-3 font-medium text-zinc-900">{item.time}</td>
                    <td className="py-3 pr-3">
                      {item.patient?._id ? (
                        <Link href={`/patients/${item.patient._id}`} className="font-medium text-teal-700 hover:underline">
                          {item.patient.firstName} {item.patient.lastName}
                        </Link>
                      ) : (
                        "Unknown patient"
                      )}
                    </td>
                    <td className="py-3 pr-3 text-zinc-700">
                      {item.doctor ? `Dr. ${item.doctor.firstName} ${item.doctor.lastName}` : "Unassigned"}
                    </td>
                    <td className="py-3 pr-3 text-zinc-600">{formatType(item.type)}</td>
                    <td className="py-3">
                      <StatusBadge status={item.status} label={STATUS_LABELS[item.status] || formatType(item.status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="No appointments scheduled for today"
            description="Book an appointment or check in a walk-in patient to start today's clinic queue."
            actionLabel="Book appointment"
            actionHref="/appointments/new"
          />
        )}
      </CardContent>
    </Card>
  );
}
