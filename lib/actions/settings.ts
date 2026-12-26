/**
 * System settings server actions, gated on `settings.manage`.
 * Requirements: 22.2, 22.3, 22.4, 22.5
 *
 * Writes use the session client so RLS (migration 009) independently requires
 * settings.manage. Every change is range-validated first and audited with the
 * previous and new values.
 */
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { logAudit } from "@/lib/audit/audit-logger";
import {
  SETTINGS_MANAGE_PERMISSION,
  settingKey,
  settingsFromRows,
  validateSettingsUpdate,
  type SettingName,
  type SystemSettings,
} from "@/lib/settings/definitions";

type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
};

export async function getSystemSettings(): Promise<ActionResult<SystemSettings>> {
  const guard = await guardPermission(SETTINGS_MANAGE_PERMISSION, "getSystemSettings");
  if (!guard.ok) return { success: false, error: guard.error };
  const supabase = await createClient();
  const { data, error } = await (supabase as any).from("system_settings").select("key, value");
  if (error) return { success: false, error: error.message };
  return { success: true, data: settingsFromRows(data ?? []) };
}

export async function updateSystemSettings(
  update: Record<string, unknown>,
): Promise<ActionResult<SystemSettings>> {
  const guard = await guardPermission(SETTINGS_MANAGE_PERMISSION, "updateSystemSettings");
  if (!guard.ok) return { success: false, error: guard.error };

  const validated = validateSettingsUpdate(update);
  if (!validated.ok) {
    return {
      success: false,
      error: Object.values(validated.errors).join("; "),
      fieldErrors: validated.errors,
    };
  }

  try {
    const supabase = await createClient();
    const { data: rows, error: loadError } = await (supabase as any)
      .from("system_settings")
      .select("key, value");
    if (loadError) throw new Error(loadError.message);
    const before = settingsFromRows(rows ?? []);

    const changedNames = (Object.keys(validated.values) as SettingName[]).filter(
      (n) => JSON.stringify(validated.values[n]) !== JSON.stringify(before[n]),
    );

    const changes: Record<string, { old: unknown; new: unknown }> = {};
    for (const name of changedNames) {
      const value = validated.values[name];
      // RLS permits only UPDATE; rows are seeded by migration 009.
      const { data: updated, error } = await (supabase as any)
        .from("system_settings")
        .update({ value, updated_by: guard.userId })
        .eq("key", settingKey(name))
        .select("key");
      if (error) throw new Error(error.message);
      if (!updated || updated.length === 0) {
        throw new Error(`Setting ${settingKey(name)} was not updated`);
      }
      changes[settingKey(name)] = { old: before[name], new: value };
    }

    if (Object.keys(changes).length > 0) {
      await logAudit({
        actorId: guard.userId,
        action: "update",
        resourceType: "system_settings",
        resourceId: "system_settings",
        changes,
      });
    }

    revalidatePath("/admin/settings");
    return { success: true, data: { ...before, ...validated.values } };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update settings" };
  }
}
