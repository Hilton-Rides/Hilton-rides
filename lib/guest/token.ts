/**
 * Guest_Access_Token helpers. Requirements: 21.2, 21.4, 21.5
 *
 * The token is 32 random bytes (256 bits, above the 128-bit minimum) encoded as
 * base64url. Only its SHA-256 hash is stored. A plain hash (no salt or HMAC key)
 * is sufficient because the input is high-entropy random data, so it cannot be
 * brute-forced or looked up in a rainbow table.
 *
 * Pure Node crypto; no I/O.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const GUEST_TOKEN_BYTES = 32;

/** base64url of 32 bytes is exactly 43 characters. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** A fixed hash compared against when no booking exists, so timing stays similar. */
const DUMMY_HASH = hashGuestToken("0".repeat(43));

export function generateGuestToken(): string {
  return randomBytes(GUEST_TOKEN_BYTES).toString("base64url");
}

export function isWellFormedGuestToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN_PATTERN.test(token);
}

/** Hex SHA-256 of the raw token. */
export function hashGuestToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Constant-time check of a presented token against a stored hash.
 * Always performs one hash and one fixed-length comparison, including when the
 * token is malformed or no hash is stored (`storedHash` null/undefined).
 */
export function verifyGuestToken(token: unknown, storedHash: string | null | undefined): boolean {
  const wellFormed = isWellFormedGuestToken(token);
  const presented = Buffer.from(hashGuestToken(wellFormed ? token : "0".repeat(43)), "hex");
  const expectedHex = typeof storedHash === "string" && /^[0-9a-f]{64}$/.test(storedHash) ? storedHash : DUMMY_HASH;
  const expected = Buffer.from(expectedHex, "hex");
  const equal = timingSafeEqual(presented, expected);
  return equal && wellFormed && expectedHex === storedHash;
}
