/**
 * Database integration-test harness.
 *
 * Boots a real, throwaway PostgreSQL cluster (the `embedded-postgres` npm
 * package, real Postgres binaries, no Docker) in an OS temp directory on a free
 * port, installs a Supabase compatibility shim, and applies supabase/migrations.
 *
 * Nothing here ever reads .env* files or talks to a hosted Supabase project.
 *
 * Typical use (see lib/db-test/__tests__/*.db.test.ts):
 *
 *   const db = await startTestDb();
 *   await db.applyMigrations();                    // everything
 *   await db.applyMigrations({ upTo: "007" });     // or only a prefix
 *   await db.asUser(userId, (s) => s.query(...));  // RLS applies
 *   await db.query("select ...");                  // superuser, RLS bypassed
 *   await stopTestDb(db);
 */
import EmbeddedPostgres from "embedded-postgres";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { SUPABASE_SHIM_SQL } from "./supabase-shim";

const MIGRATIONS_DIR = path.resolve(__dirname, "../../supabase/migrations");
const ADMIN_USER = "postgres";
const ADMIN_PASSWORD = "postgres";
const DB_NAME = "hilton_test";

export type ApiRole = "authenticated" | "anon";

export interface SessionOptions {
  /** Postgres role to switch into. Default `authenticated`. */
  role?: ApiRole;
  /** Extra JWT claims merged into `request.jwt.claims` (e.g. `{ email }`). */
  claims?: Record<string, unknown>;
  /** Roll back instead of committing when the callback returns. Default false. */
  rollback?: boolean;
}

export interface AttemptResult {
  ok: boolean;
  rowCount: number | null;
  rows: QueryResultRow[];
  /** SQLSTATE of the failure, when `ok` is false. */
  code?: string;
  message?: string;
}

/** A single connection inside an open transaction with a role + JWT applied. */
export interface Session {
  client: PoolClient;
  query<R extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[],
  ): Promise<QueryResult<R>>;
  /**
   * Runs one statement inside a SAVEPOINT. An error rolls back to the
   * savepoint and is returned instead of thrown, so one session can make
   * several attempts and keep going.
   */
  attempt(sql: string, params?: unknown[]): Promise<AttemptResult>;
}

export interface ApplyMigrationsOptions {
  /**
   * Apply migrations up to and including every file whose name starts with
   * this prefix, e.g. "007" or "008_". Note "008" also matches 008a_*; pass
   * "008_" to stop before it. Files already applied are skipped, so calling
   * this repeatedly continues where the previous call stopped.
   */
  upTo?: string;
}

export interface TestDb {
  /** Superuser pool. Bypasses RLS. Use for seeding and for verifying results. */
  pool: Pool;
  port: number;
  dataDir: string;
  /** Postgres server_version string, e.g. "17.12". */
  serverVersion: string;
  /** Names of migration files applied so far, in order. */
  applied: string[];
  /** Create a fresh pool of superuser connections (independent of `pool`). */
  newPool(max?: number): Pool;
  /** Superuser query. */
  query<R extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[],
  ): Promise<QueryResult<R>>;
  applyMigrations(options?: ApplyMigrationsOptions): Promise<string[]>;
  /** Run `fn` as a Supabase user: SET LOCAL ROLE + request.jwt.claims. */
  asUser<T>(userId: string, fn: (s: Session) => Promise<T>, options?: SessionOptions): Promise<T>;
  /** Run `fn` as the anon role (no sub claim). */
  asAnon<T>(fn: (s: Session) => Promise<T>, options?: SessionOptions): Promise<T>;
  /** Run `fn` as service_role (BYPASSRLS), like the server-side service client. */
  asServiceRole<T>(fn: (s: Session) => Promise<T>, options?: SessionOptions): Promise<T>;
  stop(): Promise<void>;
}

// --------------------------------------------------------------- utilities

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });
}

/** Migration filenames in plain sorted order (008 < 008a, 010 < 010a < 010b < 010c). */
export function listMigrationFiles(dir: string = MIGRATIONS_DIR): string[] {
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d+.*\.sql$/.test(f))
    .sort();
}

