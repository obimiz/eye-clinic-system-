import Appointment from "../models/appointment.model.js";
import AppointmentCounter from "../models/appointmentCounter.model.js";
import DoctorSchedule from "../models/doctorSchedule.model.js";
import Organization from "../models/organization.model.js";
import Patient from "../models/patient.model.js";
import User from "../models/user.model.js";
import { escapeRegex, getBranchFilter, getDayRange, getPagination, getZonedNow, isValidObjectId } from "../utils/requestHelpers.js";
import { writeAudit } from "../utils/audit.js";
import { canTransitionAppointment } from "../utils/businessRules.js";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TYPES = ["consultation", "eye_exam", "follow_up", "surgery", "glasses_fitting", "contact_lens", "emergency", "routine_eye_examination", "refraction", "contact_lens_review", "glaucoma_review", "cataract_review", "post_operative_review", "other"];
const VISIT_TYPES = ["scheduled", "walk_in"];
const ACTIVE_STATUSES = ["pending", "confirmed", "checked_in", "in_triage", "in_consultation"];
const QUEUE_TRANSITIONS = { waiting: ["called", "skipped", "cancelled"], called: ["waiting", "in_consultation", "skipped", "cancelled"], in_consultation: ["completed"], skipped: ["waiting", "cancelled"], completed: [], cancelled: [] };
const minutes = value => { const [hour, minute] = value.split(":").map(Number); return hour * 60 + minute; };
const timeFromMinutes = value => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
const dateKey = value => String(value).slice(0, 10);
const appointmentDate = value => new Date(`${dateKey(value)}T00:00:00.000Z`);
const clinicTimezone = req => req.tenant?.timezone || process.env.CLINIC_TIMEZONE || "Africa/Lagos";

const nextNumber = async ({ organization, branch = null, kind, date = "permanent" }) => {
  const counter = await AppointmentCounter.findOneAndUpdate({ organization, branch, kind, dateKey: date }, { $inc: { sequence: 1 } }, { new: true, upsert: true, setDefaultsOnInsert: true });
  return counter.sequence;
};
const publicAppointmentNumber = async req => {
  const sequence = await nextNumber({ organization: req.user.organization, kind: "appointment" });
  return `APT-${req.user.organization.toString().slice(-5).toUpperCase()}-${String(sequence).padStart(6, "0")}`;
};

const PROVIDER_ROLES = { $in: ["doctor", "ophthalmologist", "optometrist"] };
const getScopedProvider = (req, id) => User.findOne({ _id: id, role: PROVIDER_ROLES, isActive: true, ...getBranchFilter(req) });
const validateSchedule = async (req, doctor, date, time, excludeId) => {
  const schedule = await DoctorSchedule.findOne({ doctor, isActive: true, ...getBranchFilter(req) });
  if (!schedule) return { error: "Provider does not have an active schedule" };
  const key = dateKey(date);
  const parsedDate = appointmentDate(key);
  const dayName = parsedDate.toLocaleDateString("en-US", { weekday: "long", timeZone: clinicTimezone(req) }).toLowerCase();
  const day = schedule.availability?.[dayName];
  const isDayOff = schedule.daysOff.some(item => item.date && dateKey(item.date.toISOString()) === key);
  if (!day?.isAvailable || isDayOff || time < day.startTime || time >= day.endTime) return { error: "Provider is not available at the selected time" };
  if ((minutes(time) - minutes(day.startTime)) % schedule.slotDuration !== 0) return { error: `Appointment must align to ${schedule.slotDuration}-minute slots` };
  const endTime = timeFromMinutes(minutes(time) + schedule.slotDuration);
  if (endTime > day.endTime) return { error: "The selected slot extends beyond the provider's working hours" };
  const blocked = schedule.breaks?.some(item => item.day === dayName && time < item.endTime && endTime > item.startTime);
  if (blocked) return { error: "The selected time falls within a provider break" };
  const conflict = await Appointment.findOne({ ...(excludeId ? { _id: { $ne: excludeId } } : {}), ...getBranchFilter(req), doctor, date: parsedDate, status: { $in: ACTIVE_STATUSES }, $or: [{ time, endTime: { $exists: false } }, { time: { $lt: endTime }, endTime: { $gt: time } }] });
  if (conflict) return { error: "This time slot is no longer available. Please choose another." };
  return { schedule, parsedDate, endTime, durationMinutes: schedule.slotDuration };
};

