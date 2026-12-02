import Prescription from "../models/prescription.model.js";
import PrescriptionCounter from "../models/prescriptionCounter.model.js";
import Patient from "../models/patient.model.js";
import User from "../models/user.model.js";
import Appointment from "../models/appointment.model.js";
import Encounter from "../models/encounter.model.js";
import EyeExamination from "../models/eyeExamination.model.js";
import { getBranchFilter, getPagination, isValidObjectId, escapeRegex } from "../utils/requestHelpers.js";
import { writeAudit } from "../utils/audit.js";

const scope = (req) => getBranchFilter(req);
const prescriber = (req) => ["doctor", "optometrist", "ophthalmologist"].includes(req.user?.role);
const populate = (query) => query.populate("patient", "medicalRecordNumber firstName middleName lastName phone email dateOfBirth allergies medical").populate("prescriber doctor", "firstName lastName role specialization licenceNumber").populate("consultation", "consultationNumber status").populate("eyeExamination", "examinationNumber status refraction").populate("appointment", "appointmentNumber date time type status");
const safe = (e) => e?.code === 11000 ? "A prescription with these details already exists." : e?.message || "Unable to save prescription";
const nextNumber = async (organization) => { const counter = await PrescriptionCounter.findOneAndUpdate({ organization }, { $inc: { value: 1 } }, { upsert: true, new: true, setDefaultsOnInsert: true }); return `RX-${String(counter.value).padStart(6, "0")}`; };

const verifyLinks = async (req, body) => {
  const filter = scope(req);
  const patient = await Patient.findOne({ _id: body.patient, ...filter });
  if (!patient) return { error: "Patient not found" };
  for (const [id, Model, label] of [[body.consultation, Encounter, "Consultation"], [body.eyeExamination, EyeExamination, "Eye examination"], [body.appointment, Appointment, "Appointment"]]) {
    if (id && (!isValidObjectId(id) || !(await Model.findOne({ _id: id, ...filter, patient: body.patient })))) return { error: `${label} not found` };
  }
  return { patient };
};

const validateContent = (body, issuing = false) => {
  const type = body.type || (body.prescriptionType === "medication" ? "MEDICATION" : "SPECTACLE");
  if (!["SPECTACLE", "MEDICATION"].includes(type)) return "Select a valid prescription type";
  if (type === "MEDICATION") {
    const items = body.medications || [];
    if (issuing && (!items.length || items.some((m) => !String(m.medicationName || m.name || "").trim()))) return "Add at least one medication with a name";
  }
  if (type === "SPECTACLE" && issuing && !body.spectacle && !body.rightEye && !body.leftEye) return "Enter spectacle values before issuing";
  return null;
};

const createPrescription = async (req, res) => {
  try {
    if (!prescriber(req)) return res.status(403).json({ message: "Only authorized clinicians can create prescriptions." });
    const body = req.body || {};
    if (!body.patient || !isValidObjectId(body.patient)) return res.status(400).json({ message: "A valid patient is required" });
    const links = await verifyLinks(req, body); if (links.error) return res.status(404).json({ message: links.error });
    const type = body.type || (body.prescriptionType === "medication" ? "MEDICATION" : "SPECTACLE");
    const contentError = validateContent({ ...body, type }); if (contentError) return res.status(400).json({ message: contentError });
    const issued = body.status === "issued" || body.issue === true;
    if (issued && !prescriber(req)) return res.status(403).json({ message: "You are not authorized to issue prescriptions." });
    const record = await Prescription.create({ ...body, organization: req.user.organization, branch: links.patient.branch || req.user.branch, type, prescriptionType: type === "MEDICATION" ? "medication" : "glasses", prescriber: req.user._id, doctor: req.user._id, prescriptionNumber: await nextNumber(req.user.organization), status: issued ? "issued" : "draft", issuedAt: issued ? new Date() : undefined, issuedBy: issued ? req.user._id : undefined, createdBy: req.user._id });
    await writeAudit(req, "prescription.created", "Prescription", record._id);
    return res.status(201).json({ message: "Prescription saved", prescription: await populate(Prescription.findById(record._id)) });
  } catch (e) { return res.status(500).json({ message: safe(e) }); }
};

