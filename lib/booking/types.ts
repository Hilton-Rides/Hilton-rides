/**
 * Booking domain types (pure; no I/O).
 * Status values match the CHECK constraint in supabase/migrations/008_booking_windows.sql.
 */

export const BOOKING_STATUSES = [
  "pending",
  "awaiting_payment",
  "confirmed",
  "assigned",
  "active",
  "in_progress",
  "completed",
  "cancelled",
  "refunded",
  "no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Matches bookings_service_type_check in migration 008. */
export const SERVICE_TYPES = [
  "chauffeur_driven",
  "airport_pickup",
  "airport_dropoff",
  "point_to_point",
  "hourly_chauffeur",
  "daily_rental",
  "weekly_rental",
  "monthly_rental",
  "corporate",
  "one_way_transfer",
  "round_trip",
  "hotel_pickup",
  "event_vip",
  "self_drive",
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

/** Service types that need a chauffeur-available vehicle (Requirement 6.7). */
export const CHAUFFEUR_SERVICE_TYPES: ReadonlySet<ServiceType> = new Set<ServiceType>([
  "chauffeur_driven",
  "airport_pickup",
  "airport_dropoff",
  "point_to_point",
  "hourly_chauffeur",
  "one_way_transfer",
  "round_trip",
  "hotel_pickup",
  "event_vip",
]);

export interface RentalWindow {
  pickupAt: Date;
  returnAt: Date;
}

export interface BookingRequest {
  serviceType: ServiceType;
  pickupAt: Date;
  returnAt: Date;
  pickupLocation?: string | null;
  dropoffLocation?: string | null;
  flightNumber?: string | null;
  flightArrivalAt?: Date | null;
}

export interface VehicleCompat {
  selfDriveAvailable: boolean;
  chauffeurAvailable: boolean;
  /** Sample_Vehicle listings cannot be booked (Phase 2 Req 13.11). Absent means live. */
  isSample?: boolean;
}

export interface BookingSettings {
  /** Self_Drive_Policy (Phase 2 Req 19.9). Absent means self-drive is permitted. */
  selfDriveEnabled?: boolean;
  /** Minimum hours for Hourly_Chauffeur bookings. */
  minHourlyHours: number;
  /** Minimum minutes between now and pickup. */
  minLeadTimeMinutes: number;
  /** Maximum rental duration in hours. */
  maxRentalHours: number;
  /** Grace period in minutes before a further billable day starts. */
  graceMinutes: number;
}

export type ValidationErrorCode =
  | "SERVICE_TYPE_INVALID"
  | "PICKUP_LOCATION_REQUIRED"
  | "DROPOFF_LOCATION_REQUIRED"
  | "FLIGHT_NUMBER_REQUIRED"
  | "FLIGHT_ARRIVAL_REQUIRED"
  | "HOURLY_NOT_WHOLE_HOURS"
  | "HOURLY_BELOW_MINIMUM"
  | "VEHICLE_NOT_SELF_DRIVE"
  | "VEHICLE_NOT_CHAUFFEUR"
  | "VEHICLE_NOT_BOOKABLE"
  | "PICKUP_TOO_SOON"
  | "RETURN_NOT_AFTER_PICKUP"
  | "DURATION_EXCEEDS_MAXIMUM"
  | "INVALID_DATE";

export interface ValidationError {
  code: ValidationErrorCode;
  message: string;
  field?: string;
}

export type ValidationResult =
  | { valid: true; errors: [] }
  | {
      valid: false;
      errors: ValidationError[];
      /** Set when PICKUP_TOO_SOON; the earliest allowed pickup time (Req 6.8). */
      earliestPickupAt?: Date;
    };

export type TransitionActor = "user" | "admin" | "system";