const populateAppointment = query => query.populate([
  { path: "patient", select: "medicalRecordNumber firstName middleName lastName phone email" },
  { path: "doctor", select: "firstName lastName specialization department" },
  { path: "bookedBy checkedInBy cancelledBy noShowBy rescheduledBy", select: "firstName lastName role" },
]);

const bookAppointment = async (req, res) => {
  try {
    const { patient, doctor, date, time, type, reasonForVisit, notes, visitType = "scheduled" } = req.body;
    if (![patient, doctor, date, time, type].every(Boolean)) return res.status(400).json({ message: "Patient, provider, date, time and appointment type are required" });
    if (!isValidObjectId(patient) || !isValidObjectId(doctor)) return res.status(400).json({ message: "Invalid patient or provider ID format" });
    if (!TIME.test(time)) return res.status(400).json({ message: "Time must use 24-hour HH:mm format" });
    if (!TYPES.includes(type)) return res.status(400).json({ message: "Unsupported appointment type" });
    if (!VISIT_TYPES.includes(visitType)) return res.status(400).json({ message: "Visit type must be scheduled or walk-in" });
    const key = dateKey(date); const now = getZonedNow(clinicTimezone(req));
    if (key < now.date || (visitType === "scheduled" && key === now.date && time <= now.time)) return res.status(400).json({ message: "Appointment time must be in the future" });
    const [patientRecord, provider] = await Promise.all([Patient.findOne({ _id: patient, isActive: true, ...getBranchFilter(req) }), getScopedProvider(req, doctor)]);
    if (!patientRecord) return res.status(404).json({ message: "Patient not found" });
    if (!provider) return res.status(404).json({ message: "Active provider not found" });
    const availability = await validateSchedule(req, doctor, key, time);
    if (availability.error && type !== "emergency") return res.status(409).json({ message: availability.error });
    const durationMinutes = availability.durationMinutes || 30;
    const endTime = availability.endTime || timeFromMinutes(minutes(time) + durationMinutes);
    const appointment = await Appointment.create({ appointmentNumber: await publicAppointmentNumber(req), patient, doctor, date: availability.parsedDate || appointmentDate(key), time, endTime, durationMinutes, type, visitType, reasonForVisit, notes, bookedBy: req.user._id, organization: req.user.organization, branch: patientRecord.branch || req.user.branch });
    await writeAudit(req, "appointment.created", "Appointment", appointment._id, { visitType });
    await populateAppointment(appointment);
    return res.status(201).json({ message: visitType === "walk_in" ? "Walk-in created successfully" : "Appointment booked successfully", appointment });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "This time slot is no longer available. Please choose another." });
    console.error("Appointment booking failed", error); return res.status(500).json({ message: "Unable to book appointment" });
  }
};

