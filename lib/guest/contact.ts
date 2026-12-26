/**
 * Guest contact validation (Requirement 21.1: full name, email, phone). Pure.
 * The email is stored lower-cased so account linking (21.7) compares exactly.
 */
export interface GuestContactInput {
  fullName?: unknown;
  email?: unknown;
  phone?: unknown;
}

export interface GuestContact {
  fullName: string;
  email: string;
  phone: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9][0-9\s().-]{6,19}$/;

export function parseGuestContact(
  input: GuestContactInput | null | undefined,
): { ok: true; contact: GuestContact } | { ok: false; error: string } {
  const fullName = typeof input?.fullName === "string" ? input.fullName.trim() : "";
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input?.phone === "string" ? input.phone.trim() : "";

  if (fullName.length < 2 || fullName.length > 100) {
    return { ok: false, error: "Please enter your full name." };
  }
  if (email.length > 254 || !EMAIL.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (!PHONE.test(phone)) {
    return { ok: false, error: "Please enter a valid phone number." };
  }
  return { ok: true, contact: { fullName, email, phone } };
}
