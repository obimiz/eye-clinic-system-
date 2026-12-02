// ============================================================
// DASHBOARD STATS
// ============================================================
// Routes:
// GET /api/v1/dashboard/stats        ← all stats in one call
// GET /api/v1/dashboard/recent       ← recent activity
// ============================================================


import User from "../models/user.model.js";
import Patient from "../models/patient.model.js";
import Appointment from "../models/appointment.model.js";
import Prescription from "../models/prescription.model.js";
import Invoice from "../models/invoice.model.js";
import InventoryItem from "../models/inventory.model.js";
import Encounter from "../models/encounter.model.js";
import Branch from "../models/branch.model.js";
import Staff from "../models/staff.model.js";
import { getBranchFilter } from "../utils/requestHelpers.js";
import { hasPermission } from "../config/permissions.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const clinicDateKey = date => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date).filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const clinicDayRange = (date = new Date()) => {
  const start = new Date(`${clinicDateKey(date)}T00:00:00+01:00`);
  const end = new Date(start.getTime() + DAY_MS - 1);
  return { start, end };
};

const sevenDaySeries = (start, values = new Map()) => Array.from({ length: 7 }, (_, index) => {
  const date = new Date(start.getTime() + index * DAY_MS);
  const key = clinicDateKey(date);
  return { date: key, value: values.get(key) || 0 };
});

