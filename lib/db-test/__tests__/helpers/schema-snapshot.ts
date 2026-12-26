/**
 * Catalogue snapshot + diff, used to compare the schema reached by
 * "legacy data + upgrade" with the schema of a fresh database that applied the
 * same migrations (task 10.2). Pure introspection, read-only.
 */
import type { TestDb } from "../../index";

export interface SchemaSnapshot {
  tables: string[];
  columns: string[];
  constraints: string[];
  indexes: string[];
  triggers: string[];
  policies: string[];
  functions: string[];
  /** Row counts of tables that migrations seed (roles, permissions, categories, settings). */
  seedCounts: string[];
}

const SEEDED_TABLES = ["roles", "permissions", "role_permissions", "vehicle_categories", "system_settings"];

async function lines(db: TestDb, sql: string): Promise<string[]> {
  const r = await db.query<{ line: string }>(sql);
  return r.rows.map((x) => x.line).sort();
}

export async function takeSchemaSnapshot(db: TestDb): Promise<SchemaSnapshot> {
  const tables = await lines(
    db,
    `SELECT table_name AS line FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
  );

  const columns = await lines(
    db,
    `SELECT concat_ws(' | ', table_name, column_name, 'pos=' || ordinal_position, udt_name,
                     'nullable=' || is_nullable, 'default=' || coalesce(column_default, '-'),
                     'generated=' || is_generated, coalesce(generation_expression, '-')) AS line
     FROM information_schema.columns WHERE table_schema = 'public'`,
  );

  const constraints = await lines(
    db,
    `SELECT concat_ws(' | ', conrelid::regclass::text, conname, pg_get_constraintdef(oid)) AS line
     FROM pg_constraint WHERE connamespace = 'public'::regnamespace`,
  );

  const indexes = await lines(
    db,
    `SELECT concat_ws(' | ', tablename, indexname, indexdef) AS line FROM pg_indexes WHERE schemaname = 'public'`,
  );

  const triggers = await lines(
    db,
    `SELECT concat_ws(' | ', tgrelid::regclass::text, tgname, pg_get_triggerdef(oid)) AS line
     FROM pg_trigger
     WHERE NOT tgisinternal AND tgrelid IN (SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace)`,
  );

  const policies = await lines(
    db,
    `SELECT concat_ws(' | ', tablename, policyname, cmd, permissive, roles::text,
                     coalesce(qual, '-'), coalesce(with_check, '-')) AS line
     FROM pg_policies WHERE schemaname = 'public'`,
  );

  const functions = await lines(
    db,
    `SELECT concat_ws(' | ', p.proname, pg_get_function_identity_arguments(p.oid),
                     'secdef=' || p.prosecdef, 'config=' || coalesce(p.proconfig::text, '-'),
                     'body=' || md5(p.prosrc)) AS line
     FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace`,
  );

  const seedCounts: string[] = [];
  for (const t of SEEDED_TABLES) {
    const r = await db.query<{ n: string }>(`SELECT count(*)::text AS n FROM public.${t}`);
    seedCounts.push(`${t}=${r.rows[0].n}`);
  }

  return { tables, columns, constraints, indexes, triggers, policies, functions, seedCounts };
}

/** Lines present on only one side, labelled with the side. Empty array means identical. */
export function diffLines(label: string, a: string[], b: string[], aName: string, bName: string): string[] {
  const sa = new Set(a);
  const sb = new Set(b);
  return [
    ...a.filter((l) => !sb.has(l)).map((l) => `[${label}] only in ${aName}: ${l}`),
    ...b.filter((l) => !sa.has(l)).map((l) => `[${label}] only in ${bName}: ${l}`),
  ];
}

export function diffSnapshots(a: SchemaSnapshot, b: SchemaSnapshot, aName: string, bName: string): string[] {
  return (Object.keys(a) as (keyof SchemaSnapshot)[]).flatMap((k) => diffLines(k, a[k], b[k], aName, bName));
}
