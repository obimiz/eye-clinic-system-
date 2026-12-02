import mongoose from "mongoose";

const eyePrescription = {
  sphere: Number, cylinder: Number, axis: { type: Number, min: 0, max: 180 },
  add: Number, prism: String, base: String, visualAcuity: String,
};

const medicationItem = new mongoose.Schema({
  medicationName: { type: String, trim: true, maxlength: 200 },
  strength: { type: String, trim: true, maxlength: 100 },
  form: { type: String, trim: true, maxlength: 100 },
  dose: { type: String, trim: true, maxlength: 100 },
  route: { type: String, trim: true, maxlength: 100 },
  frequency: { type: String, trim: true, maxlength: 150 },
  duration: { type: String, trim: true, maxlength: 100 },
  quantity: { type: String, trim: true, maxlength: 100 },
  instructions: { type: String, trim: true, maxlength: 1000 },
  // legacy aliases retained for old dispensing records
  name: String, dosage: String,
}, { _id: false });

const prescriptionSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
  consultation: { type: mongoose.Schema.Types.ObjectId, ref: "Encounter", index: true },
  eyeExamination: { type: mongoose.Schema.Types.ObjectId, ref: "EyeExamination", index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", index: true },
  prescriber: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  prescriptionNumber: { type: String, unique: true, sparse: true, index: true },
  type: { type: String, enum: ["SPECTACLE", "MEDICATION"], index: true },
  prescriptionType: { type: String, enum: ["glasses", "contact_lens", "both", "medication"], default: "glasses" },
  spectacle: { od: eyePrescription, os: eyePrescription, binocularPD: Number, monocularPDRight: Number, monocularPDLeft: Number, lensRecommendation: String, instructions: String },
  // legacy fields remain readable by existing dispensing flows
  rightEye: eyePrescription, leftEye: eyePrescription, pupillaryDistance: Number,
  medications: [medicationItem],
  diagnosis: { type: String, trim: true, maxlength: 2000 },
  patientInstructions: { type: String, trim: true, maxlength: 4000 },
  internalNotes: { type: String, trim: true, maxlength: 4000 },
  notes: { type: String, trim: true, maxlength: 4000 },
  followUpDate: Date, expiryDate: Date,
  status: { type: String, enum: ["draft", "issued", "voided", "active", "expired", "cancelled"], default: "draft", index: true },
  issuedAt: Date, issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  voidedAt: Date, voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, voidReason: String,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  amendments: [{ author: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, reason: String, changes: mongoose.Schema.Types.Mixed, createdAt: { type: Date, default: Date.now } }],
}, { timestamps: true });

prescriptionSchema.index({ organization: 1, patient: 1, createdAt: -1 });

export default mongoose.model("Prescription", prescriptionSchema);
