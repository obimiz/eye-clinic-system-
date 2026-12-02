import Appointment from "../models/appointment.model.js";
import ConsultationCounter from "../models/consultationCounter.model.js";
import Encounter from "../models/encounter.model.js";
import Patient from "../models/patient.model.js";
import User from "../models/user.model.js";
import { escapeRegex, getBranchFilter, getPagination, isValidObjectId } from "../utils/requestHelpers.js";
import { writeAudit } from "../utils/audit.js";
import { canTransitionAppointment } from "../utils/businessRules.js";

const editableFields = ["chiefComplaints", "presentingHistory", "historyReviewNotes", "clinicalNotes", "diagnoses", "diagnosisNotes", "treatment", "followUp", "presentingComplaint", "history", "ocularHistory", "medicalHistory", "familyOcularHistory", "currentMedications", "allergies", "diagnosis", "treatmentPlan", "followUpDate"];
const nurseFields = ["presentingComplaint", "history", "allergies", "vitals"];
const trim = value => typeof value === "string" ? value.trim() : value;
const patientSelect = "medicalRecordNumber firstName middleName lastName dateOfBirth gender phone medical eyeHistory allergies medicalHistory eyeCondition";
const populateConsultation = query => query.populate([
  { path: "patient", select: patientSelect }, { path: "appointment", select: "appointmentNumber date time type visitType status queue" }, { path: "clinician", select: "firstName lastName role specialization" }, { path: "createdBy updatedBy completedBy cancelledBy", select: "firstName lastName role" }, { path: "followUp.preferredProvider", select: "firstName lastName specialization" }, { path: "amendments.author", select: "firstName lastName role" },
]);

const nextConsultationNumber = async organization => {
  const counter = await ConsultationCounter.findOneAndUpdate({ organization }, { $inc: { sequence: 1 } }, { new: true, upsert: true, setDefaultsOnInsert: true });
  return `CONS-${organization.toString().slice(-5).toUpperCase()}-${String(counter.sequence).padStart(6, "0")}`;
};
const sanitize = (body, fields = editableFields) => Object.fromEntries(fields.filter(field => body[field] !== undefined).map(field => [field, body[field]]));
const validateClinicalPayload = body => {
  if (body.followUp?.required && !body.followUp.date && !trim(body.followUp.interval)) return "A follow-up date or interval is required when follow-up is enabled";
  if (body.followUp?.date) { const date = new Date(body.followUp.date); if (Number.isNaN(date.getTime())) return "Follow-up date is invalid"; if (date < new Date(new Date().setHours(0, 0, 0, 0))) return "Follow-up date cannot be in the past"; }
  if (body.chiefComplaints && (!Array.isArray(body.chiefComplaints) || body.chiefComplaints.some(item => !trim(item.complaint)))) return "Each chief complaint requires a description";
  if (body.diagnoses && (!Array.isArray(body.diagnoses) || body.diagnoses.some(item => !trim(item.diagnosis)))) return "Each diagnosis requires a description";
  return null;
};

const createEncounter = async (req, res) => {
  try {
    const { patient, appointment } = req.body;
    if (!isValidObjectId(patient) || (appointment && !isValidObjectId(appointment))) return res.status(400).json({ message: "Invalid patient or appointment ID" });
    const validationError = validateClinicalPayload(req.body); if (validationError) return res.status(400).json({ message: validationError });
    if (req.body.followUp?.preferredProvider && !await User.exists({ _id: req.body.followUp.preferredProvider, role: { $in: ["doctor", "ophthalmologist", "optometrist"] }, isActive: true, ...getBranchFilter(req) })) return res.status(404).json({ message: "Preferred follow-up provider not found" });
    const patientRecord = await Patient.findOne({ _id: patient, isActive: true, ...getBranchFilter(req) }).select("branch");
    if (!patientRecord) return res.status(404).json({ message: "Active patient not found" });
    let linkedAppointment = null;
    if (appointment) {
      linkedAppointment = await Appointment.findOne({ _id: appointment, patient, ...getBranchFilter(req) });
      if (!linkedAppointment) return res.status(404).json({ message: "Appointment not found for this patient" });
      if (req.user.role === "doctor" && linkedAppointment.doctor.toString() !== req.user._id.toString()) return res.status(403).json({ message: "You can only start consultations for your assigned appointments" });
      if (["completed", "cancelled", "no_show"].includes(linkedAppointment.status)) return res.status(409).json({ message: `A ${linkedAppointment.status} appointment cannot start a consultation` });
      if (await Encounter.exists({ appointment: linkedAppointment._id, ...getBranchFilter(req) })) return res.status(409).json({ message: "A consultation already exists for this appointment" });
    }
    const isNurse = req.user.role === "nurse";
    const data = sanitize(req.body, isNurse ? nurseFields : editableFields);
    const encounter = await Encounter.create({ ...data, consultationNumber: await nextConsultationNumber(req.user.organization), patient, appointment: linkedAppointment?._id, clinician: req.user._id, organization: req.user.organization, branch: patientRecord.branch || req.user.branch, visitType: linkedAppointment?.visitType || "unscheduled", status: isNurse ? "triage" : (req.body.saveAsDraft ? "draft" : "in_progress"), startedAt: new Date(), createdBy: req.user._id, updatedBy: req.user._id });
    if (linkedAppointment && !isNurse) {
      if (canTransitionAppointment(linkedAppointment.status, "in_consultation")) linkedAppointment.status = "in_consultation";
      linkedAppointment.consultationStartedAt ||= new Date();
      if (linkedAppointment.queue?.number) Object.assign(linkedAppointment.queue, { status: "in_consultation", startedAt: new Date(), updatedBy: req.user._id });
      await linkedAppointment.save();
    }
    await writeAudit(req, "consultation.created", "Encounter", encounter._id, { appointment: linkedAppointment?._id });
    await populateConsultation(encounter);
    return res.status(201).json({ message: "Consultation started", consultation: encounter, encounter });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A consultation already exists for this appointment" });
    console.error("Consultation creation failed", error); return res.status(500).json({ message: "Unable to start consultation" });
  }
};

