import EyeExamination from "../models/eyeExamination.model.js";
import EyeExaminationCounter from "../models/eyeExaminationCounter.model.js";
import Patient from "../models/patient.model.js";
import Encounter from "../models/encounter.model.js";
import Appointment from "../models/appointment.model.js";
import User from "../models/user.model.js";
import { escapeRegex, getBranchFilter, getPagination, isValidObjectId } from "../utils/requestHelpers.js";
import { writeAudit } from "../utils/audit.js";

const TYPES = ["comprehensive_eye_examination", "routine_refraction", "follow_up_eye_examination", "contact_lens_examination", "glaucoma_review", "cataract_review", "pediatric_eye_examination", "other"];
const statuses = ["draft", "in_progress", "completed", "cancelled", "amended"];
const populateExam = query => query.populate([
  { path: "patient", select: "medicalRecordNumber firstName middleName lastName dateOfBirth gender phone" },
  { path: "provider", select: "firstName lastName role specialization" },
  { path: "consultation", select: "consultationNumber status startedAt" },
  { path: "appointment", select: "appointmentNumber date time status" },
  { path: "createdBy updatedBy completedBy", select: "firstName lastName role" },
  { path: "amendments.author", select: "firstName lastName role" },
]);
const nextNumber = async organization => { const counter = await EyeExaminationCounter.findOneAndUpdate({ organization }, { $inc: { sequence: 1 } }, { new: true, upsert: true, setDefaultsOnInsert: true }); return `EXAM-${organization.toString().slice(-5).toUpperCase()}-${String(counter.sequence).padStart(6, "0")}`; };
const scope = req => getBranchFilter(req);
const verifyProvider = async req => User.findOne({ _id: req.user._id, isActive: true, role: { $in: ["doctor", "optometrist"] }, ...scope(req) });
const validate = body => {
  if (body.examinationType && !TYPES.includes(body.examinationType)) return "Unsupported examination type";
  if (body.status && !statuses.includes(body.status)) return "Invalid examination status";
  for (const side of ["od", "os"]) for (const section of ["refraction", "iop", "keratometry"]) {
    const value = body[section]?.[side];
    if (value?.axis !== undefined && (Number(value.axis) < 0 || Number(value.axis) > 180)) return "Eye axis must be between 0 and 180 degrees";
    if (value?.k1Axis !== undefined && (Number(value.k1Axis) < 0 || Number(value.k1Axis) > 180)) return "Keratometry axis must be between 0 and 180 degrees";
    if (value?.k2Axis !== undefined && (Number(value.k2Axis) < 0 || Number(value.k2Axis) > 180)) return "Keratometry axis must be between 0 and 180 degrees";
  }
  if (body.iop) for (const side of ["od", "os"]) if (body.iop[side]?.value !== undefined && (Number(body.iop[side].value) < 0 || Number(body.iop[side].value) > 200)) return "IOP must be between 0 and 200 mmHg";
  return null;
};
const allowedFields = ["examinationType", "visualAcuity", "refraction", "iop", "pupils", "extraocularMovements", "externalExam", "anteriorSegment", "posteriorSegment", "colourVision", "visualField", "keratometry", "additionalTests", "clinicalImpression", "recommendations", "notes"];
const dataFrom = body => Object.fromEntries(allowedFields.filter(field => body[field] !== undefined).map(field => [field, body[field]]));

