import {
  CHAUFFEUR_SERVICE_TYPES,
  SERVICE_TYPES,
  type BookingRequest,
  type BookingSettings,
  type RentalWindow,
  type ValidationError,
  type ValidationResult,
  type VehicleCompat,
} from "./types";

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;

const isValidDate = (d: unknown): d is Date => d instanceof Date && !Number.isNaN(d.getTime());
const blank = (s: string | null | undefined) => !s || s.trim().length === 0;

const selfDriveAllowed = (vehicle: VehicleCompat, policyEnabled: boolean | undefined) =>
  vehicle.selfDriveAvailable && policyEnabled !== false;

export type ServiceMode = "self_drive" | "chauffeur_driven";

/**
 * Service modes a vehicle offers (Phase 2 Req 19.7, 19.8): self-drive needs both
 * the vehicle and the Self_Drive_Policy; chauffeur needs the vehicle only.
 */
export function allowedServiceModes(
  vehicle: Pick<VehicleCompat, "selfDriveAvailable" | "chauffeurAvailable">,
  selfDriveEnabled: boolean,
): ServiceMode[] {
  const modes: ServiceMode[] = [];
  if (vehicle.selfDriveAvailable && selfDriveEnabled) modes.push("self_drive");
  if (vehicle.chauffeurAvailable) modes.push("chauffeur_driven");
  return modes;
}

/** Pure validation of a booking request (Requirements 6.3-6.10). */
export function validateBookingRequest(
  req: BookingRequest,
  vehicle: VehicleCompat,
  settings: BookingSettings,
  now: Date
): ValidationResult {
  const errors: ValidationError[] = [];
  let earliestPickupAt: Date | undefined;

  if (!(SERVICE_TYPES as readonly string[]).includes(req.serviceType)) {
    errors.push({ code: "SERVICE_TYPE_INVALID", message: "Select a valid service type", field: "serviceType" });
  }

  // 6.3
  if (blank(req.pickupLocation)) {
    errors.push({ code: "PICKUP_LOCATION_REQUIRED", message: "Pickup location is required", field: "pickupLocation" });
  }
  if (blank(req.dropoffLocation)) {
    errors.push({ code: "DROPOFF_LOCATION_REQUIRED", message: "Drop-off location is required", field: "dropoffLocation" });
  }

  // 6.4
  if (req.serviceType === "airport_pickup") {
    if (blank(req.flightNumber)) {
      errors.push({ code: "FLIGHT_NUMBER_REQUIRED", message: "Flight number is required for airport pickup", field: "flightNumber" });
    }
    if (!isValidDate(req.flightArrivalAt)) {
      errors.push({ code: "FLIGHT_ARRIVAL_REQUIRED", message: "Flight arrival time is required for airport pickup", field: "flightArrivalAt" });
    }
  }

  // Phase 2 Req 13.11: sample listings are not bookable
  if (vehicle.isSample === true) {
    errors.push({ code: "VEHICLE_NOT_BOOKABLE", message: "This is a sample listing and cannot be booked. Please enquire instead", field: "vehicleId" });
  }

  // 6.6 / Phase 2 Req 19.11
  if (req.serviceType === "self_drive" && !selfDriveAllowed(vehicle, settings.selfDriveEnabled)) {
    errors.push({ code: "VEHICLE_NOT_SELF_DRIVE", message: "This vehicle is chauffeur-driven only", field: "vehicleId" });
  }
  if (CHAUFFEUR_SERVICE_TYPES.has(req.serviceType) && !vehicle.chauffeurAvailable) {
    errors.push({ code: "VEHICLE_NOT_CHAUFFEUR", message: "This vehicle is not available with a chauffeur", field: "vehicleId" });
  }

  if (!isValidDate(req.pickupAt) || !isValidDate(req.returnAt) || !isValidDate(now)) {
    errors.push({ code: "INVALID_DATE", message: "Pickup and return times must be valid", field: "pickupAt" });
    return { valid: false, errors };
  }

  // 6.8
  const earliest = new Date(now.getTime() + settings.minLeadTimeMinutes * MS_PER_MINUTE);
  if (req.pickupAt.getTime() < earliest.getTime()) {
    earliestPickupAt = earliest;
    errors.push({
      code: "PICKUP_TOO_SOON",
      message: `Earliest allowed pickup time is ${earliest.toISOString()}`,
      field: "pickupAt",
    });
  }

  // 6.9
  const durationMs = req.returnAt.getTime() - req.pickupAt.getTime();
  if (durationMs <= 0) {
    errors.push({ code: "RETURN_NOT_AFTER_PICKUP", message: "Return time must be after pickup time", field: "returnAt" });
  } else {
    // 6.5
    if (req.serviceType === "hourly_chauffeur") {
      if (durationMs % MS_PER_HOUR !== 0) {
        errors.push({ code: "HOURLY_NOT_WHOLE_HOURS", message: "Hourly bookings must be a whole number of hours", field: "returnAt" });
      } else if (durationMs / MS_PER_HOUR < settings.minHourlyHours) {
        errors.push({
          code: "HOURLY_BELOW_MINIMUM",
          message: `Hourly bookings must be at least ${settings.minHourlyHours} hours`,
          field: "returnAt",
        });
      }
    }
    // 6.10
    if (durationMs > settings.maxRentalHours * MS_PER_HOUR) {
      errors.push({
        code: "DURATION_EXCEEDS_MAXIMUM",
        message: `Rental cannot be longer than ${settings.maxRentalHours} hours`,
        field: "returnAt",
      });
    }
  }

  if (errors.length === 0) return { valid: true, errors: [] };
  return earliestPickupAt ? { valid: false, errors, earliestPickupAt } : { valid: false, errors };
}

/**
 * Duration in hours and billable days (Requirement 6.11).
 * billableDays = max(1, ceil((hours * 60 - graceMinutes) / 1440)).
 */
export function computeDuration(
  window: RentalWindow,
  graceMinutes: number
): { hours: number; billableDays: number } {
  const minutes = (window.returnAt.getTime() - window.pickupAt.getTime()) / MS_PER_MINUTE;
  const hours = minutes / 60;
  const billableDays = Math.max(1, Math.ceil((minutes - graceMinutes) / 1440));
  return { hours, billableDays };
}
