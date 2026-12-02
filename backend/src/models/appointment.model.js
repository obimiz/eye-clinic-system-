// ============================================================
// APPOINTMENTS MANAGEMENT
// ============================================================
// Routes:
// POST   /api/v1/appointments/book          ← book appointment
// GET    /api/v1/appointments/all           ← get all appointments
// GET    /api/v1/appointments/:id           ← get single appointment
// PUT    /api/v1/appointments/:id/status    ← update appointment status
// PUT    /api/v1/appointments/:id/cancel    ← cancel appointment
// GET    /api/v1/appointments/doctor/:id    ← get appointments by doctor
// ============================================================


import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNumber: { type: String, unique: true, sparse: true, index: true },
    // ─── Patient ────────────────────────────────────────────
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Patient is required"],
    },
 
    // ─── Doctor ─────────────────────────────────────────────
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Doctor is required"],
    },
 
    // ─── Appointment Details ─────────────────────────────────
    date: {
      type: Date,
      required: [true, "Appointment date is required"],
    },
    time: {
      type: String,
      required: [true, "Appointment time is required"],
      // e.g., "10:00 AM", "02:30 PM"
    },
    endTime: String,
    durationMinutes: { type: Number, min: 5, max: 240, default: 30 },
    type: {
      type: String,
      enum: [
        "consultation",
        "eye_exam",
        "follow_up",
        "surgery",
        "glasses_fitting",
        "contact_lens",
        "emergency",
        "routine_eye_examination",
        "refraction",
        "contact_lens_review",
        "glaucoma_review",
        "cataract_review",
        "post_operative_review",
        "other",
      ],
      required: [true, "Appointment type is required"],
      default: "consultation",
    },
    visitType: { type: String, enum: ["scheduled", "walk_in"], default: "scheduled", index: true },
 
    // ─── Status ──────────────────────────────────────────────
    status: {
      type: String,
      enum: ["pending", "confirmed", "checked_in", "in_triage", "in_consultation", "completed", "cancelled", "no_show"],
      default: "pending",
    },
 
    // ─── Notes ───────────────────────────────────────────────
    reasonForVisit: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true, // doctor's notes after appointment
    },
 
    // ─── Cancellation ────────────────────────────────────────
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    cancellationReason: {
      type: String,
      trim: true,
    },
    cancelledAt: {
      type: Date,
    },
    checkedInAt: Date,
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    triageStartedAt: Date,
    consultationStartedAt: Date,
    completedAt: Date,
    noShowAt: Date,
    noShowBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    rescheduledAt: Date,
    rescheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    rescheduleHistory: [{
      previousDate: Date,
      previousTime: String,
      previousEndTime: String,
      previousDoctor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      reason: { type: String, trim: true },
      changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      changedAt: { type: Date, default: Date.now },
    }],
    queue: {
      number: Number,
      dateKey: String,
      status: { type: String, enum: ["waiting", "called", "in_consultation", "completed", "skipped", "cancelled"] },
      priority: { type: String, enum: ["normal", "priority"], default: "normal" },
      joinedAt: Date,
      calledAt: Date,
      startedAt: Date,
      completedAt: Date,
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
 
    // ─── Tracking ────────────────────────────────────────────
    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // staff who booked the appointment
    },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
    branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  },
  {
    timestamps: true,
  }
);

appointmentSchema.index(
  { doctor: 1, date: 1, time: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["pending", "confirmed", "checked_in", "in_triage", "in_consultation"] },
    },
  }
);
appointmentSchema.index({ organization: 1, branch: 1, "queue.dateKey": 1, "queue.number": 1 }, { unique: true, partialFilterExpression: { "queue.number": { $type: "number" }, "queue.dateKey": { $type: "string" } } });
appointmentSchema.index({ organization: 1, branch: 1, "queue.dateKey": 1, "queue.status": 1, "queue.joinedAt": 1 });

const Appointment = mongoose.model("Appointment", appointmentSchema);

export default Appointment;
