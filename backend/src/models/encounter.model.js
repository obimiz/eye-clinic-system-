import mongoose from "mongoose";

const eyeMeasurement = {
  visualAcuityUncorrected: { type: String, trim: true },
  visualAcuityCorrected: { type: String, trim: true },
  visualAcuityNear: { type: String, trim: true },
  pinhole: { type: String, trim: true },
  sphere: Number,
  cylinder: Number,
  axis: { type: Number, min: 0, max: 180 },
  add: Number,
  intraocularPressure: { type: Number, min: 0, max: 100 },
  externalExam: { type: String, trim: true },
};

const encounterSchema = new mongoose.Schema({
  consultationNumber: { type: String, unique: true, sparse: true, index: true },
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", index: true },
  clinician: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  status: { type: String, enum: ["draft", "in_progress", "triage", "in_consultation", "completed", "cancelled", "amended"], default: "draft", index: true },
  visitType: { type: String, enum: ["scheduled", "walk_in", "unscheduled"], default: "unscheduled" },
  chiefComplaints: [{ complaint: { type: String, required: true, trim: true, maxlength: 250 }, duration: { type: String, trim: true, maxlength: 100 }, notes: { type: String, trim: true, maxlength: 1000 } }],
  presentingHistory: {
    onset: { type: String, trim: true, maxlength: 500 }, duration: { type: String, trim: true, maxlength: 200 }, progression: { type: String, trim: true, maxlength: 500 }, laterality: { type: String, enum: ["left", "right", "both", "not_applicable"] },
    associatedSymptoms: [{ type: String, trim: true }], aggravatingFactors: { type: String, trim: true, maxlength: 1000 }, relievingFactors: { type: String, trim: true, maxlength: 1000 }, narrative: { type: String, trim: true, maxlength: 6000 },
  },
  historyReviewNotes: { type: String, trim: true, maxlength: 4000 },
  clinicalNotes: {
    generalObservations: { type: String, trim: true, maxlength: 4000 }, ocularObservations: { type: String, trim: true, maxlength: 4000 }, assessment: { type: String, trim: true, maxlength: 4000 }, additionalComments: { type: String, trim: true, maxlength: 4000 },
  },
  diagnoses: [{ diagnosis: { type: String, required: true, trim: true, maxlength: 500 }, type: { type: String, enum: ["primary", "secondary", "differential"], default: "secondary" }, code: { type: String, trim: true, maxlength: 50 }, notes: { type: String, trim: true, maxlength: 1000 } }],
  diagnosisNotes: { type: String, trim: true, maxlength: 3000 },
  treatment: {
    recommendation: { type: String, trim: true, maxlength: 4000 }, medicationPlan: { type: String, trim: true, maxlength: 3000 }, eyewearRecommendation: { type: String, trim: true, maxlength: 2000 }, procedureOrReferral: { type: String, trim: true, maxlength: 3000 }, patientAdvice: { type: String, trim: true, maxlength: 3000 }, additionalInstructions: { type: String, trim: true, maxlength: 3000 },
  },
  followUp: {
    required: { type: Boolean, default: false }, date: Date, interval: { type: String, trim: true, maxlength: 100 }, reason: { type: String, trim: true, maxlength: 1000 }, instructions: { type: String, trim: true, maxlength: 2000 }, preferredProvider: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  presentingComplaint: { type: String, trim: true },
  history: { type: String, trim: true },
  ocularHistory: { type: String, trim: true },
  medicalHistory: { type: String, trim: true },
  familyOcularHistory: { type: String, trim: true },
  currentMedications: [{ type: String, trim: true }],
  allergies: [{ type: String, trim: true }],
  vitals: { bloodPressure: String, pulse: Number, temperature: Number, weight: Number },
  rightEye: eyeMeasurement,
  leftEye: eyeMeasurement,
  colourVision: { type: String, trim: true },
  pupils: { type: String, trim: true },
  motility: { type: String, trim: true },
  coverTest: { type: String, trim: true },
  visualField: { type: String, trim: true },
  slitLamp: { type: String, trim: true },
  fundus: { type: String, trim: true },
  gonioscopy: { type: String, trim: true },
  diagnosis: [{ type: String, trim: true }],
  treatmentPlan: { type: String, trim: true },
  followUpDate: Date,
  startedAt: { type: Date, default: Date.now },
  completedAt: Date,
  completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  cancelledAt: Date,
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  cancellationReason: { type: String, trim: true, maxlength: 1000 },
  signedAt: Date,
  amendments: [{ author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, reason: { type: String, required: true }, changes: mongoose.Schema.Types.Mixed, createdAt: { type: Date, default: Date.now } }],
}, { timestamps: true });

encounterSchema.index({ patient: 1, createdAt: -1 });
encounterSchema.index({ organization: 1, appointment: 1 }, { unique: true, partialFilterExpression: { appointment: { $type: "objectId" } } });

export default mongoose.model("Encounter", encounterSchema);
