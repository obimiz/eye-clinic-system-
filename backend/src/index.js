import "./config/env.js";
import mongoose from "mongoose";
import { validateRequiredEnv } from "./config/env.js";
import connectDB from "./config/database.js";
import app from "./app.js";

const startServer = async () => {
  try {
    const envStatus = validateRequiredEnv();
    if (!envStatus.smtpConfigured) {
      console.warn(
        `SMTP is not fully configured (missing: ${envStatus.smtpMissing.join(", ")}). Password reset emails will be unavailable until SMTP settings are configured.`
      );
    }

    await connectDB();

    const port = process.env.PORT || 8000;

    const server = app.listen(port, () => {
      console.log(`Server is running on port: ${port}`);
    });
    const shutdown = (signal) => {
      console.log(`${signal} received; shutting down`);
      server.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
      });
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
