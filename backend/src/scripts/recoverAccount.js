// Authorized administrative account recovery procedure.
// Does NOT modify any database records unless explicitly invoked with --confirm
// and an operator reason. Revokes active refresh sessions and writes a SECURITY audit log.
//
// Usage:
//   npm run recover:account -- --email=user@clinic.com --mode=reset-link --reason="Local dev recovery" --confirm
//   npm run recover:account -- --email=user@clinic.com --mode=temp-password --reason="Local dev recovery" --confirm

import "../config/env.js";
import crypto from "crypto";
import mongoose from "mongoose";
import readline from "readline";
import { fileURLToPath } from "url";
import User from "../models/user.model.js";
import AuditLog from "../models/auditLog.model.js";
import { getMongoUri } from "../config/database.js";
import { validateOwnerPassword } from "../seed/platformOwner.seed.js";

export const recoverAccount = async ({
  email,
  mode = "reset-link",
  tempPassword,
  operatorReason,
  UserModel = User,
  AuditLogModel = AuditLog,
  frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000",
}) => {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanReason = String(operatorReason || "").trim();

  if (!cleanEmail) throw new Error("--email is required");
  if (!cleanReason || cleanReason.length < 5) {
    throw new Error("--reason (at least 5 characters) is required for audit logging");
  }
  if (!["reset-link", "temp-password"].includes(mode)) {
    throw new Error("mode must be 'reset-link' or 'temp-password'");
  }

  const user = await UserModel.findOne({ email: cleanEmail });
  if (!user) {
    throw new Error(`No user account found for ${cleanEmail}`);
  }
  if (!user.isActive || ["DISABLED", "LOCKED"].includes(user.accountStatus)) {
    throw new Error("Account is disabled or locked; review account status before recovery");
  }

  if (mode === "reset-link") {
    const resetToken = crypto.randomBytes(32).toString("hex");
    user.passwordResetToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    user.passwordResetExpire = new Date(Date.now() + 10 * 60 * 1000);
    user.refreshToken = undefined;
    await user.save();

    await AuditLogModel.create({
      organization: user.organization,
      actor: user._id,
      actorType: "SYSTEM",
      actorRole: "CLI_RECOVERY_OPERATOR",
      action: "ADMIN_RECOVERY_RESET_TOKEN_ISSUED",
      entityType: "USER",
      entityId: user._id,
      category: "AUTHENTICATION",
      severity: "WARNING",
      description: `Administrative password reset token issued: ${cleanReason}`,
      metadata: { email: user.email, mode, reason: cleanReason, expiresAt: user.passwordResetExpire },
    });

    const base = String(frontendUrl).replace(/\/+$/, "");
    return {
      mode,
      email: user.email,
      expiresAt: user.passwordResetExpire,
      resetUrl: `${base}/reset-password/${resetToken}`,
    };
  }

  const passwordError = validateOwnerPassword(tempPassword);
  if (passwordError) {
    throw new Error(passwordError);
  }

  user.password = tempPassword;
  user.mustChangePassword = true;
  user.refreshToken = undefined;
  user.passwordResetToken = undefined;
  user.passwordResetExpire = undefined;
  await user.save();

  await AuditLogModel.create({
    organization: user.organization,
    actor: user._id,
    actorType: "SYSTEM",
    actorRole: "CLI_RECOVERY_OPERATOR",
    action: "ADMIN_RECOVERY_TEMP_PASSWORD_SET",
    entityType: "USER",
    entityId: user._id,
    category: "AUTHENTICATION",
    severity: "WARNING",
    description: `Administrative temporary password set with forced rotation: ${cleanReason}`,
    metadata: { email: user.email, mode, reason: cleanReason, mustChangePassword: true },
  });

  return {
    mode,
    email: user.email,
    mustChangePassword: true,
    sessionsRevoked: true,
  };
};

const parseArgs = (argv) => {
  const args = {};
  for (const token of argv) {
    if (token === "--confirm") args.confirm = true;
    else if (token.startsWith("--")) {
      const [key, ...rest] = token.slice(2).split("=");
      args[key] = rest.join("=");
    }
  }
  return args;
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
      reject(new Error("Temporary password must be entered interactively on a TTY or via RECOVERY_TEMP_PASSWORD"));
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
  const args = parseArgs(process.argv.slice(2));
  if (!args.confirm) {
    throw new Error("Refusing to run without explicit --confirm flag. Pass --email=... --reason=... --confirm");
  }
  const mode = args.mode || "reset-link";

  if (process.stdin.isTTY) {
    const ack = await promptLine(`Type RECOVER to authorize ${mode} recovery for ${args.email}: `);
    if (ack !== "RECOVER") {
      throw new Error("Recovery confirmation did not match RECOVER; aborted.");
    }
  } else if (process.env.ALLOW_ADMIN_RECOVERY !== "true") {
    throw new Error("Non-interactive recovery requires ALLOW_ADMIN_RECOVERY=true and --confirm");
  }

  let tempPassword = process.env.RECOVERY_TEMP_PASSWORD || "";
  if (mode === "temp-password" && !tempPassword) {
    tempPassword = await promptSecret("Temporary password (12+ chars, upper/lower/digit/symbol): ");
    const confirm = await promptSecret("Confirm temporary password: ");
    if (tempPassword !== confirm) {
      throw new Error("Passwords do not match");
    }
  }

  try {
    await mongoose.connect(getMongoUri());
    const result = await recoverAccount({
      email: args.email,
      mode,
      tempPassword,
      operatorReason: args.reason,
    });

    console.log(`Account recovery (${result.mode}) completed for ${result.email}.`);
    console.log("Active refresh sessions have been revoked and an audit log entry was recorded.");
    if (result.mode === "reset-link") {
      console.log(`One-time reset link (expires in 10 minutes): ${result.resetUrl}`);
    } else {
      console.log("Temporary password applied with mustChangePassword=true.");
    }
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
    console.error("Account recovery failed:", error.message);
    process.exit(1);
  });
}
