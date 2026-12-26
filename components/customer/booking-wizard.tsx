"use client";

import { useEffect, useState } from "react";
import { useBookingStore } from "@/lib/stores/booking-store";
import type { BookingPrefill } from "@/lib/fleet/booking-form";
import type { Vehicle } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

interface BookingWizardProps {
  vehicle: Vehicle;
  /** Step 1 values from the details-page booking form (Requirement 19.10). */
  prefill?: BookingPrefill | null;
  children: React.ReactNode;
}

/** Local-midnight Date for YYYY-MM-DD, the form the availability calendar uses. */
function localDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const steps = [
  { number: 1, title: "Dates & Chauffeur" },
  { number: 2, title: "Extras" },
  { number: 3, title: "Review & Pricing" },
  { number: 4, title: "Guest Info" },
  { number: 5, title: "Payment" },
];

export function BookingWizard({ vehicle, prefill = null, children }: BookingWizardProps) {
  const {
    currentStep,
    setVehicle,
    prevStep,
    createdBooking,
    setServiceType,
    setDates,
    setTimes,
    goToStep,
  } = useBookingStore();
  const [prefillApplied, setPrefillApplied] = useState(false);

  // Initialize vehicle on mount
  useEffect(() => {
    setVehicle(vehicle);
  }, [vehicle, setVehicle]);

  // Apply the prefill once, after setVehicle so a vehicle switch cannot erase
  // it. A booking already held in this tab is left untouched.
  useEffect(() => {
    if (!prefill || prefillApplied) return;
    if (!useBookingStore.getState().createdBooking) {
      if (prefill.serviceType) setServiceType(prefill.serviceType);
      if (prefill.window) {
        const w = prefill.window;
        setDates(localDate(w.startYmd), localDate(w.endYmd));
        setTimes(w.pickupTime, w.returnTime);
      }
      goToStep(1);
    }
    // Drop the query so a refresh later in the flow does not re-apply it.
    window.history.replaceState(null, "", window.location.pathname);
    setPrefillApplied(true);
  }, [prefill, prefillApplied, setServiceType, setDates, setTimes, goToStep]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Optional: Reset booking when leaving the wizard
      // resetBooking();
    };
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-8 py-8">
      {/* Progress Indicator */}
      <div className="relative">
        {/* Progress Bar Background */}
        <div className="absolute left-0 top-5 h-0.5 w-full bg-border" />

        {/* Active Progress Bar */}
        <motion.div
          className="absolute left-0 top-5 h-0.5 bg-accent-gold"
          initial={{ width: "0%" }}
          animate={{
            width: `${((currentStep - 1) / (steps.length - 1)) * 100}%`,
          }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
        />

        {/* Step Indicators */}
        <div className="relative flex justify-between">
          {steps.map((step) => {
            const isActive = currentStep === step.number;
            const isCompleted = currentStep > step.number;

            return (
              <div key={step.number} className="flex flex-col items-center">
                {/* Step Circle */}
                <motion.div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-semibold transition-colors ${
                    isActive
                      ? "border-accent-gold bg-accent-gold text-accent-gold-foreground"
                      : isCompleted
                        ? "border-accent-gold bg-accent-gold text-accent-gold-foreground"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                  initial={false}
                  animate={{
                    scale: isActive ? 1.1 : 1,
                  }}
                  transition={{ duration: 0.2 }}
                >
                  {isCompleted ? (
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  ) : (
                    step.number
                  )}
                </motion.div>

                {/* Step Title */}
                <span
                  className={`mt-2 text-xs font-medium transition-colors sm:text-sm ${
                    isActive
                      ? "text-accent-gold"
                      : isCompleted
                        ? "text-foreground"
                        : "text-muted-foreground"
                  }`}
                >
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      {/* Remount once the prefill is applied: step 1's calendar reads its
          initial range on mount only. */}
      <motion.div
        key={`${currentStep}-${prefillApplied ? "prefilled" : "initial"}`}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.3 }}
        className="rounded-lg border border-border bg-card p-6 shadow-lg backdrop-blur-sm"
      >
        {children}
      </motion.div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={prevStep}
          disabled={currentStep === 1 || Boolean(createdBooking)}
          className="border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-accent-gold-foreground"
        >
          Previous
        </Button>

        <div className="text-sm text-muted-foreground">
          Step {currentStep} of {steps.length}
        </div>

        {/* Next button is handled by individual step components */}
      </div>
    </div>
  );
}
