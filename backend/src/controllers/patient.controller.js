import Patient from "../models/patient.model.js";
import PatientCounter from "../models/patientCounter.model.js";
import Encounter from "../models/encounter.model.js";
import EyeExamination from "../models/eyeExamination.model.js";
import Prescription from "../models/prescription.model.js";
import Organization from "../models/organization.model.js";
import { escapeRegex, getBranchFilter, getPagination, isValidObjectId } from "../utils/requestHelpers.js";
import { writeAudit } from "../utils/audit.js";
import { hasPermission } from "../config/permissions.js";

const demographicFields = "medicalRecordNumber firstName middleName lastName email phone alternatePhone dateOfBirth gender maritalStatus occupation address emergencyContact createdAt updatedAt isActive status archivedAt";
const phonePattern = /^[+\d][\d\s()-]{6,24}$/;
const emailPattern = /^\S+@\S+\.\S+$/;
const cleanText = (value) => typeof value === "string" ? value.trim() : value;
const cleanList = (value) => Array.isArray(value) ? value.map(cleanText).filter(Boolean).slice(0, 50) : [];

const validatePayload = (body, partial = false) => {
  const required = ["firstName", "lastName", "phone", "dateOfBirth", "gender"];
  if (!partial && required.some((field) => !cleanText(body[field]))) return "First name, last name, phone, date of birth and gender are required";
  if (body.email && !emailPattern.test(body.email)) return "Please enter a valid email address";
  if (body.phone && !phonePattern.test(body.phone)) return "Please enter a valid phone number";
  if (body.alternatePhone && !phonePattern.test(body.alternatePhone)) return "Please enter a valid alternate phone number";
  if (body.emergencyContact?.phone && !phonePattern.test(body.emergencyContact.phone)) return "Please enter a valid emergency contact phone number";
  if (body.dateOfBirth) {
    const birthDate = new Date(body.dateOfBirth);
    if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return "Date of birth must be a valid date that is not in the future";
  }
  return null;
};

const buildData = (body) => {
  const data = {};
  for (const field of ["firstName", "middleName", "lastName", "phone", "alternatePhone", "email", "dateOfBirth", "gender", "maritalStatus", "occupation", "address", "emergencyContact", "bloodGroup", "medicalHistory", "eyeCondition", "lastEyeExam"]) {
    if (body[field] !== undefined) data[field] = typeof body[field] === "string" ? cleanText(body[field]) || undefined : body[field];
  }
  if (body.email !== undefined) data.email = cleanText(body.email)?.toLowerCase() || undefined;
  if (body.allergies !== undefined) data.allergies = cleanList(body.allergies);
  if (body.medical !== undefined) data.medical = { ...body.medical, conditions: cleanList(body.medical.conditions), currentMedications: cleanList(body.medical.currentMedications), drugAllergies: cleanList(body.medical.drugAllergies), previousSurgeries: cleanList(body.medical.previousSurgeries) };
  if (body.eyeHistory !== undefined) data.eyeHistory = { ...body.eyeHistory, previousConditions: cleanList(body.eyeHistory.previousConditions), ophthalmicMedications: cleanList(body.eyeHistory.ophthalmicMedications), wearsGlasses: Boolean(body.eyeHistory.wearsGlasses), contactLensUse: Boolean(body.eyeHistory.contactLensUse) };
  return data;
};

const findDuplicates = async (req, body, excludeId) => {
  const signals = [];
  if (body.phone) signals.push({ phone: cleanText(body.phone) });
  if (body.email) signals.push({ email: cleanText(body.email).toLowerCase() });
  if (body.firstName && body.lastName && body.dateOfBirth) signals.push({ firstName: new RegExp(`^${escapeRegex(cleanText(body.firstName))}$`, "i"), lastName: new RegExp(`^${escapeRegex(cleanText(body.lastName))}$`, "i"), dateOfBirth: new Date(body.dateOfBirth) });
  if (!signals.length) return [];
  const filter = { ...getBranchFilter(req), $or: signals };
  if (excludeId) filter._id = { $ne: excludeId };
  return Patient.find(filter).select("medicalRecordNumber firstName middleName lastName phone email dateOfBirth status isActive").limit(5).lean();
};

