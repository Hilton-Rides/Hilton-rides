import "server-only";
/**
 * Server-side settings loader (Requirement 22.5). Reads with the service-role
 * client so booking/pricing code can use settings for any caller. Values are
 * read at call time, so bookings created after a change use the new values;
 * existing price snapshots are never touched.
 */
import { createServiceRoleClient } from "@/lib/supabase/service";
import type { BookingSettings } from "@/lib/booking/types";
import {
  DEFAULT_SETTINGS,
  settingsFromRows,
  toBookingSettings,
  type SystemSettings,
} from "./definitions";

export async function loadSystemSettings(): Promise<SystemSettings> {
  const { data, error } = await (createServiceRoleClient() as any)
    .from("system_settings")
    .select("key, value");
  if (error) throw new Error(`Failed to load settings: ${error.message}`);
  return settingsFromRows((data ?? []) as { key: string; value: unknown }[]);
}

export async function loadBookingSettings(): Promise<BookingSettings> {
  return toBookingSettings(await loadSystemSettings());
}

/**
 * Self_Drive_Policy (`self_drive_enabled`) for display decisions. Falls back to
 * the default (true) when settings cannot be loaded so pages still render; the
 * Booking_Engine re-reads the policy when a booking is quoted or created.
 */
export async function loadSelfDriveEnabled(): Promise<boolean> {
  try {
    return (await loadSystemSettings()).selfDriveEnabled !== false;
  } catch (error) {
    console.error("Could not read self_drive_enabled:", error);
    return DEFAULT_SETTINGS.selfDriveEnabled;
  }
}
