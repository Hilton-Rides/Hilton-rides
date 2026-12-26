/**
 * Pure helpers for the details-page `BookingForm` and the booking-flow prefill
 * (Requirements 19.7, 19.8, 19.10). No I/O and no reads of the current time:
 * callers pass `now`.
 *
 * Date-time values use the `<input type="datetime-local">` format
 * `YYYY-MM-DDTHH:mm` and are read as Africa/Lagos wall-clock time, the same
 * convention the booking flow uses for its pickup and return times.
 */
import { lagosInstant } from "@/lib/booking/ui";
import { CHAUFFEUR_SERVICE_TYPES, SERVICE_TYPES, type ServiceType } from "@/lib/booking/types";
import type { ServiceMode } from "@/lib/booking/validation";
import { LOCALE, TZ } from "@/lib/format/locale";
import type { BookingWindow } from "./types";

/** Query parameters the booking flow reads to prefill step 1. */
export const BOOKING_PREFILL_PARAMS = {
  pickup: "pickup",
  return: "return",
  service: "service",
} as const;

export const SERVICE_MODE_LABELS: Record<ServiceMode, string> = {
  self_drive: "Self-drive",
  chauffeur_driven: "Chauffeur-driven",
};

export const CHAUFFEUR_ONLY_NOTICE = "This vehicle is chauffeur-driven only";

const SERVICE_MODES: readonly ServiceMode[] = ["self_drive", "chauffeur_driven"];

const DATE_TIME_LOCAL = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/;

