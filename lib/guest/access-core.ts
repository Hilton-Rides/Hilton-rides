/**
 * Guest reference + token access decision. Requirements: 21.4, 21.5, 21.6
 *
 * Pure apart from the injected dependencies. Wrong reference, wrong token,
 * malformed token and nonexistent booking all produce the identical
 * `GUEST_NOT_FOUND` response and each counts as one failed attempt.
 */
import { verifyGuestToken } from "./token";
import type { GuestLimiter } from "./rate-limit";

export interface GuestBookingRecord {
  id: string;
  guest_access_token_hash: string | null;
  [key: string]: unknown;
}

/** The one not-found response (same status and body for every failure cause). */
export const GUEST_NOT_FOUND = {
  status: 404 as const,
  body: { error: "Booking not found" },
};

export const GUEST_BLOCKED = {
  status: 429 as const,
  body: { error: "Too many attempts. Please try again later." },
};

export type GuestAccessResult =
  | { ok: true; booking: GuestBookingRecord }
  | { ok: false; status: 404; body: typeof GUEST_NOT_FOUND.body }
  | { ok: false; status: 429; body: typeof GUEST_BLOCKED.body };

export interface GuestAccessDeps {
  limiter: GuestLimiter;
  /** Look up a booking by its (normalised) reference; null when none. */
  findByReference(reference: string): Promise<GuestBookingRecord | null>;
}

export function normalizeReference(reference: unknown): string | null {
  if (typeof reference !== "string") return null;
  const r = reference.trim().toUpperCase();
  return r.length >= 3 && r.length <= 64 && /^[A-Z0-9-]+$/.test(r) ? r : null;
}

export async function resolveGuestAccess(
  deps: GuestAccessDeps,
  input: { ip: string; reference: unknown; token: unknown },
): Promise<GuestAccessResult> {
  if (await deps.limiter.isBlocked(input.ip)) {
    return { ok: false, ...GUEST_BLOCKED };
  }

  const reference = normalizeReference(input.reference);
  // The lookup and the hash comparison always run, so every failure cause does
  // comparable work (a malformed reference skips only the cheap query).
  const booking = reference ? await deps.findByReference(reference) : null;
  const tokenOk = verifyGuestToken(input.token, booking?.guest_access_token_hash ?? null);

  if (booking && tokenOk) return { ok: true, booking };

  const nowBlocked = await deps.limiter.recordFailure(input.ip);
  if (nowBlocked) return { ok: false, ...GUEST_BLOCKED };
  return { ok: false, ...GUEST_NOT_FOUND };
}
