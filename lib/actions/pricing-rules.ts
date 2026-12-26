/**
 * Versioned pricing-rule server actions, gated on `pricing.manage`.
 * Requirements: 13.3, 13.4
 *
 * A rule version is immutable (migration 010). Editing inserts a new row with
 * version + 1 under the same rule_key and supersedes the previous row. The
 * "one active version per rule_key" index forces the old row to be deactivated
 * before the new one is inserted; if the insert fails the old row is restored.
 * Every change is audited.
 */
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { logAudit } from "@/lib/audit/audit-logger";
import {
  PRICING_MANAGE_PERMISSION,
  parseDateRangeLiteral,
  toDateRangeLiteral,
  validatePricingRuleInput,
  type PricingRuleInput,
} from "@/lib/pricing/admin-validation";

type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
};

export interface PricingRuleRow {
  id: string;
  ruleKey: string;
  version: number;
  scope: string;
  vehicleId: string | null;
  categoryId: string | null;
  serviceType: string | null;
  unit: string;
  segment: string;
  amountKobo: number | null;
  adjustmentPercent: number | null;
  dateStart: string | null;
  dateEnd: string | null;
  dayOfWeek: number[] | null;
  priority: number;
  isActive: boolean;
  supersededBy: string | null;
  createdAt: string;
}

export interface PricingRulesData {
  rules: PricingRuleRow[];
  vehicles: { id: string; name: string }[];
  categories: { id: string; name: string }[];
}

function mapRow(r: any): PricingRuleRow {
  const range = parseDateRangeLiteral(r.date_range);
  return {
    id: r.id,
    ruleKey: r.rule_key,
    version: r.version,
    scope: r.scope,
    vehicleId: r.vehicle_id,
    categoryId: r.category_id,
    serviceType: r.service_type,
    unit: r.unit,
    segment: r.segment,
    amountKobo: r.amount_kobo == null ? null : Number(r.amount_kobo),
    adjustmentPercent: r.adjustment_percent == null ? null : Number(r.adjustment_percent),
    dateStart: range?.start ?? null,
    dateEnd: range?.end ?? null,
    dayOfWeek: r.day_of_week ?? null,
    priority: r.priority,
    isActive: r.is_active,
    supersededBy: r.superseded_by,
    createdAt: r.created_at,
  };
}

/** Audit snapshot of a rule row (stable field names). */
function auditShape(r: PricingRuleRow): Record<string, unknown> {
  const { createdAt: _c, supersededBy: _s, ...rest } = r;
  return rest;
}

function insertPayload(v: PricingRuleInput, extra: Record<string, unknown>) {
  return {
    scope: v.scope,
    vehicle_id: v.vehicleId,
    category_id: v.categoryId,
    service_type: v.serviceType,
    unit: v.unit,
    segment: v.segment,
    amount_kobo: v.amountKobo,
    adjustment_percent: v.adjustmentPercent,
    date_range: toDateRangeLiteral(v.dateStart, v.dateEnd),
    day_of_week: v.dayOfWeek,
    priority: v.priority,
    is_active: v.isActive,
    ...extra,
  };
}

export async function getPricingRules(): Promise<ActionResult<PricingRulesData>> {
  const guard = await guardPermission(PRICING_MANAGE_PERMISSION, "getPricingRules");
  if (!guard.ok) return { success: false, error: guard.error };
  try {
    const supabase: any = await createClient();
    const [rules, vehicles, categories] = await Promise.all([
      supabase.from("pricing_rules").select("*").order("created_at", { ascending: false }),
      supabase.from("vehicles").select("id, name").order("name"),
      supabase.from("vehicle_categories").select("id, name").order("display_order"),
    ]);
    if (rules.error) throw new Error(rules.error.message);
    return {
      success: true,
      data: {
        rules: (rules.data ?? []).map(mapRow),
        vehicles: vehicles.data ?? [],
        categories: categories.data ?? [],
      },
    };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to load pricing rules" };
  }
}

