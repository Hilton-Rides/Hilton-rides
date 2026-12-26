# Property-Based Testing Framework - Hilton-Rides

## Overview

This document describes the property-based testing (PBT) framework implemented for the Hilton-Rides luxury car rental platform. Property-based testing is a powerful technique that verifies software correctness by testing properties that should hold true across all valid inputs, rather than testing specific examples.

## What is Property-Based Testing?

Property-based testing focuses on **properties** - universal truths about your system that should hold for all valid inputs. Instead of writing individual test cases with specific values, you define:

1. **Generators** (arbitraries) that produce random valid inputs
2. **Properties** that should always be true for those inputs
3. The testing framework runs hundreds of test cases automatically

### Example

Traditional unit test:

```typescript
it("should calculate 2% loyalty points", () => {
  expect(calculatePoints(10000)).toBe(200);
});
```

Property-based test:

```typescript
it("should always award 2% of booking amount", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 1000, max: 1000000 }), (amount) => {
      const points = calculatePoints(amount);
      return points === Math.round(amount * 0.02);
    }),
  );
});
```

The property test automatically generates 100 different booking amounts and verifies the property holds for all of them.

## Framework Setup

### Installation

The framework uses `fast-check` for property-based testing:

```bash
npm install --save-dev fast-check
```

### Configuration

Property-based tests are configured in `vitest.config.ts` and run alongside regular unit tests:

```bash
# Run all tests (including property tests)
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with UI
npm run test:ui
```

## Framework Structure

```
lib/test-utils/
├── generators.ts          # Arbitraries for generating test data
├── helpers.ts             # Helper functions for property tests
├── index.ts              # Main export file
├── README.md             # Detailed usage guide
└── __tests__/            # Property-based tests
    ├── generators.test.ts                      # Generator validation tests
    ├── session-persistence.test.ts             # Property 4
    ├── unavailable-date-blocking.test.ts       # Property 7
    ├── chauffeur-request-storage.test.ts       # Property 23
    ├── rental-days-calculation.test.ts         # Property 34
    ├── cancellation-refund-calculation.test.ts # Property 37
    └── loyalty-points-refund.test.ts           # Property 38
```

## Implemented Properties

### Property 4: Session Persistence

**Validates: Requirements 1.10**

Tests that authenticated sessions persist across page navigations without requiring re-authentication.

```typescript
// Test file: lib/test-utils/__tests__/session-persistence.test.ts
```

### Property 7: Unavailable Date Blocking

**Validates: Requirements 5.2, 35.4**

Tests that dates with confirmed or active bookings are blocked and unselectable in the booking calendar.

```typescript
// Test file: lib/test-utils/__tests__/unavailable-date-blocking.test.ts
```

### Property 23: Chauffeur Request Storage

**Validates: Requirements 11.3**

Tests that the chauffeur_requested flag is stored correctly in booking records.

```typescript
// Test file: lib/test-utils/__tests__/chauffeur-request-storage.test.ts
```

### Property 34: Rental Days Calculation

**Validates: Requirements 35.6**

Tests that rental days are calculated correctly as the difference between end date and start date.

```typescript
// Test file: lib/test-utils/__tests__/rental-days-calculation.test.ts
```

### Property 37: Cancellation Refund Calculation

**Validates: Requirements 47.4, 47.5, 47.6**

Tests that refund amounts are calculated correctly based on cancellation timing:

- Full refund (100%) if cancelled 48+ hours before start
- 50% refund if cancelled 24-48 hours before start
- No refund if cancelled less than 24 hours before start

```typescript
// Test file: lib/test-utils/__tests__/cancellation-refund-calculation.test.ts
```

### Property 38: Loyalty Points Refund on Cancellation

**Validates: Requirements 47.9**

Tests that redeemed loyalty points are refunded back to the customer's balance when a booking is cancelled.

```typescript
// Test file: lib/test-utils/__tests__/loyalty-points-refund.test.ts
```

## Available Generators

The framework provides generators for all common data types used in the platform:

### User Data

- `emailArbitrary()` - Valid email addresses
- `phoneArbitrary()` - Valid Nigerian phone numbers
- `profileArbitrary()` - Complete user profiles
- `userRoleArbitrary()` - User roles (customer, admin)

### Vehicle Data

- `vehicleArbitrary()` - Complete vehicle objects
- `vehicleBrandArbitrary()` - Vehicle brands (Mercedes-Benz, BMW, etc.)
- `vehicleTypeArbitrary()` - Vehicle types (sedan, suv, limousine, luxury)
- `transmissionArbitrary()` - Transmission types (automatic, manual)
- `passengerCapacityArbitrary()` - Passenger capacity (2-8)

### Booking Data

- `bookingArbitrary()` - Complete booking objects
- `bookingReferenceArbitrary()` - Booking reference numbers (HR-XXXXXXXX)
- `bookingStatusArbitrary()` - Booking statuses
- `dateRangeArbitrary()` - Valid date ranges (start and end dates)
- `futureDateArbitrary()` - Future dates for bookings

### Pricing Data

- `priceArbitrary()` - Positive prices (50,000 - 1,000,000 Naira)
- `seasonalMultiplierArbitrary()` - Seasonal multipliers (1.0 - 3.0)
- `loyaltyPointsArbitrary()` - Loyalty points amounts (0 - 100,000)

### Other

- `ratingArbitrary()` - Review ratings (1-5)
- `gpsCoordinatesArbitrary()` - GPS coordinates (latitude, longitude)
- `uuidArbitrary()` - UUID v4 strings
- `bookingExtraArbitrary()` - Booking extras (child seat, insurance, etc.)

