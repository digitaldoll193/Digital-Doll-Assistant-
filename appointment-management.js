const crypto = require("crypto");

function getSecret() {
  const secret = process.env.APPOINTMENT_MANAGEMENT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Appointment management secret is missing or too short.");
  }
  return secret;
}

function createManagementToken(eventId) {
  const payload = Buffer.from(JSON.stringify({
    eventId,
    purpose: "dda-appointment-management",
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000
  })).toString("base64url");

  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

function verifyManagementToken(token) {
  try {
    if (typeof token !== "string" || token.length > 4096) {
      return null;
    }

    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [payload, signature] = parts;

    const expected = crypto
      .createHmac("sha256", getSecret())
      .update(payload)
      .digest();

    const received = Buffer.from(signature, "base64url");

    if (received.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(received, expected)) return null;

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    if (data.purpose !== "dda-appointment-management") return null;
    if (!Number.isFinite(data.exp) || data.exp <= Date.now()) return null;
    if (typeof data.eventId !== "string" || !data.eventId) return null;

    return data;
  } catch {
    return null;
  }
}

module.exports = {
  createManagementToken,
  verifyManagementToken
};