const createEyeExamination = async (req, res) => {
  try {
    const { patient, consultation, appointment } = req.body;
    if (!isValidObjectId(patient)) return res.status(400).json({ message: "A valid patient is required" });
    if (consultation && !isValidObjectId(consultation)) return res.status(400).json({ message: "Invalid consultation ID" });
    if (appointment && !isValidObjectId(appointment)) return res.status(400).json({ message: "Invalid appointment ID" });
    const validationError = validate(req.body); if (validationError) return res.status(400).json({ message: validationError });
    const provider = await verifyProvider(req); if (!provider) return res.status(403).json({ message: "Only an authorized clinical provider can record eye examinations" });
    const patientRecord = await Patient.findOne({ _id: patient, isActive: true, ...scope(req) }).select("branch"); if (!patientRecord) return res.status(404).json({ message: "Patient not found" });
    let consultationRecord = null; let appointmentRecord = null;
    if (consultation) { consultationRecord = await Encounter.findOne({ _id: consultation, patient, ...scope(req) }); if (!consultationRecord) return res.status(404).json({ message: "Consultation not found for this patient" }); }
    if (appointment) { appointmentRecord = await Appointment.findOne({ _id: appointment, patient, ...scope(req) }); if (!appointmentRecord) return res.status(404).json({ message: "Appointment not found for this patient" }); }
    if (consultationRecord && await EyeExamination.exists({ consultation: consultationRecord._id, ...scope(req), status: { $ne: "cancelled" } })) return res.status(409).json({ message: "An eye examination already exists for this consultation" });
    const examination = await EyeExamination.create({ ...dataFrom(req.body), examinationNumber: await nextNumber(req.user.organization), patient, consultation: consultationRecord?._id, appointment: appointmentRecord?._id, provider: req.user._id, organization: req.user.organization, branch: patientRecord.branch || req.user.branch, status: req.body.saveAsDraft ? "draft" : "in_progress", startedAt: new Date(), createdBy: req.user._id, updatedBy: req.user._id });
    await writeAudit(req, "eye_examination.created", "EyeExamination", examination._id, { consultation: consultationRecord?._id }); await populateExam(examination);
    return res.status(201).json({ message: "Eye examination started", examination });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: "An eye examination already exists for this consultation" }); console.error("Eye examination creation failed", error); return res.status(500).json({ message: "Unable to start eye examination" }); }
};

