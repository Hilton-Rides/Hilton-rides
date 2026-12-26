"use client";

/**
 * Admin audit viewer (platform-foundation Requirement 4.4).
 * Read-only. Server action is gated on `audit.view`; the nav item is shown
 * only to holders of that permission.
 */

export const dynamic = "force-dynamic";

import { Fragment, useCallback, useEffect, useState } from "react";
import {
  getAllActivityLogs,
  type AuditLogRow,
} from "@/lib/actions/activity-logs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatDateTimeSeconds } from "@/lib/format/locale";

const ACTION_TYPES = [
  "create",
  "update",
  "delete",
  "approve",
  "cancel",
  "assign",
  "revoke",
  "refund",
] as const;

const PAGE_SIZE = 25;

type Filters = {
  actor: string;
  actionType: string;
  resourceType: string;
  resourceId: string;
  startDate: string;
  endDate: string;
};

const EMPTY_FILTERS: Filters = {
  actor: "",
  actionType: "all",
  resourceType: "",
  resourceId: "",
  startDate: "",
  endDate: "",
};

function actionVariant(
  action: string,
): "default" | "secondary" | "destructive" {
  if (action === "delete" || action === "cancel" || action === "revoke") {
    return "destructive";
  }
  if (action === "update") return "secondary";
  return "default";
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function rolesOf(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

/** Changes are stored as { field: { old, new } }. */
function changeEntries(
  changes: unknown,
): Array<{ field: string; oldValue: unknown; newValue: unknown }> {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return [];
  }
  return Object.entries(changes as Record<string, any>).map(([field, v]) => ({
    field,
    oldValue: v && typeof v === "object" ? v.old : undefined,
    newValue: v && typeof v === "object" ? v.new : v,
  }));
}

const fieldClass =
  "rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary";

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const result = await getAllActivityLogs({
      actor: applied.actor || undefined,
      actionType: applied.actionType !== "all" ? applied.actionType : undefined,
      resourceType: applied.resourceType || undefined,
      resourceId: applied.resourceId || undefined,
      startDate: applied.startDate || undefined,
      endDate: applied.endDate || undefined,
      page,
      pageSize: PAGE_SIZE,
    });

    if (result.success && result.data) {
      setLogs(result.data.logs);
      setTotal(result.data.total);
    } else {
      setLogs([]);
      setTotal(0);
      toast.error(result.error || "Failed to fetch audit logs");
    }
    setLoading(false);
  }, [applied, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setExpanded(null);
    setPage(1);
    setApplied(form);
  };

  const resetFilters = () => {
    setForm(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setExpanded(null);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Audit Log</h1>
        <p className="mt-1 text-sm text-text-muted">
          Read-only record of privileged actions and status changes
        </p>
      </div>

      <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-4">
        <Input
          value={form.actor}
          onChange={(e) => setForm({ ...form, actor: e.target.value })}
          placeholder="Actor name, email or ID"
          aria-label="Filter by actor"
          className="max-w-xs border-input bg-surface-raised text-text-primary"
        />

        <select
          value={form.actionType}
          onChange={(e) => setForm({ ...form, actionType: e.target.value })}
          className={fieldClass}
          aria-label="Filter by action"
        >
          <option value="all">All Actions</option>
          {ACTION_TYPES.map((a) => (
            <option key={a} value={a}>
              {a.charAt(0).toUpperCase() + a.slice(1)}
            </option>
          ))}
        </select>

        <Input
          value={form.resourceType}
          onChange={(e) => setForm({ ...form, resourceType: e.target.value })}
          placeholder="Resource type (e.g. booking)"
          aria-label="Filter by resource type"
          className="max-w-xs border-input bg-surface-raised text-text-primary"
        />

        <Input
          value={form.resourceId}
          onChange={(e) => setForm({ ...form, resourceId: e.target.value })}
          placeholder="Resource ID"
          aria-label="Filter by resource ID"
          className="max-w-xs border-input bg-surface-raised text-text-primary"
        />

        <Input
          type="date"
          value={form.startDate}
          onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          aria-label="From date"
          className="max-w-[11rem] border-input bg-surface-raised text-text-primary"
        />

        <Input
          type="date"
          value={form.endDate}
          onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          aria-label="To date"
          className="max-w-[11rem] border-input bg-surface-raised text-text-primary"
        />

        <Button type="submit">Apply</Button>
        <Button type="button" variant="outline" onClick={resetFilters}>
          Reset
        </Button>
      </form>

      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">
            Loading audit logs...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No audit records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-border bg-surface-muted">
                <tr>
                  {[
                    "Timestamp",
                    "Actor",
                    "Roles",
                    "Action",
                    "Resource",
                    "Changes",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-sm font-semibold text-text-primary"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => {
                  const entries = changeEntries(log.changes);
                  const roles = rolesOf(log.actor_roles);
                  const isOpen = expanded === log.id;
                  return (
                    <Fragment key={log.id}>
                      <tr className="align-top transition-colors hover:bg-accent-gold/5">
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-text-primary">
                          {formatDateTimeSeconds(log.created_at)}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {log.profiles ? (
                            <>
                              <div className="font-medium text-text-primary">
                                {log.profiles.full_name}
                              </div>
                              <div className="text-xs text-text-muted">
                                {log.profiles.email}
                              </div>
                            </>
                          ) : (
                            <div className="text-text-muted">
                              {log.actor_id ? (
                                <span className="font-mono text-xs">
                                  {log.actor_id}
                                </span>
                              ) : (
                                "System"
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <div className="flex flex-wrap gap-1">
                            {roles.length === 0 ? (
                              <span className="text-text-muted">—</span>
                            ) : (
                              roles.map((r) => (
                                <Badge key={r} variant="secondary">
                                  {r}
                                </Badge>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <Badge
                            variant={actionVariant(log.action_type)}
                            className="capitalize"
                          >
                            {log.action_type}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-sm text-text-primary">
                          <div className="capitalize">{log.resource_type}</div>
                          <div className="break-all font-mono text-xs text-text-muted">
                            {log.resource_id}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-text-muted">
                          {entries.length === 0 ? (
                            "—"
                          ) : (
                            <button
                              type="button"
                              onClick={() => setExpanded(isOpen ? null : log.id)}
                              aria-expanded={isOpen}
                              className="text-accent-gold underline-offset-2 hover:underline"
                            >
                              {isOpen ? "Hide" : "View"} {entries.length} field
                              {entries.length === 1 ? "" : "s"}
                            </button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-surface-muted">
                          <td colSpan={6} className="px-4 py-3">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-left text-text-muted">
                                  <th className="py-1 pr-4">Field</th>
                                  <th className="py-1 pr-4">Old value</th>
                                  <th className="py-1">New value</th>
                                </tr>
                              </thead>
                              <tbody>
                                {entries.map((c) => (
                                  <tr key={c.field} className="align-top">
                                    <td className="py-1 pr-4 font-mono text-text-primary">
                                      {c.field}
                                    </td>
                                    <td className="break-all py-1 pr-4 font-mono text-destructive">
                                      {formatValue(c.oldValue)}
                                    </td>
                                    <td className="break-all py-1 font-mono text-accent-blue">
                                      {formatValue(c.newValue)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-sm text-text-muted">
        <span>
          {total} record{total === 1 ? "" : "s"} · Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
