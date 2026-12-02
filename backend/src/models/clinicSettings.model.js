import mongoose from "mongoose";

const daySchema = new mongoose.Schema({ open: { type: Boolean, default: false }, intervals: [{ start: String, end: String }] }, { _id: false });
const defaults = {
  branding: { primaryColor: "#0f766e", secondaryColor: "#0f172a", logoUrl: "" },
  contact: { secondaryPhone: "", website: "", whatsapp: "", emergencyContact: "" },
  address: { line1: "", line2: "", city: "", state: "", country: "NG", postalCode: "" },
  workingHours: Object.fromEntries(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"].map(d => [d, { open: d !== "sunday", intervals: d === "saturday" ? [{ start: "09:00", end: "14:00" }] : d === "sunday" ? [] : [{ start: "08:00", end: "17:00" }] }])),
  appointments: { defaultDurationMinutes: 30, slotIntervalMinutes: 30, allowWalkIns: true, sameDayBooking: true, advanceBookingDays: 90, minBookingNoticeMinutes: 0, allowOutsideHours: false, reminderHours: 24 },
  billing: { currencyCode: "NGN", taxEnabled: false, taxName: "VAT", taxRate: 0, allowDiscounts: true, maxStaffDiscountPercent: 0, requireDiscountReason: false, invoiceFooter: "", paymentInstructions: "" },
  receipts: { showLogo: true, showAddress: true, showPhone: true, showEmail: true, showPatientId: true, showCashier: true, footerText: "Thank you for choosing our clinic.", paperFormat: "A4" },
  notifications: { appointmentReminders: true, followUpReminders: true, paymentReminders: true, lowStockAlerts: true, expiryAlerts: true, opticalReadyAlerts: true, appointmentReminderHours: 24, followUpReminderHours: 24 },
  preferences: { timezone: "Africa/Lagos", dateFormat: "DD/MM/YYYY", timeFormat: "12h" },
};
const schema = new mongoose.Schema({ organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, unique: true, index: true }, branding: { primaryColor: String, secondaryColor: String, logoUrl: String }, contact: { secondaryPhone: String, website: String, whatsapp: String, emergencyContact: String }, address: { line1: String, line2: String, city: String, state: String, country: String, postalCode: String }, workingHours: { type: Map, of: daySchema }, appointments: mongoose.Schema.Types.Mixed, billing: mongoose.Schema.Types.Mixed, receipts: mongoose.Schema.Types.Mixed, notifications: mongoose.Schema.Types.Mixed, preferences: mongoose.Schema.Types.Mixed }, { timestamps: true });
schema.statics.defaults = defaults;
export default mongoose.model("ClinicSettings", schema);