const listEncounters = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query); const filter = { ...getBranchFilter(req), ...(req.user.role === "doctor" ? { clinician: req.user._id } : {}) };
    if (req.query.status) filter.status = { $in: String(req.query.status).split(",") };
    if (req.query.providerId && isValidObjectId(req.query.providerId)) filter.clinician = req.query.providerId;
    if (req.query.patientId && isValidObjectId(req.query.patientId)) filter.patient = req.query.patientId;
    if (req.query.from || req.query.to) { filter.createdAt = {}; if (req.query.from) filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000Z`); if (req.query.to) filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`); }
    if (req.query.followUpDue === "true") filter["followUp.required"] = true, filter["followUp.date"] = { $lte: new Date() };
    if (req.query.search?.trim()) { const value = new RegExp(escapeRegex(req.query.search.trim()), "i"); const patients = await Patient.find({ ...getBranchFilter(req), $or: [{ firstName: value }, { middleName: value }, { lastName: value }, { medicalRecordNumber: value }, { phone: value }] }).distinct("_id"); filter.$or = [{ consultationNumber: value }, { patient: { $in: patients } }, { "chiefComplaints.complaint": value }, { "diagnoses.diagnosis": value }, { presentingComplaint: value }, { diagnosis: value }]; }
    const [consultations, total] = await Promise.all([populateConsultation(Encounter.find(filter)).sort({ createdAt: -1 }).skip(skip).limit(limit), Encounter.countDocuments(filter)]);
    return res.json({ consultations, encounters: consultations, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) { console.error("Consultation list failed", error); return res.status(500).json({ message: "Unable to load consultations" }); }
};

const listPatientEncounters = async (req, res) => {
  if (!isValidObjectId(req.params.patientId)) return res.status(400).json({ message: "Invalid patient ID" });
  if (!await Patient.exists({ _id: req.params.patientId, ...getBranchFilter(req) })) return res.status(404).json({ message: "Patient not found" });
  req.query.patientId = req.params.patientId; return listEncounters(req, res);
};

const getEncounter = async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid consultation ID" });
  const consultation = await populateConsultation(Encounter.findOne({ _id: req.params.id, ...getBranchFilter(req), ...(req.user.role === "doctor" ? { clinician: req.user._id } : {}) }));
  if (!consultation) return res.status(404).json({ message: "Consultation not found" });
  return res.json({ consultation, encounter: consultation });
};

const updateEncounter = async (req, res) => {
  try {
    if (req.body.sign === true) return completeConsultation(req, res);
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid consultation ID" });
    const consultation = await Encounter.findOne({ _id: req.params.id, ...getBranchFilter(req), ...(req.user.role === "doctor" ? { clinician: req.user._id } : {}) });
    if (!consultation) return res.status(404).json({ message: "Consultation not found" });
    if (["completed", "cancelled", "amended"].includes(consultation.status) || consultation.signedAt) return res.status(409).json({ message: "Completed or cancelled consultations are locked. Record an addendum instead." });
    const validationError = validateClinicalPayload(req.body); if (validationError) return res.status(400).json({ message: validationError });
    if (req.body.followUp?.preferredProvider && !await User.exists({ _id: req.body.followUp.preferredProvider, role: { $in: ["doctor", "ophthalmologist", "optometrist"] }, isActive: true, ...getBranchFilter(req) })) return res.status(404).json({ message: "Preferred follow-up provider not found" });
    const fields = req.user.role === "nurse" ? nurseFields : editableFields;
    Object.assign(consultation, sanitize(req.body, fields), { updatedBy: req.user._id });
    if (req.user.role !== "nurse" && req.body.status && ["draft", "in_progress"].includes(req.body.status)) consultation.status = req.body.status;
    await consultation.save(); await writeAudit(req, "consultation.updated", "Encounter", consultation._id, { fields: fields.filter(field => req.body[field] !== undefined) }); await populateConsultation(consultation);
    return res.json({ message: "Consultation saved", consultation, encounter: consultation });
  } catch (error) { console.error("Consultation update failed", error); return res.status(500).json({ message: "Unable to save consultation" }); }
};