const getAllAppointments = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query); const filter = { ...getBranchFilter(req) };
    if (req.query.status) filter.status = { $in: String(req.query.status).split(",").filter(Boolean) };
    if (req.query.providerId && isValidObjectId(req.query.providerId)) filter.doctor = req.query.providerId;
    if (req.query.patientId && isValidObjectId(req.query.patientId)) filter.patient = req.query.patientId;
    if (VISIT_TYPES.includes(req.query.visitType)) filter.visitType = req.query.visitType;
    if (TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (req.query.date) { const range = getDayRange(req.query.date); if (!range) return res.status(400).json({ message: "Invalid appointment date" }); filter.date = { $gte: range.start, $lte: range.end }; }
    else if (req.query.from || req.query.to) { filter.date = {}; if (req.query.from) filter.date.$gte = appointmentDate(req.query.from); if (req.query.to) filter.date.$lte = new Date(`${dateKey(req.query.to)}T23:59:59.999Z`); }
    if (req.query.search?.trim()) {
      const value = new RegExp(escapeRegex(req.query.search.trim()), "i");
      const [patients, providers] = await Promise.all([Patient.find({ ...getBranchFilter(req), $or: [{ firstName: value }, { middleName: value }, { lastName: value }, { phone: value }, { medicalRecordNumber: value }] }).distinct("_id"), User.find({ ...getBranchFilter(req), role: PROVIDER_ROLES, $or: [{ firstName: value }, { lastName: value }] }).distinct("_id")]);
      filter.$or = [{ appointmentNumber: value }, { patient: { $in: patients } }, { doctor: { $in: providers } }, { reasonForVisit: value }];
    }
    const [appointments, total] = await Promise.all([populateAppointment(Appointment.find(filter)).sort({ date: 1, time: 1 }).skip(skip).limit(limit), Appointment.countDocuments(filter)]);
    return res.json({ appointments, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) { console.error("Appointment list failed", error); return res.status(500).json({ message: "Unable to load appointments" }); }
};

const getSingleAppointment = async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid appointment ID format" });
  const appointment = await populateAppointment(Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req) }));
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });
  return res.json({ appointment });
};

const updateAppointmentStatus = async (req, res) => {
  const { status, notes } = req.body;
  if (!["confirmed", "checked_in", "in_triage", "in_consultation", "completed", "no_show"].includes(status)) return res.status(400).json({ message: "Invalid appointment status" });
  if (status === "checked_in") return checkInAppointment(req, res);
  if (status === "no_show") return markNoShow(req, res);
  const appointment = await Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req) });
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });
  if (!canTransitionAppointment(appointment.status, status)) return res.status(409).json({ message: `Appointment cannot move from ${appointment.status} to ${status}` });
  appointment.status = status;
  const timestamps = { in_triage: "triageStartedAt", in_consultation: "consultationStartedAt", completed: "completedAt" };
  if (timestamps[status] && !appointment[timestamps[status]]) appointment[timestamps[status]] = new Date();
  if (notes !== undefined && ["admin", "doctor"].includes(req.user.role)) appointment.notes = notes;
  if (appointment.queue?.number) { if (status === "in_consultation") Object.assign(appointment.queue, { status: "in_consultation", startedAt: new Date(), updatedBy: req.user._id }); if (status === "completed") Object.assign(appointment.queue, { status: "completed", completedAt: new Date(), updatedBy: req.user._id }); }
  await appointment.save(); await writeAudit(req, "appointment.status_changed", "Appointment", appointment._id, { status }); await populateAppointment(appointment);
  return res.json({ message: `Appointment updated to ${status.replaceAll("_", " ")}`, appointment });
};

const checkInAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req) });
    if (!appointment) return res.status(404).json({ message: "Appointment not found" });
    if (appointment.queue?.number) return res.status(409).json({ message: "Patient is already checked in" });
    if (!canTransitionAppointment(appointment.status, "checked_in")) return res.status(409).json({ message: `A ${appointment.status} appointment cannot be checked in` });
    const now = getZonedNow(clinicTimezone(req));
    const number = await nextNumber({ organization: req.user.organization, branch: appointment.branch || req.user.branch || null, kind: "queue", date: now.date });
    appointment.status = "checked_in"; appointment.checkedInAt = new Date(); appointment.checkedInBy = req.user._id;
    appointment.queue = { number, dateKey: now.date, status: "waiting", priority: "normal", joinedAt: new Date(), updatedBy: req.user._id };
    await appointment.save(); await writeAudit(req, "appointment.checked_in", "Appointment", appointment._id, { queueNumber: number }); await populateAppointment(appointment);
    return res.json({ message: `Patient checked in as queue ${String(number).padStart(3, "0")}`, appointment });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: "Unable to assign queue number; please retry" }); console.error("Check-in failed", error); return res.status(500).json({ message: "Unable to check in patient" }); }
};

