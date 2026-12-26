/**
 * Server-side Audit_Logger (Requirements 4.1, 4.5).
 *
 * Writes one row to `audit_logs` per privileged action with actor_id,
 * actor_roles (resolved from user_roles at write time), action, resource,
 * field diffs and timestamp. Table widening and immutability land in
 * migration 006 (task 6.2).
 */

import { createClient } from "@/lib/supabase/server";
import { buildAuditEntry, type AuditChanges } from "./build-audit-entry";

export const AUDIT_ACTIONS = [
  "create",
  "update",
  "delete",
  "approve",
  "cancel",
  "assign",
  "revoke",
  "refund",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEvent {
  actorId: string;
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  /** Record state before the action; omit/null for create. */
  before?: Record<string, unknown> | null;
  /** Record state after the action; omit/null for delete. */
  after?: Record<string, unknown> | null;
  /** Precomputed diff; overrides before/after when supplied. */
  changes?: AuditChanges;
}

type SupabaseLike = Awaited<ReturnType<typeof createClient>>;

/** Resolve the actor's current role names from user_roles. */
export async function resolveActorRoles(
  actorId: string,
  client: SupabaseLike,
): Promise<string[]> {
  const { data, error } = await (client as any)
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", actorId);
  if (error) throw new Error(`Failed to resolve actor roles: ${error.message}`);
  return ((data ?? []) as any[])
    .map((r) => r.roles?.name as string | undefined)
    .filter((n): n is string => Boolean(n))
    .sort();
}

/**
 * Record an audit entry. Throws on failure so callers performing a
 * privileged action can decide whether to abort (audit must not be lost
 * silently). Pass a service-role client to bypass RLS and to resolve roles
 * of users other than the session user.
 */
export async function logAudit(
  event: AuditEvent,
  client?: SupabaseLike,
): Promise<void> {
  const supabase = client ?? (await createClient());
  const actorRoles = await resolveActorRoles(event.actorId, supabase);
  const changes = event.changes ?? buildAuditEntry(event.before, event.after);

  const { error } = await (supabase as any).from("audit_logs").insert({
    actor_id: event.actorId,
    actor_roles: actorRoles,
    action_type: event.action,
    resource_type: event.resourceType,
    resource_id: event.resourceId,
    changes,
    created_at: new Date().toISOString(),
  });

  if (error) throw new Error(`Failed to write audit log: ${error.message}`);
}
