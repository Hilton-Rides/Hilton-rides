/** Money helpers. Kobo are integers; all rounding is half-up (away from zero for ties on positives). */

/** Round to a whole kobo (two decimals of naira), half-up. */
export function round2(m: number): number {
  if (!Number.isFinite(m)) return 0;
  const r = Math.sign(m) * Math.floor(Math.abs(m) + 0.5);
  return r === 0 ? 0 : r;
}

/** round(amount * percent / 100) using integer arithmetic on hundredths of a percent. */
export function percentOf(amountKobo: number, percent: number): number {
  const hundredths = Math.round(percent * 100);
  const num = amountKobo * hundredths;
  const den = 10_000;
  const sign = num < 0 ? -1 : 1;
  const abs = Math.abs(num);
  const q = Math.floor((2 * abs + den) / (2 * den));
  return sign * q === 0 ? 0 : sign * q;
}

/** Split `total` into `n` integer parts that sum to `total` (remainder goes to the first parts). */
export function allocate(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const rem = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}
