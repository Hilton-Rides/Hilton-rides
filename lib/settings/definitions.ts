/**
 * System settings: keys, defaults, allowed ranges, validation and the mapping
 * onto BookingSettings (platform-foundation Requirement 22). Pure; no I/O.
 * Keys and defaults match supabase/migrations/009_system_settings.sql.
 */
import type { BookingSettings } from "@/lib/booking/types";

export const SETTINGS_MANAGE_PERMISSION = "settings.manage" as const;

export const PAYMENT_PLANS = ["full", "deposit"] as const;
export const PAYMENT_PROVIDERS = ["paystack", "flutterwave"] as const;

export interface SystemSettings {
  bufferMinutes: number;
  holdDurationMinutes: number;
  paymentWindowMinutes: number;
  minLeadTimeMinutes: number;
  maxRentalDays: number;
  minHourlyHours: number;
  graceMinutes: number;
  /** "HH:mm" Africa/Lagos. */
  defaultPickupTime: string;
  defaultReturnTime: string;
  /** Percent, e.g. 7.5. */
  taxRatePercent: number;
  /** Kobo. */
  defaultSecurityDeposit: number;
  paymentPlan: (typeof PAYMENT_PLANS)[number];
  /** Percent of the total due up front under the deposit plan. */
  depositPercentage: number;
  enabledPaymentProviders: (typeof PAYMENT_PROVIDERS)[number][];
  guestCheckoutEnabled: boolean;
  /** Self_Drive_Policy: when false, self-drive rentals are switched off. */
  selfDriveEnabled: boolean;
  businessLegalName: string;
  businessAddress: string;
}

export type SettingName = keyof SystemSettings;

type Kind =
  | { type: "int"; min: number; max: number }
  | { type: "number"; min: number; max: number }
  | { type: "time" }
  | { type: "enum"; values: readonly string[] }
  | { type: "enumList"; values: readonly string[] }
  | { type: "boolean" }
  | { type: "text"; maxLength: number };

export interface SettingDefinition {
  name: SettingName;
  key: string;
  label: string;
  kind: Kind;
  default: SystemSettings[SettingName];
}

const def = (
  name: SettingName,
  key: string,
  label: string,
  kind: Kind,
  defaultValue: SystemSettings[SettingName],
): SettingDefinition => ({ name, key, label, kind, default: defaultValue });

export const SETTING_DEFINITIONS: readonly SettingDefinition[] = [
  def("bufferMinutes", "buffer_minutes", "Default buffer (minutes)", { type: "int", min: 0, max: 1440 }, 60),
  def("holdDurationMinutes", "hold_duration_minutes", "Hold duration (minutes)", { type: "int", min: 5, max: 1440 }, 30),
  def("paymentWindowMinutes", "payment_window_minutes", "Payment window (minutes)", { type: "int", min: 5, max: 1440 }, 60),
  def("minLeadTimeMinutes", "min_lead_time_minutes", "Minimum lead time (minutes)", { type: "int", min: 0, max: 43200 }, 120),
  def("maxRentalDays", "max_rental_days", "Maximum rental (days)", { type: "int", min: 1, max: 365 }, 30),
  def("minHourlyHours", "min_hourly_hours", "Minimum hourly booking (hours)", { type: "int", min: 1, max: 24 }, 4),
  def("graceMinutes", "grace_minutes", "Billable-day grace (minutes)", { type: "int", min: 0, max: 720 }, 60),
  def("defaultPickupTime", "default_pickup_time", "Default pickup time (Africa/Lagos)", { type: "time" }, "09:00"),
  def("defaultReturnTime", "default_return_time", "Default return time (Africa/Lagos)", { type: "time" }, "18:00"),
  def("taxRatePercent", "tax_rate_percent", "Tax rate (%)", { type: "number", min: 0, max: 100 }, 7.5),
  def("defaultSecurityDeposit", "default_security_deposit", "Default security deposit (kobo)", { type: "int", min: 0, max: 100_000_000_00 }, 0),
  def("paymentPlan", "payment_plan", "Payment plan", { type: "enum", values: PAYMENT_PLANS }, "full"),
  def("depositPercentage", "deposit_percentage", "Deposit percentage (%)", { type: "number", min: 1, max: 100 }, 30),
  def("enabledPaymentProviders", "enabled_payment_providers", "Enabled payment providers", { type: "enumList", values: PAYMENT_PROVIDERS }, ["paystack"]),
  def("guestCheckoutEnabled", "guest_checkout_enabled", "Guest checkout enabled", { type: "boolean" }, false),
  def("selfDriveEnabled", "self_drive_enabled", "Self-drive rentals enabled", { type: "boolean" }, true),
  def("businessLegalName", "business_legal_name", "Business legal name", { type: "text", maxLength: 200 }, "Hilton Rides"),
  def("businessAddress", "business_address", "Business address", { type: "text", maxLength: 500 }, ""),
];

