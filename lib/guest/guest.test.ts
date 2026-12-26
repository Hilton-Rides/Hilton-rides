import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  generateGuestToken,
  hashGuestToken,
  isWellFormedGuestToken,
  verifyGuestToken,
} from "./token";
import {
  createGuestLimiter,
  createInMemoryFailureStore,
  GUEST_LIMIT_DEFAULTS,
} from "./rate-limit";
import {
  GUEST_BLOCKED,
  GUEST_NOT_FOUND,
  resolveGuestAccess,
  type GuestBookingRecord,
} from "./access-core";
import { parseGuestContact } from "./contact";
import { linkableEmail } from "./link-core";

describe("Guest_Access_Token (21.2)", () => {
  it("has at least 128 bits of randomness and is unique", () => {
    const a = generateGuestToken();
    const b = generateGuestToken();
    expect(isWellFormedGuestToken(a)).toBe(true);
    expect(Buffer.from(a, "base64url").length).toBeGreaterThanOrEqual(16);
    expect(a).not.toBe(b);
  });

  it("stores only a hash that differs from the token", () => {
    const t = generateGuestToken();
    const h = hashGuestToken(t);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain(t);
  });

  it("verifies the right token and rejects wrong, malformed and missing ones", () => {
    const t = generateGuestToken();
    const h = hashGuestToken(t);
    expect(verifyGuestToken(t, h)).toBe(true);
    expect(verifyGuestToken(generateGuestToken(), h)).toBe(false);
    expect(verifyGuestToken("short", h)).toBe(false);
    expect(verifyGuestToken(undefined, h)).toBe(false);
    expect(verifyGuestToken(t, null)).toBe(false);
    expect(verifyGuestToken(t, "not-a-hash")).toBe(false);
  });

  it("property: only the exact token verifies against its hash", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const t = generateGuestToken();
        const h = hashGuestToken(t);
        return verifyGuestToken(t, h) && (s === t || !verifyGuestToken(s, h));
      }),
      { numRuns: 100 },
    );
  });
});

function makeDeps(booking: GuestBookingRecord | null, now = () => Date.now()) {
  const limiter = createGuestLimiter(createInMemoryFailureStore(now));
  return { limiter, findByReference: async () => booking };
}

describe("uniform not-found (21.5)", () => {
  const token = generateGuestToken();
  const booking: GuestBookingRecord = { id: "b1", guest_access_token_hash: hashGuestToken(token) };

  it("returns the identical response for wrong reference, wrong token and missing token", async () => {
    const wrongToken = await resolveGuestAccess(makeDeps(booking), {
      ip: "1.1.1.1",
      reference: "HR-1",
      token: generateGuestToken(),
    });
    const missingToken = await resolveGuestAccess(makeDeps(booking), {
      ip: "1.1.1.2",
      reference: "HR-1",
      token: undefined,
    });
    const nonexistent = await resolveGuestAccess(makeDeps(null), {
      ip: "1.1.1.3",
      reference: "HR-NOPE",
      token,
    });
    const badRef = await resolveGuestAccess(makeDeps(booking), { ip: "1.1.1.4", reference: 42, token });
    for (const r of [wrongToken, missingToken, nonexistent, badRef]) {
      expect(r).toEqual({ ok: false, ...GUEST_NOT_FOUND });
    }
  });

  it("grants access for the right reference and token", async () => {
    const r = await resolveGuestAccess(makeDeps(booking), { ip: "2.2.2.2", reference: "hr-1", token });
    expect(r).toEqual({ ok: true, booking });
  });
});

describe("per-IP rate limiting (21.6)", () => {
  it("blocks after more than 10 failures, only for that IP, for 15 minutes", async () => {
    let t = 0;
    const deps = makeDeps(null, () => t);
    const attempt = (ip: string) => resolveGuestAccess(deps, { ip, reference: "HR-X", token: "x" });

    for (let i = 0; i < GUEST_LIMIT_DEFAULTS.maxFailures; i++) {
      expect(await attempt("9.9.9.9")).toEqual({ ok: false, ...GUEST_NOT_FOUND });
    }
    // 11th failure trips the block.
    expect(await attempt("9.9.9.9")).toEqual({ ok: false, ...GUEST_BLOCKED });
    // Another IP is unaffected.
    expect(await attempt("8.8.8.8")).toEqual({ ok: false, ...GUEST_NOT_FOUND });
    // Even a valid token is refused while blocked.
    const token = generateGuestToken();
    const good = { id: "b", guest_access_token_hash: hashGuestToken(token) };
    const blockedDeps = { limiter: deps.limiter, findByReference: async () => good };
    t += 14 * 60_000;
    expect(await resolveGuestAccess(blockedDeps, { ip: "9.9.9.9", reference: "HR-X", token })).toEqual({
      ok: false,
      ...GUEST_BLOCKED,
    });
    // Block lifts after 15 minutes.
    t += 2 * 60_000;
    expect((await resolveGuestAccess(blockedDeps, { ip: "9.9.9.9", reference: "HR-X", token })).ok).toBe(true);
  });

  it("does not count successful lookups", async () => {
    const token = generateGuestToken();
    const good = { id: "b", guest_access_token_hash: hashGuestToken(token) };
    const deps = makeDeps(good);
    for (let i = 0; i < 25; i++) {
      expect((await resolveGuestAccess(deps, { ip: "3.3.3.3", reference: "HR-X", token })).ok).toBe(true);
    }
  });
});

describe("guest contact (21.1) and account linking eligibility (21.7)", () => {
  it("normalises email and rejects incomplete contact", () => {
    const ok = parseGuestContact({ fullName: " Ada Obi ", email: " ADA@Example.com ", phone: "+234 801 234 5678" });
    expect(ok).toEqual({ ok: true, contact: { fullName: "Ada Obi", email: "ada@example.com", phone: "+234 801 234 5678" } });
    expect(parseGuestContact({ fullName: "A", email: "a@b.co", phone: "08012345678" }).ok).toBe(false);
    expect(parseGuestContact({ fullName: "Ada", email: "nope", phone: "08012345678" }).ok).toBe(false);
    expect(parseGuestContact({ fullName: "Ada", email: "a@b.co", phone: "" }).ok).toBe(false);
  });

  it("links only for a verified email", () => {
    expect(linkableEmail({ email: "Ada@Example.com", email_confirmed_at: "2025-01-01T00:00:00Z" })).toBe("ada@example.com");
    expect(linkableEmail({ email: "ada@example.com", email_confirmed_at: null })).toBeNull();
    expect(linkableEmail(null)).toBeNull();
  });
});
