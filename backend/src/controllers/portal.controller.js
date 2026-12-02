import jwt from "jsonwebtoken";
import PatientAccount from "../models/patientAccount.model.js";
import Patient from "../models/patient.model.js";
import Appointment from "../models/appointment.model.js";
import Prescription from "../models/prescription.model.js";
import Invoice from "../models/invoice.model.js";
import { getAccessTokenSecret } from "../utils/generateToken.js";
import { cookieOptions, parseCookies } from "../utils/cookies.js";
import { getBranchFilter } from "../utils/requestHelpers.js";

const portalCookie = cookieOptions(60 * 60 * 1000);

const createAccount = async (req, res) => {
  try {
    const patient = await Patient.findOne({ _id: req.body.patient, ...getBranchFilter(req) });
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    const account = await PatientAccount.create({ organization: req.user.organization, patient: patient._id, email: req.body.email || patient.email, password: req.body.password });
    return res.status(201).json({ message: "Portal account created", account: { id: account._id, email: account.email } });
  } catch (error) {
    return res.status(400).json({ message: error.code === 11000 ? "Portal account already exists" : error.message });
  }
};

const login = async (req, res) => {
  const account = await PatientAccount.findOne({ email: req.body.email?.toLowerCase(), isActive: true }).select("+password");
  if (!account || !await account.matchPassword(req.body.password || "")) return res.status(401).json({ message: "Invalid email or password" });
  account.lastLogin = new Date();
  await account.save();
  const token = jwt.sign({ id: account._id, patientId: account.patient, organization: account.organization, type: "patient" }, getAccessTokenSecret(), { expiresIn: "1h" });
  res.cookie("patientPortalToken", token, portalCookie);
  return res.json({ message: "Logged in", patientId: account.patient });
};

const protectPortal = async (req, res, next) => {
  try {
    const token = parseCookies(req.headers.cookie).patientPortalToken;
    if (!token) return res.status(401).json({ message: "Portal login required" });
    const decoded = jwt.verify(token, getAccessTokenSecret());
    if (decoded.type !== "patient") return res.status(401).json({ message: "Invalid portal session" });
    const account = await PatientAccount.exists({ _id: decoded.id, patient: decoded.patientId, organization: decoded.organization, isActive: true });
    if (!account) return res.status(401).json({ message: "Portal account is no longer active" });
    req.patientId = decoded.patientId;
    req.organization = decoded.organization;
    return next();
  } catch {
    return res.status(401).json({ message: "Portal session expired" });
  }
};

const summary = async (req, res) => {
  const scope = { patient: req.patientId, organization: req.organization };
  const [patient, appointments, prescriptions, invoices] = await Promise.all([
    Patient.findOne({ _id: req.patientId, organization: req.organization }).select("medicalRecordNumber firstName lastName email phone"),
    Appointment.find(scope).populate("doctor", "firstName lastName").sort({ date: -1 }).limit(20),
    Prescription.find({ ...scope, status: { $in: ["issued", "active"] } }).populate("doctor", "firstName lastName").sort({ createdAt: -1 }).limit(20),
    Invoice.find(scope).select("invoiceNumber total amountPaid balance status createdAt").sort({ createdAt: -1 }).limit(20),
  ]);
  return res.json({ patient, appointments, prescriptions, invoices });
};

const logout = (req, res) => {
  res.clearCookie("patientPortalToken", portalCookie);
  return res.json({ message: "Logged out" });
};

export { createAccount, login, logout, protectPortal, summary };
