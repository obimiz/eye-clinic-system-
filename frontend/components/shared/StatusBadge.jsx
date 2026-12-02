"use client";

const STATUS_MAP = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  successful: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  issued: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ready: "bg-emerald-50 text-emerald-700 border-emerald-200",
  in_stock: "bg-emerald-50 text-emerald-700 border-emerald-200",
  trial: "bg-sky-50 text-sky-700 border-sky-200",
  trialing: "bg-sky-50 text-sky-700 border-sky-200",
  confirmed: "bg-sky-50 text-sky-700 border-sky-200",
  in_consultation: "bg-indigo-50 text-indigo-700 border-indigo-200",
  in_progress: "bg-indigo-50 text-indigo-700 border-indigo-200",
  processing: "bg-indigo-50 text-indigo-700 border-indigo-200",
  checked_in: "bg-violet-50 text-violet-700 border-violet-200",
  in_triage: "bg-cyan-50 text-cyan-700 border-cyan-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  part_paid: "bg-amber-50 text-amber-800 border-amber-200",
  past_due: "bg-amber-50 text-amber-800 border-amber-200",
  low_stock: "bg-amber-50 text-amber-800 border-amber-200",
  expiring_soon: "bg-amber-50 text-amber-800 border-amber-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  draft: "bg-zinc-100 text-zinc-700 border-zinc-200",
  unpaid: "bg-rose-50 text-rose-700 border-rose-200",
  suspended: "bg-rose-50 text-rose-700 border-rose-200",
  paused: "bg-rose-50 text-rose-700 border-rose-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  disabled: "bg-rose-50 text-rose-700 border-rose-200",
  out_of_stock: "bg-rose-50 text-rose-700 border-rose-200",
  expired: "bg-rose-50 text-rose-700 border-rose-200",
  critical: "bg-rose-50 text-rose-700 border-rose-200",
  voided: "bg-zinc-100 text-zinc-600 border-zinc-200",
  cancelled: "bg-zinc-100 text-zinc-600 border-zinc-200",
  archived: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

const humanize = (value) =>
  String(value || "—")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function StatusBadge({ status, label, className = "" }) {
  const key = String(status || "").toLowerCase();
  const style = STATUS_MAP[key] || "bg-zinc-100 text-zinc-700 border-zinc-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors ${style} ${className}`}
    >
      {label || humanize(status)}
    </span>
  );
}
