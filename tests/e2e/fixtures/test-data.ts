/**
 * Test data generators and fixtures for E2E tests
 */

export interface TestUser {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

export interface TestVehicle {
  brand: string;
  model: string;
  type: string;
  pricePerDay: number;
}

export interface TestBooking {
  startDate: Date;
  endDate: Date;
  chauffeurRequested: boolean;
  extras: string[];
  guestInfo: {
    roomNumber?: string;
    flightDetails?: string;
    specialRequests?: string;
  };
}

/**
 * Generate a unique test user
 */
export function generateTestUser(prefix: string = "test"): TestUser {
  const timestamp = Date.now();
  return {
    email: `${prefix}-${timestamp}@example.com`,
    password: "TestPassword123!",
    fullName: `Test User ${timestamp}`,
    phone: `+234${Math.floor(Math.random() * 10000000000)}`,
  };
}

/**
 * Generate test booking data
 */
export function generateTestBooking(
  daysFromNow: number = 7,
  duration: number = 3,
): TestBooking {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() + daysFromNow);

  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + duration);

  return {
    startDate,
    endDate,
    chauffeurRequested: false,
    extras: [],
    guestInfo: {
      roomNumber: "1234",
      flightDetails: "BA123",
      specialRequests: "Test booking",
    },
  };
}

/**
 * Format date for date picker input (YYYY-MM-DD)
 */
export function formatDateForInput(date: Date): string {
  return date.toISOString().split("T")[0];
}

/**
 * Wait for a specific amount of time
 */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Test vehicle data
 */
export const TEST_VEHICLES: TestVehicle[] = [
  {
    brand: "Mercedes-Benz",
    model: "S-Class",
    type: "sedan",
    pricePerDay: 50000,
  },
  {
    brand: "BMW",
    model: "X7",
    type: "suv",
    pricePerDay: 60000,
  },
  {
    brand: "Rolls-Royce",
    model: "Phantom",
    type: "limousine",
    pricePerDay: 150000,
  },
];

/**
 * Test payment providers
 */
export const PAYMENT_PROVIDERS = ["paystack", "flutterwave"] as const;

/**
 * Test booking extras
 */
export const BOOKING_EXTRAS = [
  { name: "Child Seat", price: 5000 },
  { name: "Insurance", price: 10000 },
  { name: "Wi-Fi", price: 2000 },
  { name: "GPS", price: 3000 },
  { name: "Phone Charger", price: 1000 },
] as const;
