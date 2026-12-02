import DoctorSchedule from "../models/doctorSchedule.model.js";
import User from "../models/user.model.js";
import { getBranchFilter } from "../utils/requestHelpers.js";
 
// ─── Set Doctor Schedule ──────────────────────────────────────
// POST /api/v1/schedule/set
// Access: Admin only
const setDoctorSchedule = async (req, res) => {
  try {
    const { doctor, availability, slotDuration, breaks } = req.body;
 
    if (!doctor || !availability) {
      return res.status(400).json({ message: "Doctor and availability are required" });
    }
    if (slotDuration !== undefined && (!Number.isInteger(Number(slotDuration)) || Number(slotDuration) < 5 || Number(slotDuration) > 240)) return res.status(400).json({ message: "Slot duration must be between 5 and 240 minutes" });
    for (const [day, value] of Object.entries(availability)) {
      if (value?.isAvailable && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime || "") || value.startTime >= value.endTime)) return res.status(400).json({ message: `Invalid availability for ${day}` });
    }
    if (breaks !== undefined) {
      if (!Array.isArray(breaks)) return res.status(400).json({ message: "Breaks must be an array" });
      for (const item of breaks) if (!item.day || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.startTime || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.endTime || "") || item.startTime >= item.endTime) return res.status(400).json({ message: "Each break requires a valid day, start time and end time" });
    }
 
    // Check doctor exists
    const doctorExists = await User.findOne({ _id: doctor, ...getBranchFilter(req) });
    if (!doctorExists || doctorExists.role !== "doctor") {
      return res.status(404).json({ message: "Doctor not found" });
    }
 
    const existingSchedule = await DoctorSchedule.findOne({ doctor });
    const mergedAvailability = {
      ...(existingSchedule?.availability?.toObject?.() || existingSchedule?.availability || {}),
      ...availability,
    };
    // Upsert schedule (create or update), preserving omitted weekdays
    const schedule = await DoctorSchedule.findOneAndUpdate(
      { doctor },
      { doctor, organization: req.user.organization, branch: doctorExists.branch || req.user.branch, availability: mergedAvailability, ...(slotDuration ? { slotDuration } : {}), ...(breaks ? { breaks } : {}) },
      { new: true, upsert: true, runValidators: true }
    ).populate("doctor", "firstName lastName specialization");
 
    res.status(200).json({
      message: "Doctor schedule set successfully",
      schedule,
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Get Doctor Schedule ──────────────────────────────────────
// GET /api/v1/schedule/:doctorId
// Access: Protected (any staff)
const getDoctorSchedule = async (req, res) => {
  try {
    const schedule = await DoctorSchedule.findOne({ doctor: req.params.doctorId, ...getBranchFilter(req) })
      .populate("doctor", "firstName lastName specialization");
 
    if (!schedule) {
      return res.status(404).json({ message: "No schedule found for this doctor" });
    }
 
    res.status(200).json({
      message: "Schedule fetched successfully",
      schedule,
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Add Day Off ──────────────────────────────────────────────
// POST /api/v1/schedule/:doctorId/day-off
// Access: Admin only
const addDayOff = async (req, res) => {
  try {
    const { date, reason } = req.body;
 
    if (!date) {
      return res.status(400).json({ message: "Date is required" });
    }
    const dayOff = new Date(date);
    if (Number.isNaN(dayOff.getTime())) return res.status(400).json({ message: "Invalid date" });
    const existing = await DoctorSchedule.findOne({ doctor: req.params.doctorId, "daysOff.date": dayOff, ...getBranchFilter(req) });
    if (existing) return res.status(409).json({ message: "This day off is already recorded" });
 
    const schedule = await DoctorSchedule.findOneAndUpdate(
      { doctor: req.params.doctorId, ...getBranchFilter(req) },
      { $push: { daysOff: { date: dayOff, reason } } },
      { new: true }
    ).populate("doctor", "firstName lastName");
 
    if (!schedule) {
      return res.status(404).json({ message: "No schedule found for this doctor" });
    }
 
    res.status(200).json({
      message: "Day off added successfully",
      schedule,
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
// ─── Get All Doctor Schedules ─────────────────────────────────
// GET /api/v1/schedule/all
// Access: Protected (any staff)
const getAllSchedules = async (req, res) => {
  try {
    const schedules = await DoctorSchedule.find({ isActive: true, ...getBranchFilter(req) })
      .populate("doctor", "firstName lastName specialization");
 
    res.status(200).json({
      message: "Schedules fetched successfully",
      total: schedules.length,
      schedules,
    });
 
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
 
export { setDoctorSchedule, getDoctorSchedule, addDayOff, getAllSchedules };
