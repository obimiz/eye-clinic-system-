import crypto from "crypto";

const apiBase = process.env.FLW_API_BASE_URL || "https://api.flutterwave.com/v3";

const getSecretKey = () => {
  if (!process.env.FLW_SECRET_KEY) throw new Error("Flutterwave is not configured");
  return process.env.FLW_SECRET_KEY;
};

const flutterwaveRequest = async (path, options = {}) => {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${getSecretKey()}`, "Content-Type": "application/json", ...(options.headers || {}) },
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.status === "error") throw new Error(body.message || "Flutterwave request failed");
  return body;
};

const createPayloadHash = ({ amount, currency, email, txRef }) => {
  const secret = getSecretKey();
  const hashedSecret = crypto.createHash("sha256").update(secret, "utf8").digest("hex");
  return crypto.createHash("sha256").update(`${amount}${currency}${email}${txRef}${hashedSecret}`, "utf8").digest("hex");
};

const verifyWebhookSignature = (rawBody, headers) => {
  const secretHash = process.env.FLW_SECRET_HASH;
  if (!secretHash || !rawBody) return false;
  const hmacSignature = headers["flutterwave-signature"];
  if (hmacSignature) {
    const expected = crypto.createHmac("sha256", secretHash).update(rawBody).digest("base64");
    const left = Buffer.from(String(hmacSignature));
    const right = Buffer.from(expected);
    return left.length === right.length && crypto.timingSafeEqual(left, right);
  }
  const legacySignature = headers["verif-hash"];
  if (!legacySignature) return false;
  const left = Buffer.from(String(legacySignature));
  const right = Buffer.from(secretHash);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const createCheckout = payload => flutterwaveRequest("/payments", { method: "POST", body: JSON.stringify(payload) });
const verifyTransaction = transactionId => flutterwaveRequest(`/transactions/${encodeURIComponent(transactionId)}/verify`);

export { createCheckout, createPayloadHash, verifyTransaction, verifyWebhookSignature };
