"use client";

import { useBookingStore } from "@/lib/stores/booking-store";
import { useBookingQuote } from "@/lib/hooks/use-booking-quote";
import { BookingStep1Dates } from "./booking-step-1-dates";
import { BookingStep2Extras } from "./booking-step-2-extras";
import { BookingStep3Review } from "./booking-step-3-review";
import { BookingStep4GuestInfo } from "./booking-step-4-guest-info";
import { BookingStep5Payment } from "./booking-step-5-payment";
import type { ServiceMode } from "@/lib/booking/validation";
import type { Vehicle } from "@/types/database.types";

interface BookingStepRendererProps {
  vehicle: Vehicle;
  /** `allowedServiceModes(vehicle, selfDriveEnabled)`, computed on the server. */
  serviceModes: readonly ServiceMode[];
  loyaltyPoints?: number;
  isSignedIn?: boolean;
  guestCheckoutEnabled?: boolean;
}

export function BookingStepRenderer({
  vehicle,
  serviceModes,
  loyaltyPoints = 0,
  isSignedIn = false,
  guestCheckoutEnabled = false,
}: BookingStepRendererProps) {
  const currentStep = useBookingStore((s) => s.currentStep);
  const guestCheckout = !isSignedIn && guestCheckoutEnabled;

  // One server-quote subscription for the whole wizard; steps only read the store.
  useBookingQuote({ loyaltyPoints });

  switch (currentStep) {
    case 1:
      return (
        <BookingStep1Dates vehicleId={vehicle.id} serviceModes={serviceModes} />
      );
    case 2:
      return <BookingStep2Extras />;
    case 3:
      return <BookingStep3Review loyaltyPoints={loyaltyPoints} />;
    case 4:
      return <BookingStep4GuestInfo guestCheckout={guestCheckout} />;
    case 5:
      return (
        <BookingStep5Payment
          isSignedIn={isSignedIn}
          guestCheckout={guestCheckout}
          loyaltyPoints={loyaltyPoints}
        />
      );
    default:
      return (
        <div className="text-center text-muted-foreground">
          Invalid step. Please start over.
        </div>
      );
  }
}
