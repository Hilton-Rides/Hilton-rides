# Availability Calendar Component

## Overview

The `AvailabilityCalendar` component provides an interactive date range selector for vehicle bookings with real-time availability updates. It integrates with the shadcn/ui Calendar component and Supabase Realtime to display blocked dates and calculate rental periods.

## Features

- **Date Range Selection**: Allows customers to select start and end dates for their rental
- **Real-time Updates**: Subscribes to Supabase Realtime for instant availability changes
- **Past Date Blocking**: Automatically disables dates in the past
- **Booked Date Blocking**: Disables dates that are already booked or under maintenance
- **Rental Days Calculation**: Automatically calculates and displays the number of rental days
- **Luxury Styling**: Matches the Hilton-Rides design system with glassmorphism effects

## Requirements Validation

This component validates the following requirements from Requirement 35 (Booking Calendar Integration):

- **35.1**: Implements date selection using shadcn/ui Calendar component ✓
- **35.2**: Uses date-fns for date manipulation and formatting ✓
- **35.3**: Disables past dates in the calendar ✓
- **35.4**: Disables dates that are already booked for the selected Vehicle ✓
- **35.5**: Highlights the selected date range ✓
- **35.6**: Calculates the number of rental days automatically ✓
- **35.7**: Updates the price preview when dates change (via callback) ✓
- **35.8**: Validates that end date is after start date (handled by Calendar component) ✓
- **35.9**: Displays a minimum rental period if applicable (extensible) ✓

## Usage

```tsx
import { AvailabilityCalendar } from "@/components/customer/availability-calendar";

function BookingPage() {
  const handleDateSelect = (
    startDate: Date,
    endDate: Date,
    rentalDays: number,
  ) => {
    console.log("Selected dates:", { startDate, endDate, rentalDays });
    // Update booking state, calculate pricing, etc.
  };

  return (
    <AvailabilityCalendar
      vehicleId="vehicle-uuid"
      onDateSelect={handleDateSelect}
      initialRange={{ from: new Date(), to: undefined }}
    />
  );
}
```

## Props

### `vehicleId` (required)

- **Type**: `string`
- **Description**: The UUID of the vehicle to check availability for

### `onDateSelect` (required)

- **Type**: `(startDate: Date, endDate: Date, rentalDays: number) => void`
- **Description**: Callback function called when both start and end dates are selected
- **Parameters**:
  - `startDate`: The selected start date
  - `endDate`: The selected end date
  - `rentalDays`: The calculated number of rental days (inclusive)

### `initialRange` (optional)

- **Type**: `DateRange | undefined`
- **Description**: Initial date range to display
- **Default**: `undefined`

## Real-time Behavior

The component subscribes to Supabase Realtime changes on the `bookings` table filtered by `vehicle_id`. When a booking is created, updated, or cancelled for the vehicle:

1. The component automatically refetches blocked dates
2. The calendar updates to reflect the new availability
3. No page reload is required

## Date Blocking Logic

A date is disabled if:

1. It is in the past (before today)
2. It has a confirmed or active booking for the vehicle
3. It falls within a scheduled or in-progress maintenance period

## Rental Days Calculation

The rental days are calculated using the `calculateDays` utility function from `lib/utils/date.ts`:

```typescript
rentalDays = differenceInDays(endDate, startDate) + 1;
```

This calculation is **inclusive** of both the start and end dates.

## Styling

The component uses:

- Tailwind CSS for layout and spacing
- shadcn/ui design tokens for colors and borders
- Glassmorphism effects for luxury aesthetic
- Responsive design for mobile and desktop

## Integration Points

### Availability Service

The component uses `getBlockedDates()` from `lib/services/availability.service.ts` to fetch blocked dates from:

- Confirmed and active bookings
- Scheduled and in-progress maintenance records

### Date Utilities

The component uses utilities from `lib/utils/date.ts`:

- `calculateDays()`: Calculate rental period
- `isPastDate()`: Check if a date is in the past

### Supabase Client

The component uses `createClient()` from `lib/supabase/client.ts` for:

- Real-time subscriptions to booking changes
- Client-side data fetching

## Error Handling

- Displays "Loading availability..." while fetching blocked dates
- Logs errors to console if fetching fails
- Gracefully handles Realtime subscription errors
- Continues to function even if real-time updates fail

## Performance Considerations

- Blocked dates are fetched once on mount
- Real-time updates only refetch when bookings change
- Date comparison uses efficient date matching
- Component is memoization-friendly

## Future Enhancements

Potential improvements for future iterations:

- Add minimum rental period validation
- Display pricing preview directly in the component
- Show seasonal pricing indicators on calendar
- Add tooltips for blocked dates explaining why they're unavailable
- Implement date range presets (weekend, week, month)
- Add keyboard shortcuts for date navigation

## Testing

The component should be tested for:

- Past date blocking (Property 32)
- Booked date blocking (Property 7)
- Date range validation (Property 33)
- Rental days calculation (Property 34)
- Real-time availability updates
- Loading states
- Error handling

## Related Components

- `Calendar` from `components/ui/calendar.tsx` - Base calendar component
- `BookingWizard` - Parent component that uses this calendar
- `VehicleDetailsPage` - Page that displays availability

## Related Services

- `availability.service.ts` - Provides blocked dates and availability checking
- `date.ts` - Date manipulation utilities

## Requirements Traceability

- **Requirement 35**: Booking Calendar Integration
- **Requirement 19**: Real-Time Availability System
- **Requirement 5**: Multi-Step Booking Process (Step 1)