const getAllPrescriptions = async (req, res) => {
  try { const { page, limit, skip } = getPagination(req.query); const filter = { ...scope(req) }; if (req.query.patientId && isValidObjectId(req.query.patientId)) filter.patient = req.query.patientId; if (req.query.type) filter.type = req.query.type; if (req.query.status) filter.status = req.query.status; if (req.query.prescriberId && isValidObjectId(req.query.prescriberId)) filter.prescriber = req.query.prescriberId; if (req.query.search) { const rx = new RegExp(escapeRegex(req.query.search), "i"); const patients = await Patient.find({ ...scope(req), $or: [{ firstName: rx }, { lastName: rx }, { medicalRecordNumber: rx }] }).select("_id"); filter.$or = [{ prescriptionNumber: rx }, { patient: { $in: patients.map((p) => p._id) } }]; } const [prescriptions, total] = await Promise.all([populate(Prescription.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)), Prescription.countDocuments(filter)]); return res.json({ prescriptions, total, page, limit, pages: Math.ceil(total / limit) }); } catch (e) { return res.status(500).json({ message: "Unable to load prescriptions" }); }
};

const getPatientPrescriptions = async (req, res) => { if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: "Patient not found" }); req.query.patientId = req.params.id; return getAllPrescriptions(req, res); };
const getSinglePrescription = async (req, res) => { try { if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: "Prescription not found" }); const item = await populate(Prescription.findOne({ _id: req.params.id, ...scope(req) })); if (!item) return res.status(404).json({ message: "Prescription not found" }); return res.json({ prescription: item }); } catch (e) { return res.status(500).json({ message: "Unable to load prescription" }); } };

const updatePrescription = async (req, res) => { try { const item = await Prescription.findOne({ _id: req.params.id, ...scope(req) }); if (!item) return res.status(404).json({ message: "Prescription not found" }); if (item.status === "issued") return res.status(409).json({ message: "Issued prescriptions cannot be edited. Void it and create a replacement." }); if (!prescriber(req)) return res.status(403).json({ message: "Only authorized clinicians can edit prescriptions." }); const contentError = validateContent(req.body || {}); if (contentError) return res.status(400).json({ message: contentError }); Object.assign(item, req.body, { updatedBy: req.user._id }); await item.save(); await writeAudit(req, "prescription.updated", "Prescription", item._id); return res.json({ prescription: await populate(Prescription.findById(item._id)) }); } catch (e) { return res.status(500).json({ message: safe(e) }); } };
const issuePrescription = async (req, res) => { try { if (!prescriber(req)) return res.status(403).json({ message: "Only authorized clinicians can issue prescriptions." }); const item = await Prescription.findOne({ _id: req.params.id, ...scope(req) }); if (!item) return res.status(404).json({ message: "Prescription not found" }); if (item.status !== "draft") return res.status(409).json({ message: `Prescription is already ${item.status}.` }); const error = validateContent(item.toObject(), true); if (error) return res.status(400).json({ message: error }); item.status = "issued"; item.issuedAt = new Date(); item.issuedBy = req.user._id; item.updatedBy = req.user._id; await item.save(); await writeAudit(req, "prescription.issued", "Prescription", item._id); return res.json({ prescription: await populate(Prescription.findById(item._id)) }); } catch (e) { return res.status(500).json({ message: safe(e) }); } };
const voidPrescription = async (req, res) => { try { const item = await Prescription.findOne({ _id: req.params.id, ...scope(req) }); if (!item) return res.status(404).json({ message: "Prescription not found" }); if (item.status !== "issued") return res.status(409).json({ message: "Only issued prescriptions can be voided." }); if (!String(req.body?.reason || "").trim()) return res.status(400).json({ message: "A reason is required to void a prescription." }); item.status = "voided"; item.voidedAt = new Date(); item.voidedBy = req.user._id; item.voidReason = req.body.reason.trim(); await item.save(); await writeAudit(req, "prescription.voided", "Prescription", item._id, { reason: item.voidReason }); return res.json({ prescription: await populate(Prescription.findById(item._id)) }); } catch (e) { return res.status(500).json({ message: "Unable to void prescription" }); } };

