const APPOINTMENT_TRANSITIONS = {
  pending: ["confirmed", "checked_in", "cancelled", "no_show"],
  confirmed: ["checked_in", "completed", "cancelled", "no_show"],
  checked_in: ["in_triage", "in_consultation", "cancelled"],
  in_triage: ["in_consultation", "cancelled"],
  in_consultation: ["completed", "cancelled"],
  completed: [], cancelled: [], no_show: [],
};
const canTransitionAppointment = (from, to) => APPOINTMENT_TRANSITIONS[from]?.includes(to) === true;
const calculateInvoice = (items, discount = 0) => {
  const normalized = items.map((item) => ({ ...item, quantity: Number(item.quantity) || 1, unitPrice: Number(item.unitPrice), total: (Number(item.quantity) || 1) * Number(item.unitPrice) }));
  if (normalized.some((item) => !item.description || !Number.isInteger(item.unitPrice) || item.unitPrice < 0)) throw new Error("Prices must be non-negative integer minor units");
  const subtotal = normalized.reduce((sum, item) => sum + item.total, 0);
  const safeDiscount = Number(discount);
  if (!Number.isInteger(safeDiscount) || safeDiscount < 0 || safeDiscount > subtotal) throw new Error("Discount must be an integer not exceeding subtotal");
  return { items: normalized, subtotal, discount: safeDiscount, total: subtotal - safeDiscount };
};
const stockDelta = (type, quantity) => {
  const amount = Number(quantity);
  if (!Number.isInteger(amount) || amount === 0) throw new Error("Quantity must be a non-zero integer");
  if (["dispense", "stock_out", "consumed", "expired", "damaged", "adjustment_out"].includes(type)) return -Math.abs(amount);
  if (["receipt", "return", "stock_in", "opening_stock", "adjustment_in"].includes(type)) return Math.abs(amount);
  if (type === "adjustment") return amount;
  throw new Error("Invalid stock movement type");
};
export { APPOINTMENT_TRANSITIONS, calculateInvoice, canTransitionAppointment, stockDelta };