const nextPatientNumber = async (organization) => {
  const counter = await PatientCounter.findOneAndUpdate({ organization }, { $inc: { sequence: 1 } }, { new: true, upsert: true, setDefaultsOnInsert: true });
  const tenant = organization.toString().slice(-6).toUpperCase();
  return `PT-${tenant}-${String(counter.sequence).padStart(6, "0")}`;
};

const registerPatient = async (req, res) => {
  try {
    const validationError = validatePayload(req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    const organization = await Organization.findById(req.user.organization).select("limits.monthlyPatients");
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const registrations = await Patient.countDocuments({ organization: req.user.organization, createdAt: { $gte: monthStart } });
    if (organization && registrations >= organization.limits.monthlyPatients) return res.status(409).json({ message: "Your monthly patient registration limit has been reached" });
    const duplicates = await findDuplicates(req, req.body);
    if (duplicates.length && req.body.confirmDuplicate !== true) return res.status(409).json({ code: "POSSIBLE_DUPLICATE", message: "A patient with similar details already exists. Review the matching record before continuing.", duplicates });
    const patient = await Patient.create({ ...buildData(req.body), medicalRecordNumber: await nextPatientNumber(req.user.organization), registeredBy: req.user._id, lastUpdatedBy: req.user._id, organization: req.user.organization, branch: req.user.branch, status: "active", isActive: true });
    await writeAudit(req, "patient.created", "Patient", patient._id);
    return res.status(201).json({ message: "Patient registered successfully", patient });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A patient with this email or patient number already exists" });
    console.error("Patient registration failed", error);
    return res.status(500).json({ message: "Unable to register patient" });
  }
};

const getAllPatients = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const filter = { ...getBranchFilter(req) };
    const status = ["active", "archived", "all"].includes(req.query.status) ? req.query.status : "active";
    if (status === "active") filter.isActive = true;
    if (status === "archived") filter.isActive = false;
    if (["male", "female", "other"].includes(req.query.gender)) filter.gender = req.query.gender;
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
      if (req.query.to) filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
    }
    if (req.query.search?.trim()) {
      const value = escapeRegex(req.query.search.trim());
      filter.$or = ["firstName", "middleName", "lastName", "phone", "email", "medicalRecordNumber"].map((field) => ({ [field]: { $regex: value, $options: "i" } }));
    }
    const [patients, total] = await Promise.all([
      Patient.find(filter).select(hasPermission(req.user, "patient.clinical.read") ? "" : demographicFields).populate("registeredBy", "firstName lastName role").sort({ createdAt: -1 }).skip(skip).limit(limit).lean({ virtuals: true }),
      Patient.countDocuments(filter),
    ]);
    const ids = patients.map((patient) => patient._id);
    const visits = ids.length ? await Encounter.aggregate([{ $match: { patient: { $in: ids }, ...getBranchFilter(req) } }, { $group: { _id: "$patient", lastVisit: { $max: "$createdAt" } } }]) : [];
    const lastVisit = new Map(visits.map((visit) => [visit._id.toString(), visit.lastVisit]));
    return res.json({ message: "Patients fetched successfully", total, page, limit, pages: Math.ceil(total / limit), patients: patients.map((patient) => ({ ...patient, lastVisit: lastVisit.get(patient._id.toString()) || null })) });
  } catch (error) {
    console.error("Patient list failed", error);
    return res.status(500).json({ message: "Unable to load patients" });
  }
};

const getSinglePatient = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid patient ID format" });
    const patient = await Patient.findOne({ _id: req.params.id, ...getBranchFilter(req) }).select(hasPermission(req.user, "patient.clinical.read") ? "" : demographicFields).populate("registeredBy lastUpdatedBy archivedBy", "firstName lastName role");
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    return res.json({ message: "Patient fetched successfully", patient });
  } catch (error) { console.error("Patient fetch failed", error); return res.status(500).json({ message: "Unable to load patient" }); }
};

