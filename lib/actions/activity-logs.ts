"use server";

/**
 * Audit log server actions (platform-foundation Requirement 4.4).
 * The viewer is read-only and gated on `audit.view`.
 */

import { guardPermission } from "@/lib/auth/with-permission";
import { createClient } from "@/lib/supabase/server";
import type { ActivityLog } from "@/types/database.types";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type AuditLogFilters = {
  /** Actor user ID (UUID) or part of the actor's name/email. */
  actor?: string;
  actionType?: string;
  resourceType?: string;
  resourceId?: string;
  /** Inclusive start day, YYYY-MM-DD (UTC). */
  startDate?: string;
  /** Inclusive end day, YYYY-MM-DD (UTC). */
  endDate?: string;
  page?: number;
  pageSize?: number;
};

export type AuditLogRow = ActivityLog & {
  profiles?: { full_name: string; email: string };
};

export type AuditLogPage = {
  logs: AuditLogRow[];
  total: number;
  page: number;
  pageSize: number;
};

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Escape LIKE wildcards so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}

function dayStart(day: string): string | null {
  if (!DAY_RE.test(day)) return null;
  const d = new Date(`${day}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Exclusive upper bound: the start of the day after `day`. */
function dayAfter(day: string): string | null {
  const start = dayStart(day);
  if (!start) return null;
  const d = new Date(start);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

/**
 * Read audit records, filtered by actor, resource, action and date range,
 * newest first, paginated. Requires `audit.view` (Requirement 4.4).
 */
export async function getAllActivityLogs(
  filters: AuditLogFilters = {},
): Promise<ActionResult<AuditLogPage>> {
  const guard = await guardPermission("audit.view", "getAllActivityLogs");
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const supabase = await createClient();

    const pageSize = Math.min(
      Math.max(Math.floor(filters.pageSize ?? DEFAULT_PAGE_SIZE), 1),
      MAX_PAGE_SIZE,
    );
    const page = Math.max(Math.floor(filters.page ?? 1), 1);
    const from = (page - 1) * pageSize;

    // Resolve the actor filter: a UUID matches directly, anything else is a
    // name/email search against profiles.
    let actorIds: string[] | null = null;
    const actor = filters.actor?.trim();
    if (actor) {
      if (UUID_RE.test(actor)) {
        actorIds = [actor];
      } else {
        const pattern = `%${escapeLike(actor)}%`;
        const [byName, byEmail] = await Promise.all([
          supabase.from("profiles").select("id").ilike("full_name", pattern).limit(200),
          supabase.from("profiles").select("id").ilike("email", pattern).limit(200),
        ]);
        const ids = new Set<string>();
        for (const r of [...(byName.data || []), ...(byEmail.data || [])] as any[]) {
          ids.add(r.id);
        }
        actorIds = [...ids];
        if (actorIds.length === 0) {
          return {
            success: true,
            data: { logs: [], total: 0, page, pageSize },
          };
        }
      }
    }

    let query = supabase
      .from("audit_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (actorIds) query = query.in("actor_id", actorIds);
    if (filters.actionType) query = query.eq("action_type", filters.actionType);
    if (filters.resourceType) {
      query = query.eq("resource_type", filters.resourceType);
    }
    if (filters.resourceId?.trim()) {
      query = query.eq("resource_id", filters.resourceId.trim());
    }
    if (filters.startDate) {
      const start = dayStart(filters.startDate);
      if (!start) return { success: false, error: "Invalid start date" };
      query = query.gte("created_at", start);
    }
    if (filters.endDate) {
      const end = dayAfter(filters.endDate);
      if (!end) return { success: false, error: "Invalid end date" };
      query = query.lt("created_at", end);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error("Error fetching audit logs:", error);
      return { success: false, error: "Failed to fetch audit logs" };
    }

    // audit_logs has no FK to profiles (rows must outlive profiles), so
    // resolve actor names with a separate lookup.
    const rows = (data || []) as any[];
    const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))];
    const profileMap = new Map<string, { full_name: string; email: string }>();
    if (ids.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ids);
      for (const p of (profs || []) as any[]) profileMap.set(p.id, p);
    }
    const logs = rows.map((r) => ({
      ...r,
      admin_id: r.actor_id,
      profiles: r.actor_id ? profileMap.get(r.actor_id) : undefined,
    })) as AuditLogRow[];

    return {
      success: true,
      data: { logs, total: count ?? logs.length, page, pageSize },
    };
  } catch (error) {
    console.error("Error in getAllActivityLogs:", error);
    return { success: false, error: "Failed to fetch audit logs" };
  }
}
