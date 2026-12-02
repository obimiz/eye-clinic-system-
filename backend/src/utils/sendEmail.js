import nodemailer from "nodemailer";
import { getSmtpConfig } from "../config/env.js";

class SmtpConfigurationError extends Error {
  constructor(missing) {
    super(
      `Password reset email service is not configured (missing: ${missing.join(", ")}). Configure SMTP settings in backend/.env.`
    );
    this.name = "SmtpConfigurationError";
    this.code = "SMTP_NOT_CONFIGURED";
    this.statusCode = 503;
  }
}

const sendEmail = async ({ to, subject, html }) => {
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    throw new SmtpConfigurationError(smtp.missing);
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  await transporter.sendMail({
    from: smtp.from,
    to,
    subject,
    html,
  });
};

export { SmtpConfigurationError };
export default sendEmail;
 
 