const lagosParts = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** `now` as an Africa/Lagos `YYYY-MM-DDTHH:mm` value, e.g. for an input `min`. */
export function lagosDateTimeLocal(now: Date): string {
  const parts = Object.fromEntries(
    lagosParts.formatToParts(now).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Split a `YYYY-MM-DDTHH:mm` Lagos value; null when malformed or not a real time. */
export function parseLagosDateTimeLocal(
  value: string | null | undefined,
): { ymd: string; hm: string; iso: string } | null {
  if (typeof value !== "string") return null;
  const match = DATE_TIME_LOCAL.exec(value);
  if (!match) return null;
  const [, ymd, hm] = match;
  const iso = lagosInstant(ymd, hm);
  // Reject dates that Date silently rolls over, e.g. 2025-02-30.
  if (!iso || lagosDateTimeLocal(new Date(iso)) !== value) return null;
  return { ymd, hm, iso };
}

export interface BookingFormValues {
  pickup: string;
  return: string;
  serviceMode: ServiceMode;
}

export type BookingFormErrors = Partial<Record<"pickup" | "return" | "serviceMode", string>>;

/** Field errors for the details booking form; empty when the values can be submitted. */
export function validateBookingForm(
  values: BookingFormValues,
  allowedModes: readonly ServiceMode[],
  now: Date,
): BookingFormErrors {
  const errors: BookingFormErrors = {};
  const pickup = parseLagosDateTimeLocal(values.pickup);
  const ret = parseLagosDateTimeLocal(values.return);

  if (!values.pickup) errors.pickup = "Choose a pickup date and time";
  else if (!pickup) errors.pickup = "Enter a valid pickup date and time";
  else if (new Date(pickup.iso).getTime() < now.getTime())
    errors.pickup = "Pickup must be in the future";

  if (!values.return) errors.return = "Choose a return date and time";
  else if (!ret) errors.return = "Enter a valid return date and time";
  else if (pickup && new Date(ret.iso).getTime() <= new Date(pickup.iso).getTime())
    errors.return = "Return must be after pickup";

  if (!allowedModes.includes(values.serviceMode))
    errors.serviceMode = "Choose an available service";

  return errors;
}

/** URL that starts the existing booking flow for `vehicleId` with the form values. */
export function bookingHref(vehicleId: string, values: BookingFormValues): string {
  const params = new URLSearchParams({
    [BOOKING_PREFILL_PARAMS.pickup]: values.pickup,
    [BOOKING_PREFILL_PARAMS.return]: values.return,
    [BOOKING_PREFILL_PARAMS.service]: values.serviceMode,
  });
  return `/booking/${encodeURIComponent(vehicleId)}?${params.toString()}`;
}

/**
 * Booking-flow URL for `vehicleId` prefilled with a Fleet_Page window. The
 * ISO instants become Lagos `YYYY-MM-DDTHH:mm` values (seconds are dropped),
 * the format `parseBookingPrefill` reads.
 */
export function bookingPrefillHref(
  vehicleId: string,
  window: BookingWindow,
  serviceMode?: ServiceMode,
): string {
  const params = new URLSearchParams({
    [BOOKING_PREFILL_PARAMS.pickup]: lagosDateTimeLocal(new Date(window.pickupAt)),
    [BOOKING_PREFILL_PARAMS.return]: lagosDateTimeLocal(new Date(window.returnAt)),
  });
  if (serviceMode) params.set(BOOKING_PREFILL_PARAMS.service, serviceMode);
  return `/booking/${encodeURIComponent(vehicleId)}?${params.toString()}`;
}

/** True when chauffeur-driven is the only Service_Mode on offer (Req 19.8). */
export function isChauffeurOnly(modes: readonly ServiceMode[]): boolean {
  return modes.length === 1 && modes[0] === "chauffeur_driven";
}

/**
 * Booking-flow step 1 service types for the Service_Modes from
 * `allowedServiceModes` (Req 19.7, 19.8): `self_drive` only when self-drive is
 * allowed, the chauffeur service types only when chauffeur-driven is allowed.
 * The Phase 1 rental-duration types (daily, weekly, monthly, corporate) carry no
 * Service_Mode and are offered as before.
 */
export function serviceTypesForModes(modes: readonly ServiceMode[]): ServiceType[] {
  const selfDrive = modes.includes("self_drive");
  const chauffeur = modes.includes("chauffeur_driven");
  return SERVICE_TYPES.filter((t) => {
    if (t === "self_drive") return selfDrive;
    if (CHAUFFEUR_SERVICE_TYPES.has(t)) return chauffeur;
    return true;
  });
}

/**
 * The step 1 service type to show: `current` when it is still offered,
 * otherwise the booking store default (`daily_rental`) or the first option.
 */
export function offeredServiceType(
  current: ServiceType,
  options: readonly ServiceType[],
): ServiceType {
  if (options.includes(current)) return current;
  return options.includes("daily_rental") ? "daily_rental" : (options[0] ?? current);
}

/** Booking-flow step 1 values read from the URL. */
export interface BookingPrefill {
  /** Set only when both times are valid and return is after pickup. */
  window: { startYmd: string; pickupTime: string; endYmd: string; returnTime: string } | null;
  /** Set only when the mode is one the vehicle allows. */
  serviceType: ServiceMode | null;
}

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The requested service mode, if the URL names a known one. */
export function requestedServiceMode(params: SearchParams): ServiceMode | null {
  const service = first(params[BOOKING_PREFILL_PARAMS.service]);
  return SERVICE_MODES.find((m) => m === service) ?? null;
}

/**
 * Read the prefill from booking-page search params. Invalid or missing values
 * are dropped so the flow starts exactly as it did before; returns null when
 * nothing usable is present.
 */
export function parseBookingPrefill(
  params: SearchParams,
  allowedModes: readonly ServiceMode[],
): BookingPrefill | null {
  const pickup = parseLagosDateTimeLocal(first(params[BOOKING_PREFILL_PARAMS.pickup]));
  const ret = parseLagosDateTimeLocal(first(params[BOOKING_PREFILL_PARAMS.return]));
  const window =
    pickup && ret && new Date(ret.iso).getTime() > new Date(pickup.iso).getTime()
      ? { startYmd: pickup.ymd, pickupTime: pickup.hm, endYmd: ret.ymd, returnTime: ret.hm }
      : null;
  const mode = requestedServiceMode(params);
  const serviceType = mode && allowedModes.includes(mode) ? mode : null;
  return window || serviceType ? { window, serviceType } : null;
}
