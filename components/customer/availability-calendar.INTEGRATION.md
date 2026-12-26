# Availability Calendar Integration Guide

## Quick Integration Example

### Step 1: Import the Component

```tsx
import { AvailabilityCalendar } from "@/components/customer/availability-calendar";
import { useState } from "react";
```

### Step 2: Add State Management

```tsx
const [selectedDates, setSelectedDates] = useState<{
  startDate: Date | null;
  endDate: Date | null;
  rentalDays: number;
}>({
  startDate: null,
  endDate: null,
  rentalDays: 0,
});
```

### Step 3: Create Handler Function

```tsx
const handleDateSelect = (
  startDate: Date,
  endDate: Date,
  rentalDays: number,
) => {
  setSelectedDates({ startDate, endDate, rentalDays });

  // Optional: Calculate pricing
  const basePrice = vehicle.price_per_day * rentalDays;
  console.log("Total base price:", basePrice);
};
```

### Step 4: Render the Component

```tsx
<div className="mb-12">
  <h2 className="text-2xl font-bold text-gray-900 mb-4">Select Your Dates</h2>

  <AvailabilityCalendar vehicleId={vehicleId} onDateSelect={handleDateSelect} />

  {selectedDates.startDate && selectedDates.endDate && (
    <div className="mt-4 p-4 bg-luxury-cream rounded-lg">
      <p className="text-sm text-gray-600">Selected Period:</p>
      <p className="text-lg font-semibold">
        {selectedDates.startDate.toLocaleDateString()} -{" "}
        {selectedDates.endDate.toLocaleDateString()}
      </p>
      <p className="text-sm text-gray-600 mt-2">
        Total: {selectedDates.rentalDays} days × ₦
        {vehicle.price_per_day.toLocaleString()} =
        <span className="text-luxury-gold font-bold ml-1">
          ₦{(selectedDates.rentalDays * vehicle.price_per_day).toLocaleString()}
        </span>
      </p>
    </div>
  )}
</div>
```

## Integration with Booking Wizard

For the booking wizard (Step 1 - Date Selection):

```tsx
// In BookingWizard component
import { AvailabilityCalendar } from "@/components/customer/availability-calendar";
import { useBookingStore } from "@/lib/stores/booking-store";

function DateSelectionStep({ vehicleId, vehicle }) {
  const { setDates } = useBookingStore();

  const handleDateSelect = (
    startDate: Date,
    endDate: Date,
    rentalDays: number,
  ) => {
    // Update Zustand store
    setDates({
      startDate,
      endDate,
      rentalDays,
      basePrice: vehicle.price_per_day * rentalDays,
    });
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Select Your Rental Dates</h2>

      <AvailabilityCalendar
        vehicleId={vehicleId}
        onDateSelect={handleDateSelect}
      />

      {/* Chauffeur toggle */}
      <div className="flex items-center gap-3">
        <input type="checkbox" id="chauffeur" className="w-5 h-5" />
        <label htmlFor="chauffeur" className="text-lg">
          Request professional chauffeur (+₦5,000/day)
        </label>
      </div>
    </div>
  );
}
```

## Integration with Vehicle Details Page

Replace the placeholder in `app/(customer)/vehicles/[id]/page.tsx`:

```tsx
// Remove this placeholder section:
<div className="mb-12">
  <h2 className="text-2xl font-bold text-gray-900 mb-4">Availability</h2>
  <div className="p-8 bg-white rounded-lg border border-gray-200 text-center">
    <p className="text-gray-600">
      Calendar will be implemented in task 6
    </p>
  </div>
</div>

// Replace with:
<div className="mb-12">
  <h2 className="text-2xl font-bold text-gray-900 mb-4">
    Check Availability
  </h2>

  <AvailabilityCalendar
    vehicleId={vehicleId}
    onDateSelect={(startDate, endDate, rentalDays) => {
      // Store in state or navigate to booking page with dates
      router.push(
        `/booking/${vehicleId}?start=${startDate.toISOString()}&end=${endDate.toISOString()}`
      );
    }}
  />
</div>
```

## Styling Customization

The component uses Tailwind CSS and can be customized:

```tsx
// Custom wrapper styling
<div className="max-w-4xl mx-auto">
  <AvailabilityCalendar
    vehicleId={vehicleId}
    onDateSelect={handleDateSelect}
  />
</div>

// Or with glassmorphism effect
<div className="backdrop-blur-lg bg-white/30 rounded-xl p-6 border border-white/20">
  <AvailabilityCalendar
    vehicleId={vehicleId}
    onDateSelect={handleDateSelect}
  />
</div>
```

## Error Handling

```tsx
const [error, setError] = useState<string | null>(null);

const handleDateSelect = (
  startDate: Date,
  endDate: Date,
  rentalDays: number,
) => {
  try {
    // Validate minimum rental period
    if (rentalDays < 1) {
      setError("Minimum rental period is 1 day");
      return;
    }

    // Validate maximum rental period
    if (rentalDays > 30) {
      setError("Maximum rental period is 30 days");
      return;
    }

    setError(null);
    // Process the selection
    setSelectedDates({ startDate, endDate, rentalDays });
  } catch (err) {
    setError("Failed to process date selection");
  }
};

// Display error
{
  error && (
    <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
      <p className="text-red-700">{error}</p>
    </div>
  );
}
```

## Real-time Updates Demo

To test real-time updates:

1. Open the vehicle details page in two browser windows
2. In one window, create a booking for specific dates
3. The calendar in the other window should automatically update to block those dates
4. No page refresh required!

## Performance Tips

1. **Memoize the handler**: Use `useCallback` for the `onDateSelect` handler
2. **Debounce updates**: If calculating complex pricing, debounce the calculations
3. **Lazy load**: Load the calendar component only when needed using `next/dynamic`

```tsx
import dynamic from "next/dynamic";

const AvailabilityCalendar = dynamic(
  () =>
    import("@/components/customer/availability-calendar").then(
      (mod) => mod.AvailabilityCalendar,
    ),
  { ssr: false, loading: () => <div>Loading calendar...</div> },
);
```

## Testing the Component

```tsx
// In your test file
import { render, screen, fireEvent } from "@testing-library/react";
import { AvailabilityCalendar } from "./availability-calendar";

test("calls onDateSelect when dates are selected", () => {
  const handleDateSelect = jest.fn();

  render(
    <AvailabilityCalendar
      vehicleId="test-vehicle-id"
      onDateSelect={handleDateSelect}
    />,
  );

  // Simulate date selection
  // ... test implementation

  expect(handleDateSelect).toHaveBeenCalledWith(
    expect.any(Date),
    expect.any(Date),
    expect.any(Number),
  );
});
```

## Common Issues and Solutions

### Issue: Calendar not updating in real-time

**Solution**: Ensure Supabase Realtime is enabled for the `bookings` table in your Supabase dashboard.

### Issue: Past dates not disabled

**Solution**: Check that the client's system time is correct. The component uses the client's local time.

### Issue: Blocked dates not showing

**Solution**: Verify that the `getBlockedDates` service is returning data correctly and that bookings have status 'confirmed' or 'active'.

### Issue: Performance issues with many blocked dates

**Solution**: Consider implementing date range blocking instead of individual date blocking for long booking periods.

## Next Steps

After integrating the calendar:

1. Implement the booking wizard (Task 6.4)
2. Add pricing calculations with seasonal rates
3. Integrate with payment flow
4. Add booking confirmation flow
