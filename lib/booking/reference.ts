/** Safe alphabet: excludes 0, O, 1, I and L (Requirement 11.1). */
export const REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const MAX_REFERENCE_ATTEMPTS = 5;

const LAGOS_OFFSET_MS = 3_600_000; // Africa/Lagos is UTC+1 with no DST

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Generates `HR-YYMMDD-XXXXXX`. The date is the Africa/Lagos calendar date.
 * `rng` must return a number in [0, 1).
 */
export function generateReference(now: Date, rng: () => number = Math.random): string {
  const d = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const yymmdd = `${pad2(d.getUTCFullYear() % 100)}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    const r = Math.min(Math.max(rng(), 0), 0.999999999999);
    suffix += REFERENCE_ALPHABET[Math.floor(r * REFERENCE_ALPHABET.length)];
  }
  return `HR-${yymmdd}-${suffix}`;
}

/**
 * Generates a reference not reported as taken by `exists`, retrying up to
 * `maxAttempts` (default 5) times (Requirement 11.3). Throws when all attempts collide.
 */
export async function generateUniqueReference(
  now: Date,
  exists: (reference: string) => boolean | Promise<boolean>,
  rng: () => number = Math.random,
  maxAttempts: number = MAX_REFERENCE_ATTEMPTS
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const ref = generateReference(now, rng);
    if (!(await exists(ref))) return ref;
  }
  throw new Error(`Could not generate a unique booking reference after ${maxAttempts} attempts`);
}