const listEyeExaminations = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query); const filter = { ...scope(req) };
    if (req.query.status) filter.status = { $in: String(req.query.status).split(",") };
    if (req.query.providerId && isValidObjectId(req.query.providerId)) filter.provider = req.query.providerId;
    if (req.query.patientId && isValidObjectId(req.query.patientId)) filter.patient = req.query.patientId;
    if (req.query.examinationType && TYPES.includes(req.query.examinationType)) filter.examinationType = req.query.examinationType;
    if (req.query.from || req.query.to) { filter.createdAt = {}; if (req.query.from) filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000Z`); if (req.query.to) filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`); }
    if (req.query.search?.trim()) { const value = new RegExp(escapeRegex(req.query.search.trim()), "i"); const patients = await Patient.find({ ...scope(req), $or: [{ firstName: value }, { middleName: value }, { lastName: value }, { medicalRecordNumber: value }, { phone: value }] }).distinct("_id"); filter.$or = [{ examinationNumber: value }, { patient: { $in: patients } }, { clinicalImpression: value }, { "additionalTests.name": value }]; }
    const [examinations, total] = await Promise.all([populateExam(EyeExamination.find(filter)).sort({ createdAt: -1 }).skip(skip).limit(limit), EyeExamination.countDocuments(filter)]);
    return res.json({ examinations, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) { console.error("Eye examination list failed", error); return res.status(500).json({ message: "Unable to load eye examinations" }); }
};
const getPatientEyeExaminations = async (req, res) => { if (!isValidObjectId(req.params.patientId)) return res.status(400).json({ message: "Invalid patient ID" }); if (!await Patient.exists({ _id: req.params.patientId, ...scope(req) })) return res.status(404).json({ message: "Patient not found" }); req.query.patientId = req.params.patientId; return listEyeExaminations(req, res); };
const getConsultationEyeExamination = async (req, res) => { if (!isValidObjectId(req.params.consultationId)) return res.status(400).json({ message: "Invalid consultation ID" }); const examination = await populateExam(EyeExamination.findOne({ consultation: req.params.consultationId, ...scope(req) })); if (!examination) return res.status(404).json({ message: "Eye examination not found" }); return res.json({ examination }); };
const getEyeExamination = async (req, res) => { if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid eye examination ID" }); const examination = await populateExam(EyeExamination.findOne({ _id: req.params.id, ...scope(req) })); if (!examination) return res.status(404).json({ message: "Eye examination not found" }); return res.json({ examination }); };

const updateEyeExamination = async (req, res) => {
  try {
    const examination = await EyeExamination.findOne({ _id: req.params.id, ...scope(req) }); if (!examination) return res.status(404).json({ message: "Eye examination not found" });
    if (["completed", "cancelled", "amended"].includes(examination.status)) return res.status(409).json({ message: "Completed or cancelled examinations are locked. Record an addendum instead." });
    const validationError = validate(req.body); if (validationError) return res.status(400).json({ message: validationError }); Object.assign(examination, dataFrom(req.body), { updatedBy: req.user._id }); if (["draft", "in_progress"].includes(req.body.status)) examination.status = req.body.status; await examination.save(); await writeAudit(req, "eye_examination.updated", "EyeExamination", examination._id); await populateExam(examination); return res.json({ message: "Eye examination saved", examination });
  } catch (error) { console.error("Eye examination update failed", error); return res.status(500).json({ message: "Unable to save eye examination" }); }
};
const completeEyeExamination = async (req, res) => {
  try {
    const examination = await EyeExamination.findOne({ _id: req.params.id, ...scope(req) }); if (!examination) return res.status(404).json({ message: "Eye examination not found" }); if (["completed", "cancelled", "amended"].includes(examination.status)) return res.status(409).json({ message: "Eye examination is already closed" });
    const validationError = validate(req.body); if (validationError) return res.status(400).json({ message: validationError }); Object.assign(examination, dataFrom(req.body)); const hasFindings = examination.visualAcuity?.od?.unaided || examination.visualAcuity?.os?.unaided || examination.clinicalImpression || examination.anteriorSegment?.od || examination.anteriorSegment?.os || examination.posteriorSegment?.od || examination.posteriorSegment?.os; if (!hasFindings) return res.status(400).json({ message: "Record at least one examination finding before completing" }); examination.status = "completed"; examination.completedAt = new Date(); examination.completedBy = req.user._id; examination.updatedBy = req.user._id; await examination.save(); await writeAudit(req, "eye_examination.completed", "EyeExamination", examination._id); await populateExam(examination); return res.json({ message: "Eye examination completed", examination });
  } catch (error) { console.error("Eye examination completion failed", error); return res.status(500).json({ message: "Unable to complete eye examination" }); }
};
const cancelEyeExamination = async (req, res) => { const examination = await EyeExamination.findOne({ _id: req.params.id, ...scope(req) }); if (!examination) return res.status(404).json({ message: "Eye examination not found" }); if (["completed", "amended"].includes(examination.status)) return res.status(409).json({ message: "A completed examination cannot be cancelled" }); examination.status = "cancelled"; examination.updatedBy = req.user._id; await examination.save(); await writeAudit(req, "eye_examination.cancelled", "EyeExamination", examination._id); return res.json({ message: "Eye examination cancelled", examination }); };
const amendEyeExamination = async (req, res) => { const examination = await EyeExamination.findOne({ _id: req.params.id, ...scope(req) }); if (!examination) return res.status(404).json({ message: "Eye examination not found" }); if (!['completed', 'amended'].includes(examination.status) || !req.body.reason || !req.body.note) return res.status(400).json({ message: "A completed examination requires an addendum reason and note" }); examination.amendments.push({ author: req.user._id, reason: req.body.reason.trim(), changes: { note: req.body.note.trim() } }); examination.status = "amended"; examination.updatedBy = req.user._id; await examination.save(); await writeAudit(req, "eye_examination.amended", "EyeExamination", examination._id); return res.json({ message: "Examination addendum recorded", examination }); };

export { amendEyeExamination, cancelEyeExamination, completeEyeExamination, createEyeExamination, getConsultationEyeExamination, getEyeExamination, getPatientEyeExaminations, listEyeExaminations, updateEyeExamination };