const completeConsultation = async (req, res) => {
  try {
    const consultation = await Encounter.findOne({ _id: req.params.id, ...getBranchFilter(req), ...(req.user.role === "doctor" ? { clinician: req.user._id } : {}) });
    if (!consultation) return res.status(404).json({ message: "Consultation not found" });
    if (["completed", "amended"].includes(consultation.status) || consultation.signedAt) return res.status(409).json({ message: "Consultation is already completed" });
    if (consultation.status === "cancelled") return res.status(409).json({ message: "A cancelled consultation cannot be completed" });
    if (req.body && Object.keys(req.body).length) { const validationError = validateClinicalPayload(req.body); if (validationError) return res.status(400).json({ message: validationError }); if (req.body.followUp?.preferredProvider && !await User.exists({ _id: req.body.followUp.preferredProvider, role: { $in: ["doctor", "ophthalmologist", "optometrist"] }, isActive: true, ...getBranchFilter(req) })) return res.status(404).json({ message: "Preferred follow-up provider not found" }); Object.assign(consultation, sanitize(req.body)); }
    const diagnoses = consultation.diagnoses?.length ? consultation.diagnoses : (consultation.diagnosis || []).map((diagnosis, index) => ({ diagnosis, type: index === 0 ? "primary" : "secondary" }));
    if (!consultation.chiefComplaints?.length && !trim(consultation.presentingComplaint)) return res.status(400).json({ message: "At least one chief complaint is required before completion" });
    if (!diagnoses.length) return res.status(400).json({ message: "At least one diagnosis is required before completion" });
    consultation.status = "completed"; consultation.completedAt = new Date(); consultation.completedBy = req.user._id; consultation.signedAt = new Date(); consultation.updatedBy = req.user._id;
    await consultation.save();
    if (consultation.appointment) { const appointment = await Appointment.findOne({ _id: consultation.appointment, ...getBranchFilter(req) }); if (appointment) { if (canTransitionAppointment(appointment.status, "completed")) appointment.status = "completed"; appointment.completedAt ||= new Date(); if (appointment.queue?.number) Object.assign(appointment.queue, { status: "completed", completedAt: new Date(), updatedBy: req.user._id }); await appointment.save(); } }
    await writeAudit(req, "consultation.completed", "Encounter", consultation._id); await populateConsultation(consultation);
    return res.json({ message: "Consultation completed and locked", consultation, encounter: consultation });
  } catch (error) { console.error("Consultation completion failed", error); return res.status(500).json({ message: "Unable to complete consultation" }); }
};

const cancelConsultation = async (req, res) => {
  const consultation = await Encounter.findOne({ _id: req.params.id, ...getBranchFilter(req), ...(req.user.role === "doctor" ? { clinician: req.user._id } : {}) });
  if (!consultation) return res.status(404).json({ message: "Consultation not found" });
  if (["completed", "amended"].includes(consultation.status) || consultation.signedAt) return res.status(409).json({ message: "A completed consultation cannot be cancelled" });
  if (consultation.status === "cancelled") return res.status(409).json({ message: "Consultation is already cancelled" });
  consultation.status = "cancelled"; consultation.cancelledAt = new Date(); consultation.cancelledBy = req.user._id; consultation.cancellationReason = trim(req.body.cancellationReason) || "No reason provided"; consultation.updatedBy = req.user._id; await consultation.save(); await writeAudit(req, "consultation.cancelled", "Encounter", consultation._id, { reason: consultation.cancellationReason });
  return res.json({ message: "Consultation cancelled", consultation });
};

const addAmendment = async (req, res) => {
  const consultation = await Encounter.findOne({ _id: req.params.id, ...getBranchFilter(req), ...(req.user.role === "doctor" ? { clinician: req.user._id } : {}) });
  if (!consultation) return res.status(404).json({ message: "Consultation not found" });
  if (!["completed", "amended"].includes(consultation.status) && !consultation.signedAt) return res.status(409).json({ message: "Save the active consultation normally; addenda are for completed records" });
  if (!trim(req.body.reason) || !trim(req.body.note)) return res.status(400).json({ message: "An addendum reason and note are required" });
  consultation.amendments.push({ author: req.user._id, reason: trim(req.body.reason), changes: { note: trim(req.body.note) } }); consultation.status = "amended"; consultation.updatedBy = req.user._id; await consultation.save(); await writeAudit(req, "consultation.amended", "Encounter", consultation._id, { reason: trim(req.body.reason) }); await populateConsultation(consultation);
  return res.json({ message: "Addendum recorded", consultation });
};

export { addAmendment, cancelConsultation, completeConsultation, createEncounter, getEncounter, listEncounters, listPatientEncounters, updateEncounter };