const rescheduleAppointment = async (req, res) => {
  try {
    const { date, time, doctor, reason } = req.body;
    if (!date || !time || !TIME.test(time)) return res.status(400).json({ message: "A valid date and 24-hour time are required" });
    const appointment = await Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req) });
    if (!appointment) return res.status(404).json({ message: "Appointment not found" });
    if (["completed", "cancelled", "no_show"].includes(appointment.status)) return res.status(409).json({ message: `A ${appointment.status} appointment cannot be rescheduled` });
    const providerId = doctor || appointment.doctor;
    if (!await getScopedProvider(req, providerId)) return res.status(404).json({ message: "Active provider not found" });
    const now = getZonedNow(clinicTimezone(req)); const key = dateKey(date);
    if (key < now.date || (key === now.date && time <= now.time)) return res.status(400).json({ message: "Appointment time must be in the future" });
    const availability = await validateSchedule(req, providerId, key, time, appointment._id);
    if (availability.error && appointment.type !== "emergency") return res.status(409).json({ message: availability.error });
    appointment.rescheduleHistory.push({ previousDate: appointment.date, previousTime: appointment.time, previousEndTime: appointment.endTime, previousDoctor: appointment.doctor, reason, changedBy: req.user._id });
    Object.assign(appointment, { doctor: providerId, date: availability.parsedDate || appointmentDate(key), time, endTime: availability.endTime || timeFromMinutes(minutes(time) + appointment.durationMinutes), durationMinutes: availability.durationMinutes || appointment.durationMinutes, status: "confirmed", rescheduledAt: new Date(), rescheduledBy: req.user._id });
    await appointment.save(); await writeAudit(req, "appointment.rescheduled", "Appointment", appointment._id, { date: key, time, reason }); await populateAppointment(appointment);
    return res.json({ message: "Appointment rescheduled successfully", appointment });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: "This time slot is no longer available. Please choose another." }); console.error("Reschedule failed", error); return res.status(500).json({ message: "Unable to reschedule appointment" }); }
};

const cancelAppointment = async (req, res) => {
  const appointment = await Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req) });
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });
  if (["cancelled", "completed"].includes(appointment.status)) return res.status(409).json({ message: appointment.status === "cancelled" ? "This appointment has already been cancelled" : "A completed appointment cannot be cancelled" });
  appointment.status = "cancelled"; appointment.cancelledAt = new Date(); appointment.cancelledBy = req.user._id; appointment.cancellationReason = req.body.cancellationReason?.trim() || "No reason provided";
  if (appointment.queue?.number) Object.assign(appointment.queue, { status: "cancelled", updatedBy: req.user._id });
  await appointment.save(); await writeAudit(req, "appointment.cancelled", "Appointment", appointment._id, { reason: appointment.cancellationReason }); await populateAppointment(appointment);
  return res.json({ message: "Appointment cancelled successfully", appointment });
};

const markNoShow = async (req, res) => {
  const appointment = await Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req) });
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });
  if (!canTransitionAppointment(appointment.status, "no_show")) return res.status(409).json({ message: `A ${appointment.status} appointment cannot be marked no-show` });
  appointment.status = "no_show"; appointment.noShowAt = new Date(); appointment.noShowBy = req.user._id; await appointment.save(); await writeAudit(req, "appointment.no_show", "Appointment", appointment._id); await populateAppointment(appointment);
  return res.json({ message: "Appointment marked as no-show", appointment });
};

