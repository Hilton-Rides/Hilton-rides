/**
 * Booking-related custom types
 * Requirements: 32.9
 */

import type {
  Booking,
  BookingExtra,
  Vehicle,
  Profile,
  Driver,
} from "./database.types";

// Extended booking with related data
export interface BookingWithDetails extends Booking {
  vehicle: Vehicle;
  customer: Profile;
  driver?: Driver | null;
  extras: BookingExtra[];
}

// Booking form data for multi-step wizard
export interface BookingFormData {
  vehicleId: string;
  startDate: Date;
  endDate: Date;
  chauffeurRequested: boolean;
  extras: BookingExtraInput[];
  guestInfo: GuestInfo;
}

// Guest information structure
export interface GuestInfo {
  roomNumber?: string;
  flightNumber?: string;
  arrivalTime?: string;
  specialRequests?: string;
}

// Booking extra input
export interface BookingExtraInput {
  extraType: "child_seat" | "insurance" | "wifi" | "gps" | "phone_charger";
  quantity: number;
  price: number;
}

// Booking pricing breakdown
export interface BookingPricing {
  basePrice: number;
  extrasPrice: number;
  seasonalMultiplier: number;
  loyaltyDiscount: number;
  totalAmount: number;
  rentalDays: number;
}

// Booking filter options
export interface BookingFilters {
  status?: Booking["status"];
  customerId?: string;
  vehicleId?: string;
  startDate?: string;
  endDate?: string;
}

// Booking statistics for admin dashboard
export interface BookingStats {
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
  averageBookingValue: number;
}
