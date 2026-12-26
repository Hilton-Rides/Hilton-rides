# Booking Wizard Integration Guide

## Overview

The Hilton-Rides booking wizard is a complete 5-step booking flow with Zustand state management, sessionStorage persistence, React Hook Form validation, and Framer Motion animations.

## Components

### Main Components

1. **BookingWizard** (`booking-wizard.tsx`)
   - Container component with progress indicator
   - Manages step navigation
   - Displays current step content

2. **BookingStepRenderer** (`booking-step-renderer.tsx`)
   - Renders the appropriate step component based on current state
   - Passes vehicle data to step components

### Step Components

1. **BookingStep1Dates** (`booking-step-1-dates.tsx`)
   - Date selection with availability calendar
   - Chauffeur service toggle
   - Real-time price preview

2. **BookingStep2Extras** (`booking-step-2-extras.tsx`)
   - Extras selection (child seat, insurance, wifi, gps, phone charger)
   - Quantity controls
   - Price calculation per extra

3. **BookingStep3Review** (`booking-step-3-review.tsx`)
   - Complete booking summary
   - Pricing breakdown with animated counter
   - Loyalty points discount application
   - Seasonal pricing display

4. **BookingStep4GuestInfo** (`booking-step-4-guest-info.tsx`)
   - Guest information form
   - Room number, flight details, arrival time
   - Special requests textarea

5. **BookingStep5Payment** (`booking-step-5-payment.tsx`)
   - Payment provider selection (Paystack, Flutterwave)
   - Total amount display
   - Security notice and terms

## State Management

### Zustand Store (`lib/stores/booking-store.ts`)

The booking store manages all wizard state with sessionStorage persistence:

```typescript
interface BookingState {
  currentStep: number;
  vehicle: Vehicle | null;
  vehicleId: string | null;
  startDate: Date | null;
  endDate: Date | null;
  chauffeurRequested: boolean;
  rentalDays: number;
  extras: BookingExtraInput[];
  basePrice: number;
  extrasPrice: number;
  seasonalMultiplier: number;
  loyaltyDiscount: number;
  totalAmount: number;
  guestInfo: GuestInfoInput;
  paymentProvider: "paystack" | "flutterwave" | null;
}
```

### Key Actions

- `setVehicle(vehicle)` - Initialize vehicle data
- `setDates(startDate, endDate, rentalDays)` - Set rental dates
- `toggleChauffeur()` - Toggle chauffeur service
- `addExtra(extra)` - Add or update extra
- `removeExtra(extraType)` - Remove extra
- `setGuestInfo(guestInfo)` - Save guest information
- `setPaymentProvider(provider)` - Select payment provider
- `setPricing(pricing)` - Update pricing breakdown
- `nextStep()` - Move to next step
- `prevStep()` - Move to previous step
- `resetBooking()` - Clear all booking data

## Validation Schemas

All validation is handled by Zod schemas in `lib/validations/booking.schema.ts`:

- `DateSelectionSchema` - Step 1 validation
- `ExtrasSelectionSchema` - Step 2 validation
- `GuestInformationSchema` - Step 4 validation
- `PaymentSelectionSchema` - Step 5 validation
- `BookingSchema` - Complete booking validation

## Usage

### Basic Implementation

```tsx
import { BookingWizard } from "@/components/customer/booking-wizard";
import { BookingStepRenderer } from "@/components/customer/booking-step-renderer";

export default function BookingPage({ vehicle }) {
  return (
    <BookingWizard vehicle={vehicle}>
      <BookingStepRenderer vehicle={vehicle} />
    </BookingWizard>
  );
}
```

### Custom Payment Handler

```tsx
import { BookingStep5Payment } from "@/components/customer/booking-step-5-payment";

async function handlePayment(provider: "paystack" | "flutterwave") {
  // Initialize payment with provider
  const response = await initializePayment(bookingData, provider);

  // Redirect to payment gateway
  window.location.href = response.paymentUrl;
}

<BookingStep5Payment onSubmit={handlePayment} isSubmitting={loading} />;
```

### Accessing Booking State

```tsx
import { useBookingStore } from "@/lib/stores/booking-store";

function MyComponent() {
  const { vehicle, startDate, endDate, totalAmount, extras, guestInfo } =
    useBookingStore();

  // Use booking data
}
```

## Styling

The wizard uses the Hilton-Rides luxury design system:

- **Primary Gold**: `#D4AF37`
- **Black**: `#000000`
- **Cream**: `#F5F0E1`
- **Glassmorphism**: Border + backdrop blur effects
- **Animations**: Framer Motion for smooth transitions

## Features

### Real-Time Availability

The availability calendar subscribes to Supabase Realtime for live booking updates:

```typescript
// Automatically updates when bookings change
const channel = supabase
  .channel(`vehicle-${vehicleId}-availability`)
  .on('postgres_changes', { ... }, handler)
  .subscribe();
```

### SessionStorage Persistence

Booking progress is automatically saved to sessionStorage:

- Survives page refreshes
- Cleared when booking is completed or reset
- Date objects are properly serialized/deserialized

### Animated Price Counter

Step 3 uses Framer Motion's `useSpring` for smooth price animations:

```typescript
const spring = useSpring(0, { stiffness: 100, damping: 30 });
const display = useTransform(spring, (current) =>
  Math.round(current).toLocaleString("en-NG"),
);
```

### Loyalty Points Integration

Automatic loyalty discount calculation:

- 1 point = ₦1 discount
- Maximum 10% of subtotal
- Auto-applied in Step 3

## Integration with Backend

### Creating a Booking

After payment confirmation, create the booking record:

```typescript
import { useBookingStore } from "@/lib/stores/booking-store";

const bookingData = useBookingStore.getState();

const booking = await createBooking({
  vehicleId: bookingData.vehicleId,
  startDate: bookingData.startDate,
  endDate: bookingData.endDate,
  chauffeurRequested: bookingData.chauffeurRequested,
  extras: bookingData.extras,
  guestInfo: bookingData.guestInfo,
  basePrice: bookingData.basePrice,
  extrasPrice: bookingData.extrasPrice,
  seasonalMultiplier: bookingData.seasonalMultiplier,
  loyaltyDiscount: bookingData.loyaltyDiscount,
  totalAmount: bookingData.totalAmount,
});
```

### Payment Flow

1. User completes Step 5 and selects payment provider
2. Call `initializePayment` server action
3. Redirect to payment gateway
4. Payment provider sends webhook on completion
5. Webhook handler confirms booking and sends notifications
6. User redirected to confirmation page

## Extras Pricing

Default pricing per day (can be customized):

- Child Seat: ₦2,000
- Premium Insurance: ₦5,000
- Mobile Wi-Fi: ₦3,000
- GPS Navigation: ₦2,500
- Phone Charger: ₦1,000

## Known Issues

- Minor ARIA linter warning on chauffeur toggle (doesn't affect functionality)
- Requires React 19+ for proper Server Component support

## Testing

Test the wizard flow:

1. Navigate to `/booking/[vehicleId]`
2. Select dates (ensure some dates are blocked)
3. Toggle chauffeur service
4. Add/remove extras with quantity controls
5. Review pricing breakdown
6. Fill guest information
7. Select payment provider
8. Verify sessionStorage persistence on refresh

## Future Enhancements

- [ ] Add booking modification flow
- [ ] Implement booking cancellation
- [ ] Add multi-vehicle booking
- [ ] Support for promo codes
- [ ] Enhanced seasonal pricing rules
- [ ] Driver assignment preview
- [ ] Estimated arrival time calculation
