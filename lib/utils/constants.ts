// Luxury color palette
export const COLORS = {
  black: "#000000",
  gold: "#D4AF37",
  cream: "#F5F0E1",
} as const;

// Loyalty tiers
export const LOYALTY_TIERS = {
  BRONZE: "bronze",
  SILVER: "silver",
  GOLD: "gold",
  PLATINUM: "platinum",
} as const;

// Booking statuses
export const BOOKING_STATUS = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  ACTIVE: "active",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;

// Vehicle types
export const VEHICLE_TYPES = {
  SEDAN: "sedan",
  SUV: "suv",
  LIMOUSINE: "limousine",
  LUXURY: "luxury",
} as const;

// Transmission types
export const TRANSMISSION_TYPES = {
  AUTOMATIC: "automatic",
  MANUAL: "manual",
} as const;

// User roles
export const USER_ROLES = {
  CUSTOMER: "customer",
  ADMIN: "admin",
} as const;

// Loyalty points calculation
export const LOYALTY_POINTS_PERCENTAGE = 0.02; // 2% of booking amount

// Extra types
export const EXTRA_TYPES = {
  CHILD_SEAT: "child_seat",
  INSURANCE: "insurance",
  WIFI: "wifi",
  GPS: "gps",
  PHONE_CHARGER: "phone_charger",
} as const;