const getPatientProfile = async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid patient ID format" });
  const patient = await Patient.findOne({ _id: req.params.id, ...getBranchFilter(req) }).select(hasPermission(req.user, "patient.clinical.read") ? "" : demographicFields).populate("registeredBy lastUpdatedBy archivedBy", "firstName lastName role").lean({ virtuals: true });
  if (!patient) return res.status(404).json({ message: "Patient not found" });
  let visits = [];
  let eyeExaminations = [];
  let prescriptions = [];
  if (hasPermission(req.user, "encounter.read")) visits = await Encounter.find({ patient: patient._id, ...getBranchFilter(req) }).select("consultationNumber startedAt createdAt status presentingComplaint chiefComplaints diagnosis diagnoses followUp followUpDate clinician").populate("clinician", "firstName lastName role").sort({ createdAt: -1 }).limit(50).lean();
  if (hasPermission(req.user, "diagnostic.read")) eyeExaminations = await EyeExamination.find({ patient: patient._id, ...getBranchFilter(req) }).select("examinationNumber examinationType status startedAt createdAt provider visualAcuity refraction iop").populate("provider", "firstName lastName role").sort({ createdAt: -1 }).limit(50).lean();
  if (hasPermission(req.user, "prescription.read")) prescriptions = await Prescription.find({ patient: patient._id, ...getBranchFilter(req) }).select("prescriptionNumber type prescriptionType status createdAt prescriber doctor").populate("prescriber doctor", "firstName lastName role").sort({ createdAt: -1 }).limit(50).lean();
  return res.json({ patient, visits, eyeExaminations, prescriptions });
};

const updatePatient = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid patient ID format" });
    const validationError = validatePayload(req.body, true);
    if (validationError) return res.status(400).json({ message: validationError });
    const updatedData = buildData(req.body);
    if (req.user.role === "receptionist") for (const field of ["bloodGroup", "allergies", "medicalHistory", "eyeCondition", "lastEyeExam", "medical", "eyeHistory"]) delete updatedData[field];
    updatedData.lastUpdatedBy = req.user._id;
    const patient = await Patient.findOneAndUpdate({ _id: req.params.id, ...getBranchFilter(req) }, updatedData, { new: true, runValidators: true });
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    await writeAudit(req, "patient.updated", "Patient", patient._id, { fields: Object.keys(updatedData).filter((field) => field !== "lastUpdatedBy") });
    return res.json({ message: "Patient updated successfully", patient });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A patient with this email already exists" });
    console.error("Patient update failed", error); return res.status(500).json({ message: "Unable to update patient" });
  }
};

const setArchiveState = (archived) => async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid patient ID format" });
  const update = archived ? { isActive: false, status: "archived", archivedAt: new Date(), archivedBy: req.user._id, lastUpdatedBy: req.user._id } : { isActive: true, status: "active", archivedAt: null, archivedBy: null, lastUpdatedBy: req.user._id };
  const patient = await Patient.findOneAndUpdate({ _id: req.params.id, ...getBranchFilter(req) }, update, { new: true });
  if (!patient) return res.status(404).json({ message: "Patient not found" });
  await writeAudit(req, archived ? "patient.archived" : "patient.restored", "Patient", patient._id);
  return res.json({ message: archived ? "Patient archived successfully" : "Patient restored successfully", patient });
};

const getPatientByName = async (req, res) => { req.query.search = req.params.name; return getAllPatients(req, res); };
const archivePatient = setArchiveState(true);
const restorePatient = setArchiveState(false);
const deletePatient = archivePatient;

export { archivePatient, deletePatient, getAllPatients, getPatientByName, getPatientProfile, getSinglePatient, registerPatient, restorePatient, updatePatient };