## Available Helpers

### Date Helpers

- `calculateDaysBetween(start, end)` - Calculate days between dates
- `isPastDate(date)` - Check if date is in the past
- `dateRangesOverlap(...)` - Check if date ranges overlap

### Validation Helpers

- `isValidEmail(email)` - Validate email format
- `isValidNigerianPhone(phone)` - Validate phone format
- `isValidBookingReference(ref)` - Validate booking reference (HR-XXXXXXXX)
- `isValidUUID(uuid)` - Validate UUID format
- `isInRange(value, min, max)` - Check if value is in range

### Calculation Helpers

- `calculatePercentage(value, percentage)` - Calculate percentage (e.g., 2% for loyalty)
- `calculateBookingTotal(...)` - Calculate booking total with all components

## Writing Property Tests

### Basic Template

```typescript
import { describe, it } from "vitest";
import * as fc from "fast-check";
import {} from /* generators */ "@/lib/test-utils";

/**
 * Property X: [Property Name]
 *
 * Validates: Requirements X.Y, Z.W
 *
 * Description: [What this property tests]
 */
describe("Property: [Property Name]", () => {
  it("[should do something]", async () => {
    await fc.assert(
      fc.property(
        // Your generators here
        fc.integer({ min: 0, max: 100 }),
        // Your test predicate here
        (value) => {
          // Test logic
          return value >= 0 && value <= 100;
        },
      ),
      { numRuns: 100 }, // Run 100 test cases
    );
  });
});
```

### Example: Testing Loyalty Points

```typescript
import { describe, it } from "vitest";
import * as fc from "fast-check";
import { priceArbitrary } from "@/lib/test-utils";
import { calculatePercentage } from "@/lib/test-utils";

describe("Property: Loyalty Points Award", () => {
  it("should award exactly 2% of booking amount", async () => {
    await fc.assert(
      fc.property(priceArbitrary(), (bookingAmount) => {
        const points = calculatePercentage(bookingAmount, 2);

        // Property: Points should be 2% of amount
        const expectedPoints = Math.round(bookingAmount * 0.02);
        return points === expectedPoints;
      }),
      { numRuns: 100 },
    );
  });
});
```

## Running Tests

### Run All Tests

```bash
npm test
```

### Run Specific Test File

```bash
npm test -- lib/test-utils/__tests__/session-persistence.test.ts
```

### Run with Verbose Output

```bash
npm test -- --reporter=verbose
```

### Run in Watch Mode

```bash
npm run test:watch
```

## Test Results

All property-based tests are currently passing:

```
✓ lib/test-utils/__tests__/generators.test.ts (12 tests)
✓ lib/test-utils/__tests__/session-persistence.test.ts (2 tests)
✓ lib/test-utils/__tests__/unavailable-date-blocking.test.ts (3 tests)
✓ lib/test-utils/__tests__/chauffeur-request-storage.test.ts (4 tests)
✓ lib/test-utils/__tests__/rental-days-calculation.test.ts (5 tests)
✓ lib/test-utils/__tests__/cancellation-refund-calculation.test.ts (6 tests)
✓ lib/test-utils/__tests__/loyalty-points-refund.test.ts (6 tests)

Test Files: 7 passed (7)
Tests: 38 passed (38)
```

## Troubleshooting

### Test Failures

When a property test fails, fast-check provides:

1. **Counterexample**: The input that caused the failure
2. **Shrunk value**: A simplified version of the failing input
3. **Seed**: For reproducing the exact test run

Example failure output:

```
Property failed after 42 tests
{ seed: 1234567890, path: "42:0", endOnFailure: true }
Counterexample: [5, "invalid"]
Shrunk 3 time(s)
Got error: Expected true but got false
```

### Debugging Tips

1. **Add verbose mode** to see all test cases:

```typescript
await fc.assert(property, { numRuns: 100, verbose: true });
```

2. **Reduce test runs** for faster debugging:

```typescript
await fc.assert(property, { numRuns: 10 });
```

3. **Use specific seeds** to reproduce failures:

```typescript
await fc.assert(property, { seed: 1234567890 });
```

## Best Practices

1. **Test Properties, Not Examples**: Focus on universal truths
2. **Use Appropriate Generators**: Match domain constraints
3. **Keep Tests Simple**: One property per test
4. **Document Requirements**: Link to requirements in comments
5. **Handle Edge Cases**: Ensure generators cover boundaries
6. **Run Enough Cases**: Default 100 runs is usually sufficient
7. **Validate Generators**: Test that generators produce valid data

## Future Properties to Implement

The design document defines 39 properties total. The following are marked as optional in the tasks and can be implemented as needed:

- Property 1: Authentication Session Creation
- Property 2: Admin Route Authorization
- Property 3: Protected Route Authentication
- Property 5: Vehicle Filtering Correctness
- Property 6: Real-Time Availability Reflection
- Property 8: Loyalty Points Automatic Discount
- Property 9: Booking Form Validation
- Property 10: Booking State Preservation
- ... and more (see design.md for complete list)

## Resources

- [fast-check Documentation](https://fast-check.dev/)
- [Property-Based Testing Guide](https://fast-check.dev/docs/introduction/)
- [Vitest Documentation](https://vitest.dev/)
- [Design Document](/.kiro/specs/hilton-rides/design.md) - Complete property definitions

## Support

For questions or issues with the property-based testing framework:

1. Check the [README](lib/test-utils/README.md) for detailed usage
2. Review existing test examples in `lib/test-utils/__tests__/`
3. Consult the fast-check documentation for advanced features