function rmDir(dir: string): void {
  // Windows can hold file locks briefly after the server exits.
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

async function makeSession(client: PoolClient): Promise<Session> {
  return {
    client,
    query: (sql, params) => client.query(sql, params as unknown[] | undefined),
    attempt: async (sql, params) => {
      await client.query("SAVEPOINT attempt");
      try {
        const r = await client.query(sql, params as unknown[] | undefined);
        await client.query("RELEASE SAVEPOINT attempt");
        return { ok: true, rowCount: r.rowCount, rows: r.rows };
      } catch (e) {
        await client.query("ROLLBACK TO SAVEPOINT attempt");
        const err = e as { code?: string; message?: string };
        return { ok: false, rowCount: null, rows: [], code: err.code, message: err.message };
      }
    },
  };
}

// ------------------------------------------------------------------ cluster

const running = new Set<TestDb>();

export async function startTestDb(): Promise<TestDb> {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "hilton-pg-"));
  const port = await getFreePort();
  const logs: string[] = [];
  const keepLog = (m: unknown) => {
    logs.push(String(m));
    if (logs.length > 200) logs.shift();
  };

  const server = new EmbeddedPostgres({
    databaseDir: path.join(dataDir, "data"),
    port,
    user: ADMIN_USER,
    password: ADMIN_PASSWORD,
    persistent: true, // we delete the directory ourselves in stop()
    initdbFlags: ["--encoding=UTF8"],
    postgresFlags: [
      "-c", "fsync=off",
      "-c", "synchronous_commit=off",
      "-c", "full_page_writes=off",
      "-c", "timezone=UTC",
      "-c", "log_min_messages=warning",
    ],
    onLog: keepLog,
    onError: keepLog,
  });

  let pool: Pool | undefined;
  const pools: Pool[] = [];
  let started = false;
  let stopped = false;

  const cleanup = async () => {
    if (stopped) return;
    stopped = true;
    for (const p of pools) await p.end().catch(() => undefined);
    if (started) await server.stop().catch(() => undefined);
    rmDir(dataDir);
  };

  try {
    await server.initialise();
    await server.start();
    started = true;
    await server.createDatabase(DB_NAME);

    const newPool = (max = 10): Pool => {
      const p = new Pool({
        host: "127.0.0.1",
        port,
        user: ADMIN_USER,
        password: ADMIN_PASSWORD,
        database: DB_NAME,
        max,
      });
      // An idle-client error (e.g. server stopped) must not crash the test run.
      p.on("error", () => undefined);
      pools.push(p);
      return p;
    };
    pool = newPool(20);

    const serverVersion = (await pool.query("SHOW server_version")).rows[0].server_version as string;
    await pool.query(SUPABASE_SHIM_SQL);

    const applied: string[] = [];

    const withClient = async <T>(
      fn: (client: PoolClient) => Promise<T>,
    ): Promise<T> => {
      const client = await pool!.connect();
      try {
        return await fn(client);
      } finally {
        client.release();
      }
    };

    const runSession = <T>(
      claims: Record<string, unknown>,
      role: string,
      fn: (s: Session) => Promise<T>,
      rollback: boolean,
    ): Promise<T> =>
      withClient(async (client) => {
        await client.query("BEGIN");
        try {
          await client.query(`SET LOCAL ROLE ${role}`);
          await client.query("SELECT set_config('request.jwt.claims', $1, true)", [
            JSON.stringify(claims),
          ]);
          const result = await fn(await makeSession(client));
          await client.query(rollback ? "ROLLBACK" : "COMMIT");
          return result;
        } catch (e) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw e;
        }
      });

    const db: TestDb = {
      pool,
      port,
      dataDir,
      serverVersion,
      applied,
      newPool,
      query: (sql, params) => pool!.query(sql, params as unknown[] | undefined),

      async applyMigrations(options = {}) {
        const all = listMigrationFiles();
        let end = all.length;
        if (options.upTo !== undefined) {
          const prefix = options.upTo;
          let last = -1;
          all.forEach((f, i) => {
            if (f.startsWith(prefix)) last = i;
          });
          if (last === -1) throw new Error(`No migration file starts with "${prefix}"`);
          end = last + 1;
        }
        const done: string[] = [];
        for (const file of all.slice(0, end)) {
          if (applied.includes(file)) continue;
          const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
          await withClient(async (client) => {
            try {
              // Simple-protocol multi-statement execution; files carry their own BEGIN/COMMIT.
              await client.query(sql);
            } catch (e) {
              await client.query("ROLLBACK").catch(() => undefined);
              throw new Error(`Migration ${file} failed: ${(e as Error).message}`, { cause: e });
            }
          });
          applied.push(file);
          done.push(file);
        }
        return done;
      },

      asUser(userId, fn, o = {}) {
        const role = o.role ?? "authenticated";
        const claims = { sub: userId, role, aud: "authenticated", ...(o.claims ?? {}) };
        return runSession(claims, role, fn, o.rollback ?? false);
      },

      asAnon(fn, o = {}) {
        return runSession({ role: "anon", ...(o.claims ?? {}) }, "anon", fn, o.rollback ?? false);
      },

      asServiceRole(fn, o = {}) {
        return runSession(
          { role: "service_role", ...(o.claims ?? {}) },
          "service_role",
          fn,
          o.rollback ?? false,
        );
      },

      stop: async () => {
        running.delete(db);
        await cleanup();
      },
    };

    running.add(db);
    return db;
  } catch (e) {
    await cleanup();
    throw new Error(
      `startTestDb failed: ${(e as Error).message}\n--- postgres output ---\n${logs.slice(-30).join("\n")}`,
      { cause: e },
    );
  }
}

/** Stops the given cluster (or every cluster started in this process) and deletes its data dir. */
export async function stopTestDb(db?: TestDb): Promise<void> {
  if (db) {
    await db.stop();
    return;
  }
  await Promise.all([...running].map((d) => d.stop()));
}