const getDashboardOverview = async (req, res) => {
  try {
    const can = permission => hasPermission(req.user, permission);
    const canPatients = can("patients.view") || can("patient.read");
    const canAppointments = can("appointments.view") || can("appointment.read");
    const canBilling = can("billing.invoices.view") || can("billing.read");
    const canInventory = can("inventory.view") || can("inventory.read");
    const canStaff = can("staff.view") || can("staff.read");
    const canClinical = can("consultations.view") || can("encounter.read");
    const scope = getBranchFilter(req);
    const now = new Date();
    const { start: startOfDay, end: endOfDay } = clinicDayRange(now);
    const startOfMonth = new Date(`${clinicDateKey(now).slice(0, 7)}-01T00:00:00+01:00`);
    const analyticsStart = new Date(startOfDay.getTime() - 6 * DAY_MS);
    const followUpEnd = new Date(endOfDay.getTime() + 7 * DAY_MS);
    const waitingStatuses = ["checked_in", "in_triage", "in_consultation"];

    const [
      totalPatients,
      newPatientsThisMonth,
      todaysAppointmentsCount,
      pendingToday,
      waitingToday,
      walkInsToday,
      activeStaff,
      doctors,
      todaysAppointments,
      recentPatients,
      outstanding,
      todayPayments,
      lowStockCount,
      followUps,
      appointmentTrend,
      visitTrend,
      revenueTrend,
      branch,
    ] = await Promise.all([
      Patient.countDocuments({ ...scope, isActive: true }),
      Patient.countDocuments({ ...scope, isActive: true, createdAt: { $gte: startOfMonth } }),
      Appointment.countDocuments({ ...scope, date: { $gte: startOfDay, $lte: endOfDay } }),
      Appointment.countDocuments({ ...scope, date: { $gte: startOfDay, $lte: endOfDay }, status: "pending" }),
      Appointment.countDocuments({ ...scope, date: { $gte: startOfDay, $lte: endOfDay }, status: { $in: waitingStatuses } }),
      Appointment.countDocuments({ ...scope, date: { $gte: startOfDay, $lte: endOfDay }, visitType: "walk_in" }),
      Promise.all([Staff.countDocuments({ ...scope, employmentStatus: "ACTIVE" }), User.countDocuments({ ...scope, isActive: true, staff: { $exists: false } })]).then(([staffCount, legacyUsers]) => staffCount + legacyUsers),
      User.countDocuments({ ...scope, isActive: true, role: { $in: ["doctor", "ophthalmologist", "optometrist"] } }),
      Appointment.find({ ...scope, date: { $gte: startOfDay, $lte: endOfDay } })
        .populate("patient", "firstName lastName")
        .populate("doctor", "firstName lastName")
        .select("date time type status")
        .sort({ time: 1 })
        .lean(),
      Patient.find({ ...scope, isActive: true }).select("firstName lastName phone createdAt").sort({ createdAt: -1 }).limit(5).lean(),
      Invoice.aggregate([
        { $match: { ...scope, status: { $in: ["unpaid", "part_paid"] }, balance: { $gt: 0 } } },
        { $group: { _id: null, balance: { $sum: "$balance" }, invoices: { $sum: 1 } } },
      ]),
      Invoice.aggregate([
        { $match: { ...scope, status: { $ne: "void" } } },
        { $unwind: "$payments" },
        { $match: { "payments.receivedAt": { $gte: startOfDay, $lte: endOfDay } } },
        { $group: { _id: null, amount: { $sum: "$payments.amount" } } },
      ]),
      InventoryItem.countDocuments({ ...scope, isActive: true, $expr: { $lte: ["$quantity", "$reorderLevel"] } }),
      Prescription.countDocuments({ ...scope, status: { $in: ["issued", "active"] }, followUpDate: { $gte: startOfDay, $lte: followUpEnd } }),
      Appointment.aggregate([
        { $match: { ...scope, date: { $gte: analyticsStart, $lte: endOfDay } } },
        { $group: { _id: { $dateToString: { date: "$date", format: "%Y-%m-%d", timezone: "Africa/Lagos" } }, value: { $sum: 1 } } },
      ]),
      Encounter.aggregate([
        { $match: { ...scope, createdAt: { $gte: analyticsStart, $lte: endOfDay } } },
        { $group: { _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: "Africa/Lagos" } }, value: { $sum: 1 } } },
      ]),
      Invoice.aggregate([
        { $match: { ...scope, status: { $ne: "void" } } },
        { $unwind: "$payments" },
        { $match: { "payments.receivedAt": { $gte: analyticsStart, $lte: endOfDay } } },
        { $group: { _id: { $dateToString: { date: "$payments.receivedAt", format: "%Y-%m-%d", timezone: "Africa/Lagos" } }, value: { $sum: "$payments.amount" } } },
      ]),
      req.user.branch ? Branch.findOne({ _id: req.user.branch, organization: req.user.organization }).select("name").lean() : null,
    ]);

    const alerts = [];
    if (waitingToday) alerts.push({ type: "waiting", title: "Patients waiting", detail: `${waitingToday} patient${waitingToday === 1 ? " is" : "s are"} currently in the clinic queue.`, href: "/appointments" });
    if (outstanding[0]?.invoices) alerts.push({ type: "billing", title: "Outstanding invoices", detail: `${outstanding[0].invoices} invoice${outstanding[0].invoices === 1 ? " has" : "s have"} an unpaid balance.`, href: "/billing" });
    if (lowStockCount) alerts.push({ type: "inventory", title: "Low inventory", detail: `${lowStockCount} stock item${lowStockCount === 1 ? " is" : "s are"} at or below reorder level.`, href: "/inventory" });
    if (followUps) alerts.push({ type: "follow_up", title: "Follow-ups due", detail: `${followUps} prescription follow-up${followUps === 1 ? " is" : "s are"} due within seven days.`, href: "/prescriptions" });

    const toMap = rows => new Map(rows.map(row => [row._id, row.value]));
    return res.json({
      clinic: { name: req.tenant?.name || "Clinic", branch: branch?.name || "All branches" },
      summary: {
        patients: canPatients ? { total: totalPatients, newThisMonth: newPatientsThisMonth } : null,
        appointments: canAppointments ? { today: todaysAppointmentsCount, pending: pendingToday, walkIns: walkInsToday, waiting: waitingToday } : null,
        revenue: canBilling ? { today: todayPayments[0]?.amount || 0, outstandingBalance: outstanding[0]?.balance || 0, unpaidInvoices: outstanding[0]?.invoices || 0 } : { today: 0, outstandingBalance: 0, unpaidInvoices: 0, restricted: true },
        staff: canStaff ? { active: activeStaff, doctors } : { active: 0, doctors: 0, restricted: true },
      },
      todaysAppointments: canAppointments ? todaysAppointments : [],
      recentPatients: canPatients ? recentPatients : [],
      alerts: alerts.filter(alert => alert.type !== "billing" || canBilling).filter(alert => alert.type !== "inventory" || canInventory).filter(alert => alert.type !== "follow_up" || canClinical),
      analytics: {
        appointments: canAppointments ? sevenDaySeries(analyticsStart, toMap(appointmentTrend)) : [],
        visits: canClinical ? sevenDaySeries(analyticsStart, toMap(visitTrend)) : [],
        revenue: canBilling ? sevenDaySeries(analyticsStart, toMap(revenueTrend)) : [],
      },
    });
  } catch (error) {
    console.error("Dashboard overview error:", error);
    return res.status(500).json({ message: "Unable to load dashboard overview." });
  }
};

