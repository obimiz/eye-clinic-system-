import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import userRouter from "./routes/user.route.js";
import patientRouter from "./routes/patient.route.js";
import appointmentRouter from "./routes/appointment.route.js";
import prescriptionRouter from "./routes/prescription.route.js";
import dashboardRouter from "./routes/dashboard.route.js";
import authRouter from "./routes/auth.route.js";
import scheduleRouter from "./routes/schedule.route.js";
import reminderRouter from "./routes/reminder.route.js";
import encounterRouter from "./routes/encounter.route.js";
import consultationRouter from "./routes/consultation.route.js";
import eyeExaminationRouter from "./routes/eyeExamination.route.js";
import { errorHandler, notFound } from "./middlewares/error.middleware.js";
import billingRouter from "./routes/billing.route.js";
import inventoryRouter from "./routes/inventory.route.js";
import { diagnosticRouter, opticalRouter } from "./routes/operations.route.js";
import { branchRouter, surgeryRouter, claimRouter } from "./routes/advanced.route.js";
import portalRouter from "./routes/portal.route.js";
import reportRouter from "./routes/report.route.js";
import dispenseRouter from "./routes/dispense.route.js";
import saasRouter from "./routes/saas.route.js";
import staffManagementRouter from "./routes/staffManagement.route.js";
import rbacRouter from "./routes/rbac.route.js";
import notificationRouter from "./routes/notification.route.js";
import settingsRouter from "./routes/settings.route.js";
import auditRouter from "./routes/audit.route.js";
import platformRouter from "./routes/platform.route.js";
import { generalLimiter } from "./middlewares/rateLimiter.middleware.js";
import { flutterwaveWebhook } from "./controllers/flutterwave.controller.js";

const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (process.env.NODE_ENV === "production" && res.statusCode >= 500 && body && typeof body === "object") {
      const { error, stack, ...safeBody } = body;
      return json(safeBody);
    }
    return json(body);
  };
  next();
});
 
// ─── Middleware ───────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
}));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.json({ limit: "1mb", verify: (req, res, buffer) => { req.rawBody = buffer.toString("utf8"); } }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.post("/api/v1/saas/flutterwave/webhook", flutterwaveWebhook);
app.use(generalLimiter);
 
// ─── Routes ───────────────────────────────────────────────────
app.use("/api/v1/users", userRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/patients", patientRouter);
app.use("/api/v1/appointments", appointmentRouter);
app.use("/api/v1/prescriptions", prescriptionRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/schedule", scheduleRouter);
app.use("/api/v1/reminders", reminderRouter);
app.use("/api/v1/encounters", encounterRouter);
app.use("/api/v1/consultations", consultationRouter);
app.use("/api/v1/eye-examinations", eyeExaminationRouter);
app.use("/api/v1/billing", billingRouter);
app.use("/api/v1/inventory", inventoryRouter);
app.use("/api/v1/diagnostics", diagnosticRouter);
app.use("/api/v1/optical-orders", opticalRouter);
app.use("/api/v1/branches", branchRouter);
app.use("/api/v1/surgeries", surgeryRouter);
app.use("/api/v1/insurance-claims", claimRouter);
app.use("/api/v1/portal", portalRouter);
app.use("/api/v1/reports", reportRouter);
app.use("/api/v1/dispensing", dispenseRouter);
app.use("/api/v1/saas", saasRouter);
app.use("/api/v1/staff", staffManagementRouter);
app.use("/api/v1/roles", rbacRouter);
app.use("/api/v1/notifications", notificationRouter);
app.use("/api/v1/settings", settingsRouter);
app.use("/api/v1/audit-logs", auditRouter);
app.use("/api/v1/platform", platformRouter);

 
// ─── Health check ─────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({ message: "Eye Clinic API is running ✅" });
});
app.get("/health", (req, res) => res.json({ status: "ok", uptimeSeconds: Math.round(process.uptime()) }));
app.get("/ready", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready", database: ready ? "connected" : "disconnected" });
});

app.use(notFound);
app.use(errorHandler);

export default app;