const getAvailability = async (req, res) => {
  const { providerId, date } = req.query;
  if (!isValidObjectId(providerId) || !date) return res.status(400).json({ message: "Provider and date are required" });
  if (!await getScopedProvider(req, providerId)) return res.status(404).json({ message: "Provider not found" });
  const schedule = await DoctorSchedule.findOne({ doctor: providerId, isActive: true, ...getBranchFilter(req) });
  if (!schedule) return res.json({ slots: [], message: "Provider has no active schedule" });
  const key = dateKey(date); const parsed = appointmentDate(key); const dayName = parsed.toLocaleDateString("en-US", { weekday: "long", timeZone: clinicTimezone(req) }).toLowerCase(); const day = schedule.availability?.[dayName];
  if (!day?.isAvailable || schedule.daysOff.some(item => item.date && dateKey(item.date.toISOString()) === key)) return res.json({ slots: [] });
  const appointments = await Appointment.find({ ...getBranchFilter(req), doctor: providerId, date: parsed, status: { $in: ACTIVE_STATUSES } }).select("time endTime").lean(); const now = getZonedNow(clinicTimezone(req)); const slots = [];
  for (let value = minutes(day.startTime); value + schedule.slotDuration <= minutes(day.endTime); value += schedule.slotDuration) { const time = timeFromMinutes(value), endTime = timeFromMinutes(value + schedule.slotDuration); const blocked = schedule.breaks?.some(item => item.day === dayName && time < item.endTime && endTime > item.startTime); const occupied = appointments.some(item => time < (item.endTime || timeFromMinutes(minutes(item.time) + schedule.slotDuration)) && endTime > item.time); if (!blocked && !occupied && !(key === now.date && time <= now.time)) slots.push({ time, endTime }); }
  return res.json({ date: key, slotDuration: schedule.slotDuration, slots });
};

const getQueue = async (req, res) => {
  const key = req.query.date || getZonedNow(clinicTimezone(req)).date; const filter = { ...getBranchFilter(req), "queue.dateKey": key };
  if (req.query.status) filter["queue.status"] = req.query.status;
  const queue = await populateAppointment(Appointment.find(filter)).sort({ "queue.number": 1 });
  return res.json({ date: key, queue });
};

const updateQueueStatus = async (req, res) => {
  const { status, priority } = req.body; const appointment = await Appointment.findOne({ _id: req.params.id, ...getBranchFilter(req), "queue.number": { $exists: true } });
  if (!appointment) return res.status(404).json({ message: "Queue entry not found" });
  if (priority && ["normal", "priority"].includes(priority)) appointment.queue.priority = priority;
  if (status) { if (!QUEUE_TRANSITIONS[appointment.queue.status]?.includes(status)) return res.status(409).json({ message: `Queue cannot move from ${appointment.queue.status} to ${status}` }); appointment.queue.status = status; const fields = { called: "calledAt", in_consultation: "startedAt", completed: "completedAt" }; if (fields[status]) appointment.queue[fields[status]] = new Date(); if (status === "in_consultation" && canTransitionAppointment(appointment.status, "in_consultation")) { appointment.status = "in_consultation"; appointment.consultationStartedAt = new Date(); } if (status === "completed" && canTransitionAppointment(appointment.status, "completed")) { appointment.status = "completed"; appointment.completedAt = new Date(); } }
  appointment.queue.updatedBy = req.user._id; await appointment.save(); await writeAudit(req, "queue.updated", "Appointment", appointment._id, { status, priority }); await populateAppointment(appointment); return res.json({ message: "Queue updated successfully", appointment });
};

const getAppointmentsByDoctor = async (req, res) => { req.query.providerId = req.params.id; return getAllAppointments(req, res); };
const getTodayAppointments = async (req, res) => { req.query.date = getZonedNow(clinicTimezone(req)).date; return getAllAppointments(req, res); };

export { bookAppointment, cancelAppointment, checkInAppointment, getAllAppointments, getAppointmentsByDoctor, getAvailability, getQueue, getSingleAppointment, getTodayAppointments, markNoShow, rescheduleAppointment, updateAppointmentStatus, updateQueueStatus };
