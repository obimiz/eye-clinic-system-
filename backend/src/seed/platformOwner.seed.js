// Secure, idempotent bootstrap for the initial Platform Owner (PlatformUser).
// Usage: npm run seed:platform-owner
// Configure PLATFORM_OWNER_NAME, PLATFORM_OWNER_EMAIL and PLATFORM_OWNER_PASSWORD
// in backend/.env or enter them securely via interactive prompt.

import "../config/env.js";
import mongoose from "mongoose";
import readline from "readline";
import { fileURLToPath } from "url";
import PlatformUser from "../models/platformUser.model.js";
import { getMongoUri } from "../config/database.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateOwnerPassword = (password) => {
  const value = String(password || "");
  if (value.length < 12) return "Password must be at least 12 characters";
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return "Password must include uppercase, lowercase, a digit, and a symbol";
  }
  return null;
};

export const bootstrapPlatformOwner = async ({
  name,
  email,
  password,
  PlatformUserModel = PlatformUser,
}) => {
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");

  if (!cleanName) {
    throw new Error("PLATFORM_OWNER_NAME is required");
  }
  if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
    throw new Error("A valid PLATFORM_OWNER_EMAIL is required");
  }
  const passwordError = validateOwnerPassword(cleanPassword);
  if (passwordError) {
    throw new Error(passwordError);
  }

  const existingOwner = await PlatformUserModel.findOne({ role: "PLATFORM_OWNER", status: "ACTIVE" });
  if (existingOwner) {
    return { created: false, reason: "owner_exists", user: existingOwner };
  }

  const existingEmail = await PlatformUserModel.findOne({ email: cleanEmail });
  if (existingEmail) {
    return { created: false, reason: "email_exists", user: existingEmail };
  }

  const created = await PlatformUserModel.create({
    name: cleanName,
    email: cleanEmail,
    password: cleanPassword,
    role: "PLATFORM_OWNER",
    status: "ACTIVE",
  });

  return { created: true, reason: "created", user: created };
};

const promptLine = (label) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(label, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });

const promptSecret = (label) =>
  new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("PLATFORM_OWNER_PASSWORD must be provided via environment variable in non-interactive shells"));
      return;
    }
    process.stdout.write(label);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const onData = (ch) => {
      if (ch === "\r" || ch === "\n" || ch === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        reject(new Error("Aborted by user"));
      } else if (ch === "\u007f" || ch === "\b") {
        if (value.length > 0) value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on("data", onData);
  });

const runCli = async () => {
  try {
    let name = process.env.PLATFORM_OWNER_NAME || "";
    let email = process.env.PLATFORM_OWNER_EMAIL || "";
    let password = process.env.PLATFORM_OWNER_PASSWORD || "";

    if (!name && process.stdin.isTTY) {
      name = await promptLine("Platform owner full name: ");
    }
    if (!email && process.stdin.isTTY) {
      email = await promptLine("Platform owner email: ");
    }
    if (!password && process.stdin.isTTY) {
      password = await promptSecret("Platform owner password (12+ chars, upper/lower/digit/symbol): ");
      const confirm = await promptSecret("Confirm password: ");
      if (password !== confirm) {
        throw new Error("Passwords do not match");
      }
    }

    await mongoose.connect(getMongoUri());
    const result = await bootstrapPlatformOwner({ name, email, password });

    if (!result.created) {
      console.log(
        result.reason === "owner_exists"
          ? `Active PLATFORM_OWNER already exists (${result.user.email}). No changes made.`
          : `PlatformUser with email ${result.user.email} already exists (${result.user.role}). No changes made.`
      );
      return;
    }

    console.log("Platform owner created successfully.");
    console.log(`Name  : ${result.user.name}`);
    console.log(`Email : ${result.user.email}`);
    console.log(`Role  : ${result.user.role}`);
    console.log("Sign in at /platform/login and remove PLATFORM_OWNER_PASSWORD from .env after bootstrap.");
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
};

const isDirectExecution =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectExecution) {
  runCli().catch((error) => {
    console.error("Platform owner bootstrap failed:", error.message);
    process.exit(1);
  });
}