// ─── Get Dashboard Stats ──────────────────────────────────────
// GET /api/v1/dashboard/stats
// Access: Protected (any logged in staff)
const getDashboardStats = async (req, res) => {
  try {
    const branchFilter = getBranchFilter(req);
    // ─── Date Helpers ───────────────────────────────────────
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
 
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
 
    // ─── Patient Stats ──────────────────────────────────────
    const totalPatients = await Patient.countDocuments({ isActive: true, ...branchFilter });
 
    const newPatientsThisMonth = await Patient.countDocuments({
      isActive: true,
      ...branchFilter,
      createdAt: { $gte: startOfMonth, $lt: endOfMonth },
    });
 
    // ─── Appointment Stats ──────────────────────────────────
    const todaysAppointments = await Appointment.countDocuments({
      ...branchFilter,
      date: { $gte: startOfDay, $lte: endOfDay },
    });
 
    const pendingAppointments = await Appointment.countDocuments({
      status: "pending",
      ...branchFilter,
    });
 
    const confirmedAppointments = await Appointment.countDocuments({
      status: "confirmed",
      ...branchFilter,
    });
 
    const completedAppointments = await Appointment.countDocuments({
      status: "completed",
      ...branchFilter,
    });
 
    const cancelledAppointments = await Appointment.countDocuments({
      status: "cancelled",
      ...branchFilter,
    });
 
    const appointmentsThisMonth = await Appointment.countDocuments({
      ...branchFilter,
      createdAt: { $gte: startOfMonth, $lt: endOfMonth },
    });
 
    // ─── Staff Stats ────────────────────────────────────────
    const [linkedStaffCount, legacyStaffCount] = await Promise.all([
      Staff.countDocuments({ employmentStatus: "ACTIVE", ...branchFilter }),
      User.countDocuments({ isActive: true, staff: { $exists: false }, ...branchFilter }),
    ]);
    const totalStaff = linkedStaffCount + legacyStaffCount;
 
    const activeDoctors = await User.countDocuments({
      role: { $in: ["doctor", "ophthalmologist", "optometrist"] },
      isActive: true,
      ...branchFilter,
    });
 
    const activeNurses = await User.countDocuments({
      role: "nurse",
      isActive: true,
      ...branchFilter,
    });
 
    const activeReceptionists = await User.countDocuments({
      role: "receptionist",
      isActive: true,
      ...branchFilter,
    });
 
    // ─── Prescription Stats ─────────────────────────────────
    const totalPrescriptions = await Prescription.countDocuments({
      status: { $in: ["issued", "active"] },
      ...branchFilter,
    });
 
    const prescriptionsThisMonth = await Prescription.countDocuments({
      ...branchFilter,
      status: { $in: ["issued", "active"] },
      createdAt: { $gte: startOfMonth, $lt: endOfMonth },
    });
 
    // ─── Response ───────────────────────────────────────────
    res.status(200).json({
      message: "Dashboard stats fetched successfully",
      stats: {
        patients: {
          total: totalPatients,
          newThisMonth: newPatientsThisMonth,
        },
        appointments: {
          today: todaysAppointments,
          pending: pendingAppointments,
          confirmed: confirmedAppointments,
          completed: completedAppointments,
          cancelled: cancelledAppointments,
          thisMonth: appointmentsThisMonth,
        },
        staff: {
          total: totalStaff,
          doctors: activeDoctors,
          nurses: activeNurses,
          receptionists: activeReceptionists,
        },
        prescriptions: {
          active: totalPrescriptions,
          thisMonth: prescriptionsThisMonth,
        },
      },
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Get Recent Activity ──────────────────────────────────────
// GET /api/v1/dashboard/recent
// Access: Protected (any logged in staff)
const getRecentActivity = async (req, res) => {
  try {
    const branchFilter = getBranchFilter(req);
    // Last 5 registered patients
    const recentPatients = await Patient.find({ isActive: true, ...branchFilter })
      .select("firstName lastName phone createdAt")
      .sort({ createdAt: -1 })
      .limit(5);
 
    // Last 5 appointments
    const recentAppointments = await Appointment.find(branchFilter)
      .populate("patient", "firstName lastName")
      .populate("doctor", "firstName lastName")
      .select("date time type status")
      .sort({ createdAt: -1 })
      .limit(5);
 
    // Last 5 prescriptions
    const recentPrescriptions = await Prescription.find({ ...branchFilter, status: { $in: ["issued", "active"] } })
      .populate("patient", "firstName lastName")
      .populate("doctor", "firstName lastName")
      .select("prescriptionType diagnosis status createdAt")
      .sort({ createdAt: -1 })
      .limit(5);
 
    // Today's appointments in full
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
 
    const todaysAppointments = await Appointment.find({
      ...branchFilter,
      date: { $gte: startOfDay, $lte: endOfDay },
    })
      .populate("patient", "firstName lastName phone")
      .populate("doctor", "firstName lastName specialization")
      .sort({ time: 1 });
 
    res.status(200).json({
      message: "Recent activity fetched successfully",
      recent: {
        patients: recentPatients,
        appointments: recentAppointments,
        prescriptions: recentPrescriptions,
        todaysAppointments,
      },
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};

export { getDashboardOverview, getDashboardStats, getRecentActivity };