const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const printPrescription = async (req, res) => { try { const item = await populate(Prescription.findOne({ _id: req.params.id, ...scope(req) })); if (!item) return res.status(404).send("Prescription not found"); const org = req.tenant || {}; const s = item.spectacle || { od: item.rightEye, os: item.leftEye, binocularPD: item.pupillaryDistance }; const rows = item.type === "MEDICATION" ? (item.medications || []).map((m) => `<tr><td>${esc(m.medicationName || m.name)}</td><td>${esc(m.strength || "")}</td><td>${esc(m.dose || m.dosage || "")}</td><td>${esc(m.frequency || "")}</td><td>${esc(m.duration || "")}</td><td>${esc(m.instructions || "")}</td></tr>`).join("") : `<tr><th>SPH</th><td>${esc(s.od?.sphere)}</td><td>${esc(s.os?.sphere)}</td></tr><tr><th>CYL</th><td>${esc(s.od?.cylinder)}</td><td>${esc(s.os?.cylinder)}</td></tr><tr><th>AXIS</th><td>${esc(s.od?.axis)}</td><td>${esc(s.os?.axis)}</td></tr><tr><th>ADD</th><td>${esc(s.od?.add)}</td><td>${esc(s.os?.add)}</td></tr>`; const tableHead = item.type === "MEDICATION" ? "<tr><th>Medication</th><th>Strength</th><th>Dose</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr>" : "<tr><th></th><th>OD (Right)</th><th>OS (Left)</th></tr>"; res.type("html").set("Content-Disposition", `inline; filename=Prescription-${item.prescriptionNumber}.html`).send(`<!doctype html><html><head><meta charset="utf-8"><title>Prescription ${esc(item.prescriptionNumber)}</title><style>body{font:14px Arial;color:#111;padding:32px}header{border-bottom:2px solid #0f766e;padding-bottom:16px;margin-bottom:20px}table{border-collapse:collapse;width:100%;margin:18px 0}th,td{border:1px solid #ccc;padding:9px;text-align:left}h1{color:#0f766e}.muted{color:#555}</style></head><body><header><h1>${esc(org.settings?.clinicName || org.name || "Clinic")}</h1><p class="muted">${esc(org.phone || "")} · ${esc(org.billingEmail || "")}</p></header><p><b>Prescription:</b> ${esc(item.prescriptionNumber)} &nbsp; <b>Date:</b> ${new Date(item.createdAt).toLocaleDateString("en-NG")}</p><p><b>Patient:</b> ${esc(item.patient?.firstName)} ${esc(item.patient?.lastName)} (${esc(item.patient?.medicalRecordNumber)})</p><p><b>Prescriber:</b> ${esc(item.prescriber?.firstName || item.doctor?.firstName)} ${esc(item.prescriber?.lastName || item.doctor?.lastName)}</p><h2>${item.type === "MEDICATION" ? "Medication prescription" : "Spectacle prescription"}</h2><table>${tableHead}${rows}</table>${item.type !== "MEDICATION" ? `<p><b>PD:</b> ${esc(s.binocularPD || item.pupillaryDistance || "—")} mm</p>` : ""}<p><b>Instructions:</b> ${esc(item.patientInstructions || s.instructions || item.notes || "—")}</p><p class="muted">Status: ${esc(item.status.toUpperCase())}</p></body></html>`); } catch (e) { return res.status(500).send("Unable to generate prescription document"); } };

export { createPrescription, getAllPrescriptions, getPatientPrescriptions, getSinglePrescription, updatePrescription, issuePrescription, voidPrescription, printPrescription };
