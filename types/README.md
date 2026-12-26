# Hilton-Rides Type Definitions

This directory contains TypeScript type definitions for the Hilton-Rides platform.

## Files

### `database.types.ts`

Generated TypeScript types from the Supabase database schema. This file contains:

- Database interface with all table definitions
- Row, Insert, and Update types for each table
- Enum types for database constraints
- Helper type exports for convenient usage

**Requirements:** 32.2, 32.3, 32.9

### `booking.types.ts`

Custom types for booking-related functionality:

- Extended booking types with related data
- Booking form data structures
- Pricing breakdown types
- Booking filters and statistics

### `payment.types.ts`

Payment integration types:

- Payment initialization and verification responses
- Webhook payload structures
- Payment method configurations
- Refund request/response types

### `vehicle.types.ts`

Vehicle management types:

- Extended vehicle types with images and reviews
- Vehicle filter options
- Specifications structure
- Availability information
- Comparison data structures

### `api.types.ts`

API and Server Action response types:

- Generic API response wrappers
- Server Action result types
- Paginated response structures
- Query and filter options
- File upload responses
- Validation error types

### `analytics.types.ts`

Analytics and reporting types:

- Chart data structures
- Revenue and occupancy metrics
- Customer analytics
- Booking funnel analytics
- Date range and summary types

### `notification.types.ts`

Communication and notification types:

- Email template data
- SMS message structures
- Notification preferences
- WhatsApp message data
- Notification queue items

### `index.ts`

Central export file for all type definitions.

## Type Generation

### Manual Generation (Current)

The database types were manually created based on the schema in `supabase/migrations/001_initial_schema.sql`.

### Automatic Generation (Future)

To regenerate types from a live Supabase instance:

```bash
# Link your Supabase project
supabase link --project-ref YOUR_PROJECT_REF

# Generate types from remote database
supabase gen types typescript --linked > types/database.types.ts
```

Or from local Supabase instance:

```bash
# Start local Supabase
supabase start

# Generate types from local database
supabase gen types typescript --local > types/database.types.ts
```

## Usage

### In Server Components and Actions

```typescript
import { createClient } from "@/lib/supabase/server";
import type { Vehicle, Booking } from "@/types";

export async function getVehicles() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("is_available", true);

  // data is typed as Vehicle[]
  return data;
}
```

### In Client Components

```typescript
'use client'

import { createClient } from '@/lib/supabase/client'
import type { VehicleWithDetails } from '@/types'

export function VehicleList() {
  const supabase = createClient()

  // Fully typed queries
  const { data } = await supabase
    .from('vehicles')
    .select('*, images:vehicle_images(*), reviews(*)')

  // data is typed correctly
  return <div>{/* ... */}</div>
}
```

### With Server Actions

```typescript
"use server";

import type { ActionResult, BookingInsert } from "@/types";

export async function createBooking(
  data: BookingInsert,
): Promise<ActionResult<Booking>> {
  try {
    // Implementation
    return { success: true, data: booking };
  } catch (error) {
    return { success: false, error: "Failed to create booking" };
  }
}
```

## Type Safety Benefits

1. **Compile-time validation**: Catch errors before runtime
2. **IntelliSense support**: Better IDE autocomplete and suggestions
3. **Refactoring safety**: Rename and restructure with confidence
4. **Documentation**: Types serve as inline documentation
5. **Reduced bugs**: Prevent type-related runtime errors

## Maintenance

When the database schema changes:

1. Update the migration file in `supabase/migrations/`
2. Regenerate types using the Supabase CLI (when available)
3. Update custom types in other files if needed
4. Run TypeScript compiler to check for breaking changes
5. Update affected code to match new types

## Notes

- All Supabase client instances are now typed with `Database` generic
- Custom types extend base database types for domain-specific needs
- Enum types match database CHECK constraints
- Date fields are typed as strings (ISO 8601 format from database)
- JSONB fields are typed as `Json` type for flexibility
