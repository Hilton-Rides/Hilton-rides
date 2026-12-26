/**
 * Sample_Vehicle -> Live_Vehicle confirmation (premium-redesign task 10.4).
 * Requirement 13.9
 *
 * A Staff_User holding `vehicles.update` confirms a catalogue sample as real
 * fleet inventory by setting its daily rate. The rate and the live flag change
 * in one conditional UPDATE (`... WHERE id = $1 AND is_sample`), so both
 * columns change together and a second, concurrent confirmation changes
 * nothing. The change is recorded in the audit log; if the audit write fails
 * the vehicle is put back to its sample state so no unaudited change remains.
 */
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { getEffectivePermissions } from "@/lib/auth/server";
import { logAudit } from "@/lib/audit/audit-logger";
import { SampleConfirmationSchema } from "@/lib/validations/sample-confirmation.schema";

const PERMISSION = "vehicles.update" as const;
const VEHICLE_COLUMNS = "id, is_sample, price_per_day, current_slug";

type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
};

export interface ConfirmedSampleVehicle {
  id: string;
  isSample: false;
  pricePerDay: number;
}

interface VehicleRow {
  id: string;
  is_sample: boolean;
  price_per_day: number | string | null;
  current_slug: string | null;
}

const NOT_A_SAMPLE = "This vehicle is already live fleet inventory";

function toNumberOrNull(value: number | string | null): number | null {
  return value == null ? null : Number(value);
}

/**
 * Whether the signed-in user may confirm samples. Only decides whether the
 * admin UI shows the form; `confirmSampleVehicle` enforces the permission.
 */
export async function canConfirmSampleVehicles(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const permissions = await getEffectivePermissions(user.id, supabase);
    return permissions.has(PERMISSION);
  } catch {
    return false;
  }
}

export async function confirmSampleVehicle(
  vehicleId: string,
  dailyRate: number,
): Promise<ActionResult<ConfirmedSampleVehicle>> {
  const guard = await guardPermission(PERMISSION, "confirmSampleVehicle");
  if (!guard.ok) return { success: false, error: guard.error };

  const parsed = SampleConfirmationSchema.safeParse({ vehicleId, dailyRate });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "input");
      fieldErrors[key] ??= issue.message;
    }
    return { success: false, error: Object.values(fieldErrors).join("; "), fieldErrors };
  }
  const { vehicleId: id, dailyRate: rate } = parsed.data;

  try {
    const supabase: any = await createClient();

    const { data: current, error: loadError } = await supabase
      .from("vehicles")
      .select(VEHICLE_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (loadError) throw new Error(loadError.message);
    if (!current) return { success: false, error: "Vehicle not found" };
    const before = current as VehicleRow;
    if (!before.is_sample) return { success: false, error: NOT_A_SAMPLE };

    const { data: updated, error: updateError } = await supabase
      .from("vehicles")
      .update({ price_per_day: rate, is_sample: false })
      .eq("id", id)
      .eq("is_sample", true)
      .select(VEHICLE_COLUMNS)
      .maybeSingle();
    if (updateError) throw new Error(updateError.message);
    // No row: another confirmation won the race since the read above.
    if (!updated) return { success: false, error: NOT_A_SAMPLE };
    const after = updated as VehicleRow;

    try {
      await logAudit({
        actorId: guard.userId,
        action: "update",
        resourceType: "vehicles",
        resourceId: id,
        before: { isSample: true, pricePerDay: toNumberOrNull(before.price_per_day) },
        after: { isSample: false, pricePerDay: rate },
      });
    } catch (auditError) {
      // The audit record must not be lost: undo, unless someone changed it since.
      await supabase
        .from("vehicles")
        .update({ price_per_day: before.price_per_day, is_sample: true })
        .eq("id", id)
        .eq("is_sample", false)
        .eq("price_per_day", rate);
      throw auditError;
    }

    revalidatePath("/");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${id}`);
    const slug = after.current_slug ?? before.current_slug;
    if (slug) revalidatePath(`/fleet/${slug}`);
    revalidatePath("/admin/vehicles");

    return {
      success: true,
      data: { id, isSample: false, pricePerDay: rate },
    };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Failed to confirm vehicle",
    };
  }
}