export async function createPricingRule(
  input: Record<string, unknown>,
): Promise<ActionResult<PricingRuleRow>> {
  const guard = await guardPermission(PRICING_MANAGE_PERMISSION, "createPricingRule");
  if (!guard.ok) return { success: false, error: guard.error };

  const validated = validatePricingRuleInput(input);
  if (!validated.ok) {
    return { success: false, error: Object.values(validated.errors).join("; "), fieldErrors: validated.errors };
  }

  try {
    const supabase: any = await createClient();
    const { data, error } = await supabase
      .from("pricing_rules")
      .insert(insertPayload(validated.value, { version: 1, created_by: guard.userId }))
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const row = mapRow(data);
    await logAudit({
      actorId: guard.userId,
      action: "create",
      resourceType: "pricing_rules",
      resourceId: row.id,
      before: null,
      after: auditShape(row),
    });
    revalidatePath("/admin/pricing");
    return { success: true, data: row };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to create pricing rule" };
  }
}

/** Edit = new version. `ruleId` must be the current (unsuperseded) version. */
export async function updatePricingRule(
  ruleId: string,
  input: Record<string, unknown>,
): Promise<ActionResult<PricingRuleRow>> {
  const guard = await guardPermission(PRICING_MANAGE_PERMISSION, "updatePricingRule");
  if (!guard.ok) return { success: false, error: guard.error };

  const validated = validatePricingRuleInput(input);
  if (!validated.ok) {
    return { success: false, error: Object.values(validated.errors).join("; "), fieldErrors: validated.errors };
  }

  try {
    const supabase: any = await createClient();
    const { data: current, error: loadError } = await supabase
      .from("pricing_rules")
      .select("*")
      .eq("id", ruleId)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!current) return { success: false, error: "Pricing rule not found" };
    if (current.superseded_by) {
      return { success: false, error: "This version has been superseded; edit the latest version" };
    }
    const before = mapRow(current);

    // Free the one-active-version slot, then insert the new version.
    if (current.is_active) {
      const { error } = await supabase.from("pricing_rules").update({ is_active: false }).eq("id", ruleId);
      if (error) throw new Error(error.message);
    }
    const { data: inserted, error: insertError } = await supabase
      .from("pricing_rules")
      .insert(
        insertPayload(validated.value, {
          rule_key: current.rule_key,
          version: current.version + 1,
          created_by: guard.userId,
        }),
      )
      .select("*")
      .single();
    if (insertError) {
      if (current.is_active) {
        await supabase.from("pricing_rules").update({ is_active: true }).eq("id", ruleId);
      }
      throw new Error(insertError.message);
    }
    const { error: linkError } = await supabase
      .from("pricing_rules")
      .update({ superseded_by: inserted.id, is_active: false })
      .eq("id", ruleId);
    if (linkError) throw new Error(linkError.message);

    const after = mapRow(inserted);
    await logAudit({
      actorId: guard.userId,
      action: "update",
      resourceType: "pricing_rules",
      resourceId: after.id,
      before: { ...auditShape(before), isActive: before.isActive },
      after: { ...auditShape(after), supersedes: before.id },
    });
    revalidatePath("/admin/pricing");
    return { success: true, data: after };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update pricing rule" };
  }
}

/** Activate or deactivate the current version of a rule (no new version). */
export async function setPricingRuleActive(
  ruleId: string,
  isActive: boolean,
): Promise<ActionResult<PricingRuleRow>> {
  const guard = await guardPermission(PRICING_MANAGE_PERMISSION, "setPricingRuleActive");
  if (!guard.ok) return { success: false, error: guard.error };
  if (typeof isActive !== "boolean") return { success: false, error: "isActive must be a boolean" };

  try {
    const supabase: any = await createClient();
    const { data: current, error: loadError } = await supabase
      .from("pricing_rules")
      .select("*")
      .eq("id", ruleId)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!current) return { success: false, error: "Pricing rule not found" };
    if (current.superseded_by) {
      return { success: false, error: "Superseded versions cannot be changed" };
    }
    if (current.is_active === isActive) return { success: true, data: mapRow(current) };

    const { data, error } = await supabase
      .from("pricing_rules")
      .update({ is_active: isActive })
      .eq("id", ruleId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const row = mapRow(data);
    await logAudit({
      actorId: guard.userId,
      action: "update",
      resourceType: "pricing_rules",
      resourceId: row.id,
      changes: { isActive: { old: !isActive, new: isActive } },
    });
    revalidatePath("/admin/pricing");
    return { success: true, data: row };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update pricing rule" };
  }
}
