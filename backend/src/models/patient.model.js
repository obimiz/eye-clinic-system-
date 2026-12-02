// PATIENT MANAGEMENT
// ============================================================
// Routes:
// POST   /api/v1/patients/register  ← register patient
// GET    /api/v1/patients/all       ← get all patients
// GET    /api/v1/patients/:id       ← get single patient
// PUT    /api/v1/patients/:id       ← update patient
// DELETE /api/v1/patients/:id       ← delete patient (admin only)
// ============================================================


import mongoose from "mongoose";

const patientSchema = new mongoose.Schema(
  {
    medicalRecordNumber: { type: String, unique: true, sparse: true, index: true },
    // ─── Personal Information ───────────────────────────────
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
      maxlength: 100,
    },
    middleName: { type: String, trim: true, maxlength: 100 },
    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      sparse: true, // allows multiple null values
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      maxlength: 30,
      match: [/^[+\d][\d\s()-]{6,24}$/, "Please enter a valid phone number"],
    },
    alternatePhone: { type: String, trim: true, maxlength: 30 },
    dateOfBirth: {
      type: Date,
      required: [true, "Date of birth is required"],
      validate: { validator: (value) => !value || value <= new Date(), message: "Date of birth cannot be in the future" },
    },
    gender: {
      type: String,
      enum: ["male", "female", "other"],
      required: [true, "Gender is required"],
    },
    maritalStatus: { type: String, enum: ["single", "married", "divorced", "widowed", "other"] },
    occupation: { type: String, trim: true, maxlength: 150 },
    address: {
      street: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
    },
 
    // ─── Medical Information ────────────────────────────────
    bloodGroup: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    },
    allergies: {
      type: [String], // array of allergies
      default: [],
    },
    medicalHistory: {
      type: String,
      trim: true,
    },
    medical: {
      conditions: [{ type: String, trim: true }],
      currentMedications: [{ type: String, trim: true }],
      drugAllergies: [{ type: String, trim: true }],
      previousSurgeries: [{ type: String, trim: true }],
      familyHistory: { type: String, trim: true, maxlength: 2000 },
      notes: { type: String, trim: true, maxlength: 4000 },
    },
 
    // ─── Eye-Specific Information ───────────────────────────
    eyeCondition: {
      type: String,
      trim: true, // e.g., "Myopia", "Glaucoma", "Cataract"
    },
    lastEyeExam: {
      type: Date,
    },
    eyeHistory: {
      previousConditions: [{ type: String, trim: true }],
      previousSurgery: { type: String, trim: true, maxlength: 2000 },
      wearsGlasses: { type: Boolean, default: false },
      contactLensUse: { type: Boolean, default: false },
      familyEyeHistory: { type: String, trim: true, maxlength: 2000 },
      previousEyeInjury: { type: String, trim: true, maxlength: 2000 },
      ophthalmicMedications: [{ type: String, trim: true }],
      notes: { type: String, trim: true, maxlength: 4000 },
    },
 
    // ─── Emergency Contact ──────────────────────────────────
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relationship: { type: String, trim: true },
      address: { type: String, trim: true, maxlength: 500 },
    },
 
    // ─── Tracking ───────────────────────────────────────────
    registeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // links to staff who registered the patient
    },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
    branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
    isActive: {
      type: Boolean,
      default: true,
    },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    lastUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    archivedAt: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

patientSchema.index({ firstName: 1, lastName: 1 });
patientSchema.index({ organization: 1, medicalRecordNumber: 1 }, { unique: true, sparse: true });
patientSchema.index({ organization: 1, phone: 1 });
patientSchema.index({ organization: 1, email: 1 }, { unique: true, sparse: true });

patientSchema.pre("save", function () {
  if (!this.medicalRecordNumber) {
    this.medicalRecordNumber = `EC-${new Date().getFullYear()}-${this._id.toString().slice(-8).toUpperCase()}`;
  }
});
 
// ─── Virtual: Full Name ─────────────────────────────────────
patientSchema.virtual("fullName").get(function () {
  return [this.firstName, this.middleName, this.lastName].filter(Boolean).join(" ");
});
 
// ─── Virtual: Age ───────────────────────────────────────────
patientSchema.virtual("age").get(function () {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birth = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
});

const Patient = mongoose.model("Patient", patientSchema);

export default Patient;
