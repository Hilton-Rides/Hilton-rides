/**
 * Minimal chainable Supabase query double for action tests.
 *
 * Every builder method returns the same builder; awaiting the builder, or
 * calling single()/maybeSingle(), resolves to the result configured for the
 * table. Each call is recorded so tests can assert what an action wrote.
 */
import { vi } from "vitest";

export type QueryResult = { data: unknown; error: unknown; count?: number };
export type CallLog = { table: string; op: string; args: unknown[] };

const OPS = [
  "select",
  "insert",
  "update",
  "delete",
  "upsert",
  "eq",
  "neq",
  "in",
  "gte",
  "lte",
  "ilike",
  "or",
  "order",
  "limit",
] as const;

export function createFakeClient(
  tables: Record<string, QueryResult> = {},
  extra: Record<string, unknown> = {},
) {
  const log: CallLog[] = [];
  const from = vi.fn((table: string) => {
    // A write call switches the builder to its "table:op" result when one is
    // configured (for example "reviews:insert"), else the plain table result.
    let mode = "select";
    const resolveResult = (): QueryResult =>
      tables[`${table}:${mode}`] ?? tables[table] ?? { data: [], error: null };
    const q: any = {};
    for (const op of OPS) {
      q[op] = vi.fn((...args: unknown[]) => {
        log.push({ table, op, args });
        if (op === "insert" || op === "update" || op === "delete" || op === "upsert") {
          mode = op;
        }
        return q;
      });
    }
    q.single = vi.fn(() => Promise.resolve(resolveResult()));
    q.maybeSingle = vi.fn(() => Promise.resolve(resolveResult()));
    q.then = (resolve: any, reject: any) =>
      Promise.resolve(resolveResult()).then(resolve, reject);
    return q;
  });
  return { client: { from, ...extra } as any, log, from };
}

/** Calls of one operation against one table, in order. */
export const callsTo = (log: CallLog[], table: string, op: string) =>
  log.filter((c) => c.table === table && c.op === op);
