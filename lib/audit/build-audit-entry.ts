/**
 * Pure audit diff helper (Requirements 4.1, 4.5). No I/O, safe for any runtime.
 */

export interface FieldChange {
  old: unknown;
  new: unknown;
}

/** Map of changed field name -> previous and new value. */
export type AuditChanges = Record<string, FieldChange>;

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (a instanceof Date || b instanceof Date) {
    return (
      a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
    );
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every(
    (k) =>
      Object.prototype.hasOwnProperty.call(b, k) &&
      deepEqual((a as any)[k], (b as any)[k]),
  );
}

/**
 * Lists exactly the fields whose value differs between `before` and `after`,
 * each with its previous and new value. A field missing on one side is
 * reported with `undefined` for that side. `null` before/after is treated as
 * an empty record (create/delete).
 */
export function buildAuditEntry(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): AuditChanges {
  const b = before ?? {};
  const a = after ?? {};
  const changes: AuditChanges = {};
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  for (const key of keys) {
    const oldValue = b[key];
    const newValue = a[key];
    if (!deepEqual(oldValue, newValue)) {
      changes[key] = { old: oldValue, new: newValue };
    }
  }
  return changes;
}
