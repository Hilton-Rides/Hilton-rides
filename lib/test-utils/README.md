# Property-Based Testing Framework

This directory contains utilities for property-based testing using fast-check.

## Overview

Property-based testing is a powerful technique for verifying software correctness by testing properties that should hold true across all valid inputs, rather than testing specific examples.

## Installation

The framework uses `fast-check` for property-based testing:

```bash
npm install --save-dev fast-check
```

## Structure

- **generators.ts** - Arbitraries (generators) for common data types
- **helpers.ts** - Helper functions for property tests
- **index.ts** - Main export file

## Usage

### Basic Property Test

```typescript
import { describe, it } from "vitest";
import * as fc from "fast-check";
import { ratingArbitrary } from "@/lib/test-utils";

describe("Property: Review Rating Validation", () => {
  it("should only accept ratings between 1 and 5", async () => {
    await fc.assert(
      fc.property(ratingArbitrary(), (rating) => {
        return rating >= 1 && rating <= 5;
      }),
      { numRuns: 100 },
    );
  });
});
```

### Using Custom Generators

```typescript
import { vehicleArbitrary, priceArbitrary } from "@/lib/test-utils";

describe("Property: Vehicle Pricing", () => {
  it("should have positive prices", async () => {
    await fc.assert(
      fc.property(vehicleArbitrary(), (vehicle) => {
        return vehicle.price_per_day > 0;
      }),
    );
  });
});
```

### Using Helper Functions

```typescript
import { calculatePercentage, isInRange } from "@/lib/test-utils";

describe("Property: Loyalty Points Calculation", () => {
  it("should award 2% of booking amount", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1000, max: 1000000 }), (bookingAmount) => {
        const points = calculatePercentage(bookingAmount, 2);
        return isInRange(points, 0, bookingAmount);
      }),
    );
  });
});
```

## Available Generators

### User Data

- `emailArbitrary()` - Valid email addresses
- `phoneArbitrary()` - Valid Nigerian phone numbers
- `profileArbitrary()` - Complete user profiles
- `userRoleArbitrary()` - User roles (customer, admin)

### Vehicle Data

- `vehicleArbitrary()` - Complete vehicle objects
- `vehicleBrandArbitrary()` - Vehicle brands
- `vehicleTypeArbitrary()` - Vehicle types
- `transmissionArbitrary()` - Transmission types
- `passengerCapacityArbitrary()` - Passenger capacity

### Booking Data

- `bookingArbitrary()` - Complete booking objects
- `bookingReferenceArbitrary()` - Booking reference numbers
- `bookingStatusArbitrary()` - Booking statuses
- `dateRangeArbitrary()` - Valid date ranges
- `futureDateArbitrary()` - Future dates

### Pricing Data

- `priceArbitrary()` - Positive prices
- `seasonalMultiplierArbitrary()` - Seasonal multipliers
- `loyaltyPointsArbitrary()` - Loyalty points amounts

### Other

- `ratingArbitrary()` - Review ratings (1-5)
- `gpsCoordinatesArbitrary()` - GPS coordinates
- `uuidArbitrary()` - UUID v4 strings

## Available Helpers

### Date Helpers

- `calculateDaysBetween(start, end)` - Calculate days between dates
- `isPastDate(date)` - Check if date is in the past
- `dateRangesOverlap(...)` - Check if date ranges overlap

### Validation Helpers

- `isValidEmail(email)` - Validate email format
- `isValidNigerianPhone(phone)` - Validate phone format
- `isValidBookingReference(ref)` - Validate booking reference
- `isValidUUID(uuid)` - Validate UUID format
- `isInRange(value, min, max)` - Check if value is in range

### Calculation Helpers

- `calculatePercentage(value, percentage)` - Calculate percentage
- `calculateBookingTotal(...)` - Calculate booking total with all components

## Running Property Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with UI
npm run test:ui
```

## Best Practices

1. **Test Properties, Not Examples**: Focus on universal properties that should always hold true
2. **Use Appropriate Generators**: Choose generators that match your domain constraints
3. **Keep Tests Simple**: Each property should test one specific behavior
4. **Document Requirements**: Link properties to requirements using comments
5. **Handle Edge Cases**: Ensure generators cover edge cases (empty, boundary values)

## Property Test Template

```typescript
import { describe, it } from "vitest";
import * as fc from "fast-check";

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
        // Your arbitraries here
        fc.integer(),
        // Your test predicate here
        (value) => {
          // Test logic
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });
});
```

## Troubleshooting

### Test Failures

When a property test fails, fast-check will provide:

1. The failing input (counterexample)
2. A shrunk version (simplified failing case)
3. The seed for reproduction

Example output:

```
Property failed after 42 tests
{ seed: 1234567890, path: "42:0", endOnFailure: true }
Counterexample: [5, "invalid"]
Shrunk 3 time(s)
Got error: Expected true but got false
```

### Debugging

Add `verbose: true` to see all test cases:

```typescript
await fc.assert(property, {
  numRuns: 100,
  verbose: true,
});
```

## Resources

- [fast-check Documentation](https://fast-check.dev/)
- [Property-Based Testing Guide](https://fast-check.dev/docs/introduction/)
- [Vitest Documentation](https://vitest.dev/)