const BY_NAME = new Map(SETTING_DEFINITIONS.map((d) => [d.name, d]));
const BY_KEY = new Map(SETTING_DEFINITIONS.map((d) => [d.key, d]));

export const DEFAULT_SETTINGS: SystemSettings = Object.fromEntries(
  SETTING_DEFINITIONS.map((d) => [d.name, d.default]),
) as unknown as SystemSettings;

export function getSettingDefinition(name: string): SettingDefinition | undefined {
  return BY_NAME.get(name as SettingName);
}

/** Human-readable allowed range/format for a definition (used in messages). */
export function describeRange(d: SettingDefinition): string {
  const k = d.kind;
  switch (k.type) {
    case "int":
      return `a whole number between ${k.min} and ${k.max}`;
    case "number":
      return `a number between ${k.min} and ${k.max}`;
    case "time":
      return "a time between 00:00 and 23:59 (HH:mm)";
    case "enum":
      return `one of: ${k.values.join(", ")}`;
    case "enumList":
      return `a non-empty list of: ${k.values.join(", ")}`;
    case "boolean":
      return "true or false";
    case "text":
      return `text of at most ${k.maxLength} characters`;
  }
}

export type ValidationOutcome =
  | { ok: true; value: SystemSettings[SettingName] }
  | { ok: false; message: string };

/** Validate one value; the failure message states the allowed range. */
export function validateSetting(name: string, value: unknown): ValidationOutcome {
  const d = getSettingDefinition(name);
  if (!d) return { ok: false, message: `Unknown setting: ${name}` };
  const fail = (): ValidationOutcome => ({
    ok: false,
    message: `${d.label} must be ${describeRange(d)}`,
  });
  const k = d.kind;
  switch (k.type) {
    case "int":
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) return fail();
      if (k.type === "int" && !Number.isInteger(value)) return fail();
      if (value < k.min || value > k.max) return fail();
      return { ok: true, value };
    }
    case "time":
      return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
        ? { ok: true, value }
        : fail();
    case "enum":
      return typeof value === "string" && k.values.includes(value)
        ? { ok: true, value: value as SystemSettings[SettingName] }
        : fail();
    case "enumList": {
      if (
        !Array.isArray(value) ||
        value.length === 0 ||
        !value.every((v) => typeof v === "string" && k.values.includes(v))
      ) {
        return fail();
      }
      return { ok: true, value: Array.from(new Set(value)) as SystemSettings[SettingName] };
    }
    case "boolean":
      return typeof value === "boolean" ? { ok: true, value } : fail();
    case "text": {
      if (typeof value !== "string") return fail();
      const trimmed = value.trim();
      if (trimmed.length > k.maxLength) return fail();
      // Legal name is required; the address may be empty.
      if (name === "businessLegalName" && trimmed.length === 0) {
        return { ok: false, message: `${d.label} is required (${describeRange(d)})` };
      }
      return { ok: true, value: trimmed };
    }
  }
}

/** Validate a partial update; returns validated values or per-field messages. */
export function validateSettingsUpdate(
  update: Record<string, unknown>,
):
  | { ok: true; values: Partial<SystemSettings> }
  | { ok: false; errors: Record<string, string> } {
  const values: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const [name, raw] of Object.entries(update)) {
    const r = validateSetting(name, raw);
    if (r.ok) values[name] = r.value;
    else errors[name] = r.message;
  }
  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, values: values as Partial<SystemSettings> };
}

/** Build SystemSettings from stored rows; missing/invalid rows fall back to defaults. */
export function settingsFromRows(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
): SystemSettings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    const d = BY_KEY.get(row.key);
    if (!d) continue;
    const r = validateSetting(d.name, row.value);
    if (r.ok) out[d.name] = r.value;
  }
  return out as unknown as SystemSettings;
}

/** Map system settings onto the booking engine's BookingSettings. */
export function toBookingSettings(s: SystemSettings): BookingSettings {
  return {
    // Self_Drive_Policy for validateBookingRequest (Phase 2 Req 19.11).
    selfDriveEnabled: s.selfDriveEnabled,
    minHourlyHours: s.minHourlyHours,
    minLeadTimeMinutes: s.minLeadTimeMinutes,
    maxRentalHours: s.maxRentalDays * 24,
    graceMinutes: s.graceMinutes,
  };
}

export function settingKey(name: SettingName): string {
  return BY_NAME.get(name)!.key;
}
