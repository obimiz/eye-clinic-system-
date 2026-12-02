export const formatMoney = (minor = 0, currency = "NGN") => {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 0,
    }).format((minor || 0) / 100);
  } catch {
    return `${currency || "NGN"} ${((minor || 0) / 100).toLocaleString("en-NG")}`;
  }
};

export const formatDate = (value) => {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-NG", { year: "numeric", month: "short", day: "numeric" });
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const getStatusBadgeStyle = (status, expired = false) => {
  if (expired) return "bg-amber-100 text-amber-900 border-amber-200";
  switch (String(status || "").toLowerCase()) {
    case "active":
    case "successful":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "trial":
    case "trialing":
      return "bg-sky-100 text-sky-800 border-sky-200";
    case "past_due":
    case "pending":
    case "warning":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "suspended":
    case "paused":
    case "failed":
    case "disabled":
    case "critical":
      return "bg-rose-100 text-rose-800 border-rose-200";
    case "cancelled":
    default:
      return "bg-zinc-100 text-zinc-700 border-zinc-200";
  }
};
