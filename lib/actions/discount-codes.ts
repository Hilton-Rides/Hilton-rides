/**
 * Discount code server actions, gated on `promotions.manage`.
 * Requirements: 14.1, 14.2
 *
 * Codes are case-insensitively unique (CITEXT); a duplicate is returned as a
 * field error on `code`. Codes are deactivated rather than deleted so used
 * codes keep their booking references. Every change is audited.
 */
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { logAudit } from "@/lib/audit/audit-logger";
import {
  PROMOTIONS_MANAGE_PERMISSION,
  validateDiscountCodeInput,
  type DiscountCodeInput,
} from "@/lib/pricing/admin-validation";

type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
};

export interface DiscountCodeRow {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  validFrom: string | null;
  validTo: string | null;
  minSubtotalKobo: number;
  maxDiscountKobo: number | null;
  totalLimit: number | null;
  perCustomerLimit: number | null;
  serviceTypes: string[];
  categoryIds: string[];
  usedCount: number;
  isActive: boolean;
}

export interface DiscountCodesData {
  codes: DiscountCodeRow[];
  categories: { id: string; name: string }[];
}

function mapRow(r: any): DiscountCodeRow {
  return {
    id: r.id,
    code: String(r.code),
    type: r.type,
    value: Number(r.value),
    validFrom: r.valid_from,
    validTo: r.valid_to,
    minSubtotalKobo: Number(r.min_subtotal_kobo),
    maxDiscountKobo: r.max_discount_kobo == null ? null : Number(r.max_discount_kobo),
    totalLimit: r.total_limit,
    perCustomerLimit: r.per_customer_limit,
    serviceTypes: r.applies_to?.service_types ?? [],
    categoryIds: r.applies_to?.category_ids ?? [],
    usedCount: r.used_count,
    isActive: r.is_active,
  };
}

function toDb(v: DiscountCodeInput) {
  return {
    code: v.code,
    type: v.type,
    value: v.value,
    valid_from: v.validFrom ? v.validFrom.toISOString() : null,
    valid_to: v.validTo ? v.validTo.toISOString() : null,
    min_subtotal_kobo: v.minSubtotalKobo,
    max_discount_kobo: v.maxDiscountKobo,
    total_limit: v.totalLimit,
    per_customer_limit: v.perCustomerLimit,
    applies_to: v.appliesTo,
    is_active: v.isActive,
  };
}

function auditShape(r: DiscountCodeRow): Record<string, unknown> {
  const { id: _id, usedCount: _u, ...rest } = r;
  return rest;
}

const DUPLICATE_MESSAGE = "This code already exists (codes are not case-sensitive)";

function dbError(error: { code?: string; message: string }): ActionResult<never> {
  if (error.code === "23505") {
    return { success: false, error: DUPLICATE_MESSAGE, fieldErrors: { code: DUPLICATE_MESSAGE } };
  }
  return { success: false, error: error.message };
}

export async function getDiscountCodes(): Promise<ActionResult<DiscountCodesData>> {
  const guard = await guardPermission(PROMOTIONS_MANAGE_PERMISSION, "getDiscountCodes");
  if (!guard.ok) return { success: false, error: guard.error };
  try {
    const supabase: any = await createClient();
    const [codes, categories] = await Promise.all([
      supabase.from("discount_codes").select("*").order("created_at", { ascending: false }),
      supabase.from("vehicle_categories").select("id, name").order("display_order"),
    ]);
    if (codes.error) throw new Error(codes.error.message);
    return {
      success: true,
      data: { codes: (codes.data ?? []).map(mapRow), categories: categories.data ?? [] },
    };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to load discount codes" };
  }
}

export async function createDiscountCode(
  input: Record<string, unknown>,
): Promise<ActionResult<DiscountCodeRow>> {
  const guard = await guardPermission(PROMOTIONS_MANAGE_PERMISSION, "createDiscountCode");
  if (!guard.ok) return { success: false, error: guard.error };

  const validated = validateDiscountCodeInput(input);
  if (!validated.ok) {
    return { success: false, error: Object.values(validated.errors).join("; "), fieldErrors: validated.errors };
  }

  try {
    const supabase: any = await createClient();
    const { data, error } = await supabase
      .from("discount_codes")
      .insert({ ...toDb(validated.value), created_by: guard.userId })
      .select("*")
      .single();
    if (error) return dbError(error);
    const row = mapRow(data);
    await logAudit({
      actorId: guard.userId,
      action: "create",
      resourceType: "discount_codes",
      resourceId: row.id,
      before: null,
      after: auditShape(row),
    });
    revalidatePath("/admin/discount-codes");
    return { success: true, data: row };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to create discount code" };
  }
}

export async function updateDiscountCode(
  id: string,
  input: Record<string, unknown>,
): Promise<ActionResult<DiscountCodeRow>> {
  const guard = await guardPermission(PROMOTIONS_MANAGE_PERMISSION, "updateDiscountCode");
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const supabase: any = await createClient();
    const { data: current, error: loadError } = await supabase
      .from("discount_codes")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!current) return { success: false, error: "Discount code not found" };

    const validated = validateDiscountCodeInput(input, { currentUsedCount: current.used_count });
    if (!validated.ok) {
      return { success: false, error: Object.values(validated.errors).join("; "), fieldErrors: validated.errors };
    }

    const { data, error } = await supabase
      .from("discount_codes")
      .update(toDb(validated.value))
      .eq("id", id)
      .select("*")
      .single();
    if (error) return dbError(error);

    await logAudit({
      actorId: guard.userId,
      action: "update",
      resourceType: "discount_codes",
      resourceId: id,
      before: auditShape(mapRow(current)),
      after: auditShape(mapRow(data)),
    });
    revalidatePath("/admin/discount-codes");
    return { success: true, data: mapRow(data) };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update discount code" };
  }
}

export async function setDiscountCodeActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult<DiscountCodeRow>> {
  const guard = await guardPermission(PROMOTIONS_MANAGE_PERMISSION, "setDiscountCodeActive");
  if (!guard.ok) return { success: false, error: guard.error };
  if (typeof isActive !== "boolean") return { success: false, error: "isActive must be a boolean" };

  try {
    const supabase: any = await createClient();
    const { data: current, error: loadError } = await supabase
      .from("discount_codes")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!current) return { success: false, error: "Discount code not found" };
    if (current.is_active === isActive) return { success: true, data: mapRow(current) };

    const { data, error } = await supabase
      .from("discount_codes")
      .update({ is_active: isActive })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await logAudit({
      actorId: guard.userId,
      action: "update",
      resourceType: "discount_codes",
      resourceId: id,
      changes: { isActive: { old: !isActive, new: isActive } },
    });
    revalidatePath("/admin/discount-codes");
    return { success: true, data: mapRow(data) };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update discount code" };
  }
}
