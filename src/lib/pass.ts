import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// The client "Pass": a private link to the client's own record, sent in the
// aftercare WhatsApp message. The link carries a signed token (client id +
// expiry + HMAC), so nothing has to be stored to issue one and nobody can
// make one up or change the client id. Erasing the client ends every Pass,
// because the record it points to is gone.
//
// Key: derived from SUPABASE_SECRET_KEY, so there is nothing extra to set up.
// Rotating that key ends all existing Pass links (clients get a new one with
// their next message).

export const PASS_DAYS = 90;
const SIG_BYTES = 12;

function key() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createHmac("sha256", secret).update("studio-manager client pass v1").digest();
}

function uuidToBytes(id: string) {
  const hex = id.replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/i.test(hex)) throw new Error("bad client id");
  return Buffer.from(hex, "hex");
}

function bytesToUuid(b: Buffer) {
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Make a Pass token for a client. The expiry is rounded to the end of a day,
 * so links built several times on the same day are identical.
 */
export function createPassToken(clientId: string, now = Date.now()): string {
  const day = 86_400_000;
  const expires = Math.ceil((now + PASS_DAYS * day) / day) * (day / 1000); // seconds
  const payload = Buffer.alloc(20);
  uuidToBytes(clientId).copy(payload, 0);
  payload.writeUInt32BE(expires, 16);
  const sig = createHmac("sha256", key()).update(payload).digest().subarray(0, SIG_BYTES);
  return Buffer.concat([payload, sig]).toString("base64url");
}

/** The client id in a valid, unexpired token; otherwise null. */
export function readPassToken(token: string, now = Date.now()): { clientId: string; expiresAt: Date } | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const raw = Buffer.from(token, "base64url");
  if (raw.length !== 20 + SIG_BYTES) return null;
  // Only the one canonical spelling of a token is accepted.
  if (raw.toString("base64url") !== token) return null;
  const payload = raw.subarray(0, 20);
  const expected = createHmac("sha256", key()).update(payload).digest().subarray(0, SIG_BYTES);
  if (!timingSafeEqual(expected, raw.subarray(20))) return null;
  const expires = payload.readUInt32BE(16) * 1000;
  if (expires < now) return null;
  return { clientId: bytesToUuid(payload.subarray(0, 16)), expiresAt: new Date(expires) };
}

export function passUrl(clientId: string) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${site}/p/${createPassToken(clientId)}`;
}
