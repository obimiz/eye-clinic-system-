import mongoose from "mongoose";

const eye = {
  unaided: { type: String, trim: true, maxlength: 50 }, pinhole: { type: String, trim: true, maxlength: 50 }, corrected: { type: String, trim: true, maxlength: 50 }, near: { type: String, trim: true, maxlength: 50 },
};
const refraction = { sphere: Number, cylinder: Number, axis: { type: Number, min: 0, max: 180 }, add: Number, prism: { type: String, trim: true, maxlength: 50 }, bcva: { type: String, trim: true, maxlength: 50 } };
const findings = { od: { type: String, trim: true, maxlength: 3000 }, os: { type: String, trim: true, maxlength: 3000 }, ou: { type: String, trim: true, maxlength: 3000 } };

const schema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
  consultation: { type: mongoose.Schema.Types.ObjectId, ref: "Encounter", index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", index: true },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  examinationNumber: { type: String, unique: true, sparse: true, index: true },
  examinationType: { type: String, trim: true, maxlength: 100, default: "comprehensive_eye_examination" },
  status: { type: String, enum: ["draft", "in_progress", "completed", "cancelled", "amended"], default: "draft", index: true },
  visualAcuity: { od: eye, os: eye },
  refraction: { objective: { od: refraction, os: refraction }, subjective: { od: refraction, os: refraction }, final: { od: refraction, os: refraction } },
  iop: { od: { value: { type: Number, min: 0, max: 200 }, method: String, measuredAt: Date, notes: String }, os: { value: { type: Number, min: 0, max: 200 }, method: String, measuredAt: Date, notes: String } },
  pupils: findings,
  extraocularMovements: { status: { type: String, enum: ["normal", "abnormal", "not_examined"] }, notes: { type: String, trim: true, maxlength: 3000 } },
  externalExam: { od: findings.od, os: findings.os },
  anteriorSegment: { od: findings.od, os: findings.os },
  posteriorSegment: { od: findings.od, os: findings.os },
  colourVision: { test: String, od: String, os: String, ou: String, notes: String },
  visualField: { test: { type: String, enum: ["confrontation", "formal_perimetry", "other"] }, od: String, os: String, ou: String, notes: String },
  keratometry: { od: { k1: String, k1Axis: Number, k2: String, k2Axis: Number, notes: String }, os: { k1: String, k1Axis: Number, k2: String, k2Axis: Number, notes: String } },
  additionalTests: [{ name: { type: String, required: true, trim: true, maxlength: 150 }, result: { type: String, trim: true, maxlength: 3000 }, notes: { type: String, trim: true, maxlength: 2000 }, performedAt: Date }],
  clinicalImpression: { type: String, trim: true, maxlength: 5000 },
  recommendations: { type: String, trim: true, maxlength: 4000 },
  notes: { type: String, trim: true, maxlength: 5000 },
  startedAt: { type: Date, default: Date.now }, completedAt: Date, completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  amendments: [{ author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, reason: { type: String, required: true, trim: true }, changes: mongoose.Schema.Types.Mixed, createdAt: { type: Date, default: Date.now } }],
}, { timestamps: true });

schema.index({ patient: 1, createdAt: -1 });
schema.index({ organization: 1, consultation: 1 }, { unique: true, partialFilterExpression: { consultation: { $type: "objectId" } } });

export default mongoose.model("EyeExamination", schema);
