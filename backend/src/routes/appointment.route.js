import { Router } from "express";
import {
  bookAppointment,
  getAllAppointments,
  getSingleAppointment,
  updateAppointmentStatus,
  cancelAppointment,
  getAppointmentsByDoctor,
  rescheduleAppointment,
  checkInAppointment,
  markNoShow,
  getAvailability,
  getTodayAppointments,
  getQueue,
  updateQueueStatus,
} from "../controllers/appointment.controller.js";
import { protect, requireAnyPermission, requirePermission } from "../middlewares/auth.middleware.js";
 
const router = Router();
 
router.post("/book", protect, requirePermission("appointment.write"), bookAppointment);
router.post("/", protect, requirePermission("appointment.write"), bookAppointment);
router.get("/all", protect, requirePermission("appointment.read"), getAllAppointments);
router.get("/", protect, requirePermission("appointment.read"), getAllAppointments);
router.get("/availability", protect, requirePermission("appointment.read"), getAvailability);
router.get("/today", protect, requirePermission("appointment.read"), getTodayAppointments);
router.get("/queue", protect, requirePermission("appointment.read"), getQueue);
router.patch("/queue/:id/status", protect, requirePermission("appointment.queue"), updateQueueStatus);
router.get("/doctor/:id", protect, requirePermission("appointment.read"), getAppointmentsByDoctor);
router.get("/:id", protect, requirePermission("appointment.read"), getSingleAppointment);
router.put("/:id/status", protect, requireAnyPermission("appointment.write", "appointment.queue"), updateAppointmentStatus);
router.patch("/:id/status", protect, requireAnyPermission("appointment.write", "appointment.queue"), updateAppointmentStatus);
router.patch("/:id/check-in", protect, requirePermission("appointment.queue"), checkInAppointment);
router.patch("/:id/no-show", protect, requirePermission("appointment.write"), markNoShow);
router.put("/:id/cancel", protect, requirePermission("appointment.write"), cancelAppointment);
router.patch("/:id/cancel", protect, requirePermission("appointment.write"), cancelAppointment);
router.put("/:id/reschedule", protect, requirePermission("appointment.write"), rescheduleAppointment);
router.patch("/:id/reschedule", protect, requirePermission("appointment.write"), rescheduleAppointment);
 
export default router;
