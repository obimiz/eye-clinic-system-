import Organization from "../models/organization.model.js";
import ClinicSettings from "../models/clinicSettings.model.js";
import { getOrCreateClinicSettings } from "../utils/clinicSettings.js";
import { writeAudit } from "../utils/audit.js";

const sections = ["general", "branding", "contact", "address", "workingHours", "appointments", "billing", "receipts", "notifications", "preferences"];
const color = v => !v || /^#[0-9a-f]{6}$/i.test(v);
const time = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const validate = (section, value) => {
  if (!value || typeof value !== "object") return "A settings object is required";
  if (section === "branding" && (!color(value.primaryColor) || !color(value.secondaryColor))) return "Colors must be valid six-digit hex values";
  if (section === "preferences" && value.timezone && !/^[-A-Za-z0-9_+\/]+$/.test(value.timezone)) return "Invalid timezone";
  if (section === "billing" && value.taxRate !== undefined && (Number(value.taxRate) < 0 || Number(value.taxRate) > 100)) return "Tax rate must be between 0 and 100";
  if (section === "workingHours") for (const day of Object.values(value)) for (const interval of (day?.intervals || [])) if (day.open && (!time(interval.start) || !time(interval.end) || interval.start >= interval.end)) return "Working-hour intervals must have valid times";
  if (section === "appointments" && value.defaultDurationMinutes !== undefined && (!Number.isInteger(Number(value.defaultDurationMinutes)) || Number(value.defaultDurationMinutes) < 5 || Number(value.defaultDurationMinutes) > 480)) return "Appointment duration must be between 5 and 480 minutes";
  return null;
};
const getSettings = async (req, res) => { try { const settings = await getOrCreateClinicSettings(req.user.organization); const org = await Organization.findById(req.user.organization).select("name billingEmail phone country currency timezone settings").lean(); return res.json({ settings: { ...settings.toObject(), organization: org } }); } catch { return res.status(500).json({ message: "Unable to load clinic settings" }); } };
const updateSection = async (req, res) => { try { const section = req.params.section; if (!sections.includes(section)) return res.status(404).json({ message: "Unknown settings section" }); const error = validate(section, req.body); if (error) return res.status(400).json({ message: error }); const settings = await getOrCreateClinicSettings(req.user.organization); if (section === "general" || section === "contact" || section === "address") { const update = {}; if (section === "general") for (const k of ["name","billingEmail","phone","country"]) if (req.body[k] !== undefined) update[k] = req.body[k]; if (section === "contact") for (const k of ["phone","billingEmail"]) if (req.body[k] !== undefined) update[k] = req.body[k]; if (Object.keys(update).length) await Organization.updateOne({ _id: req.user.organization }, update); if (section !== "general") settings[section] = { ...(settings[section]?.toObject?.() || settings[section] || {}), ...req.body }; } else settings[section] = section === "workingHours" ? new Map(Object.entries(req.body)) : { ...(settings[section]?.toObject?.() || settings[section] || {}), ...req.body }; await settings.save(); if (section === "billing" || section === "preferences") { const update = {}; if (section === "billing" && req.body.currencyCode) update.currency = req.body.currencyCode; if (section === "preferences" && req.body.timezone) update.timezone = req.body.timezone; if (Object.keys(update).length) await Organization.updateOne({ _id: req.user.organization }, update); } await writeAudit(req, `settings.${section}.updated`, "ClinicSettings", settings._id); return res.json({ settings }); } catch (e) { return res.status(400).json({ message: e.message || "Unable to save settings" }); } };
export { getSettings, updateSection };
