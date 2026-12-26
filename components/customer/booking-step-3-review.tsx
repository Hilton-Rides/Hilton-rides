"use client";

import { useState } from "react";
import { useBookingStore } from "@/lib/stores/booking-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QuoteSummary } from "@/components/customer/quote-summary";

interface BookingStep3Props {
  // User's loyalty points balance (1 point = ₦1; the server enforces limits)
  loyaltyPoints?: number;
}

const dateTime = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

export function BookingStep3Review({ loyaltyPoints = 0 }: BookingStep3Props) {
  const {
    vehicle,
    pickupAt,
    returnAt,
    serviceType,
    extras,
    quote,
    quoteStatus,
    quoteError,
    discountCode,
    redeemLoyalty,
    setDiscountCode,
    setRedeemLoyalty,
    nextStep,
    prevStep,
  } = useBookingStore();

  // The code is applied on demand; the quote refetches when it changes.
  const [codeInput, setCodeInput] = useState(discountCode);

  if (!vehicle || !pickupAt || !returnAt) {
    return (
      <div className="text-center text-muted-foreground">
        Missing booking information. Please go back and complete previous steps.
      </div>
    );
  }

  const canContinue = quoteStatus === "ready" && quote !== null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">
          Review Your Booking
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The price below is calculated by our servers and is the amount you
          will be charged.
        </p>
      </div>

      {/* Vehicle Summary */}
      <div className="rounded-lg border border-border bg-card/50 p-4">
        <h3 className="mb-3 font-semibold text-foreground">Vehicle</h3>
        <p className="font-medium">
          {vehicle.brand} {vehicle.model}
        </p>
        <p className="text-sm text-muted-foreground">
          {vehicle.year} • {vehicle.type} • {vehicle.passengers} passengers
        </p>
      </div>

      {/* Window Summary */}
      <div className="rounded-lg border border-border bg-card/50 p-4">
        <h3 className="mb-3 font-semibold text-foreground">Rental Period</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Service</span>
            <span className="font-medium">{serviceType.replace(/_/g, " ")}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Pickup</span>
            <span className="font-medium">{dateTime.format(new Date(pickupAt))}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Return</span>
            <span className="font-medium">{dateTime.format(new Date(returnAt))}</span>
          </div>
          {extras.length > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Extras</span>
              <span className="font-medium">
                {extras
                  .map((e) => `${e.extraType.replace(/_/g, " ")}${e.quantity > 1 ? ` ×${e.quantity}` : ""}`)
                  .join(", ")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Discount code */}
      <div className="rounded-lg border border-border bg-card/50 p-4">
        <Label htmlFor="discountCode" className="font-semibold">
          Discount code
        </Label>
        <div className="mt-2 flex gap-2">
          <Input
            id="discountCode"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Enter code"
            className="border-border bg-background"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => setDiscountCode(codeInput.trim())}
            className="border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-accent-gold-foreground"
          >
            Apply
          </Button>
          {discountCode && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setCodeInput("");
                setDiscountCode("");
              }}
            >
              Remove
            </Button>
          )}
        </div>
        {discountCode && quoteStatus === "error" && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {quoteError}
          </p>
        )}
      </div>

      {/* Loyalty points */}
      {loyaltyPoints > 0 && (
        <label className="flex items-center gap-3 rounded-lg border border-border bg-card/50 p-4 text-sm">
          <input
            type="checkbox"
            checked={redeemLoyalty}
            onChange={(e) => setRedeemLoyalty(e.target.checked)}
          />
          <span>
            Use my loyalty points ({loyaltyPoints.toLocaleString("en-NG")} available). The discount
            applied is shown in the price below.
          </span>
        </label>
      )}

      <QuoteSummary quote={quote} status={quoteStatus} error={quoteError} />

      {/* Navigation Buttons */}
      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={prevStep}
          className="flex-1 border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-accent-gold-foreground"
        >
          Back
        </Button>
        <Button
          type="button"
          onClick={nextStep}
          disabled={!canContinue}
          className="flex-1 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90 disabled:opacity-50"
        >
          Continue to Details
        </Button>
      </div>
    </div>
  );
}
