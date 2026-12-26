"use client";

import { useEffect, useMemo } from "react";
import { useBookingStore } from "@/lib/stores/booking-store";
import { AvailabilityCalendar } from "@/components/customer/availability-calendar";
import { QuoteSummary } from "@/components/customer/quote-summary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { toast } from "sonner";
import type { DateRange } from "react-day-picker";
import { CHAUFFEUR_SERVICE_TYPES, type ServiceType } from "@/lib/booking/types";
import type { ServiceMode } from "@/lib/booking/validation";
import {
  CHAUFFEUR_ONLY_NOTICE,
  isChauffeurOnly,
  offeredServiceType,
  serviceTypesForModes,
} from "@/lib/fleet/booking-form";

interface BookingStep1Props {
  vehicleId: string;
  /**
   * Service_Modes from `allowedServiceModes(vehicle, selfDriveEnabled)`,
   * computed on the server with the Self_Drive_Policy (Req 19.7, 19.8).
   */
  serviceModes: readonly ServiceMode[];
}

const SERVICE_LABELS: Record<ServiceType, string> = {
  chauffeur_driven: "Chauffeur-driven",
  airport_pickup: "Airport pickup",
  airport_dropoff: "Airport drop-off",
  point_to_point: "Point to point",
  hourly_chauffeur: "Hourly chauffeur",
  daily_rental: "Daily rental",
  weekly_rental: "Weekly rental",
  monthly_rental: "Monthly rental",
  corporate: "Corporate",
  one_way_transfer: "One-way transfer",
  round_trip: "Round trip",
  hotel_pickup: "Hotel pickup",
  event_vip: "Event / VIP",
  self_drive: "Self-drive",
};

export function BookingStep1Dates({ vehicleId, serviceModes }: BookingStep1Props) {
  const {
    startDate,
    endDate,
    pickupTime,
    returnTime,
    pickupAt,
    returnAt,
    serviceType,
    quote,
    quoteStatus,
    quoteError,
    setServiceType,
    setDates,
    setTimes,
    nextStep,
  } = useBookingStore();

  // Only offer service types the vehicle and the Self_Drive_Policy allow
  // (Req 6.6, 6.7, 19.7, 19.8), so the engine never has to reject the choice.
  const serviceOptions = useMemo(() => serviceTypesForModes(serviceModes), [serviceModes]);
  const chauffeurOnly = isChauffeurOnly(serviceModes);

  // A choice restored from storage or made before the policy changed may no
  // longer be offered; fall back to an offered type after hydration.
  useEffect(() => {
    const offered = offeredServiceType(serviceType, serviceOptions);
    if (offered !== serviceType) setServiceType(offered);
  }, [serviceType, serviceOptions, setServiceType]);

  const initialRange: DateRange | undefined =
    startDate && endDate ? { from: startDate, to: endDate } : undefined;

  const canContinue = Boolean(pickupAt && returnAt) && quoteStatus !== "error";

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      toast.error("Please select both start and end dates");
      return;
    }
    if (!pickupAt || !returnAt) {
      toast.error("Please enter valid pickup and return times");
      return;
    }
    nextStep();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">
          Select Your Dates
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose your service, pickup and return dates and times (Lagos time).
          Unavailable dates are blocked.
        </p>
      </div>

      {/* Service type */}
      <div className="space-y-2">
        <Label htmlFor="serviceType" className="text-base font-semibold">
          Service
        </Label>
        <Select
          id="serviceType"
          value={offeredServiceType(serviceType, serviceOptions)}
          onChange={(e) => setServiceType(e.target.value as ServiceType)}
          aria-describedby={chauffeurOnly ? "serviceType-chauffeur-only" : undefined}
        >
          {serviceOptions.map((t) => (
            <option key={t} value={t}>
              {SERVICE_LABELS[t]}
            </option>
          ))}
        </Select>
        {chauffeurOnly && (
          <p
            id="serviceType-chauffeur-only"
            data-testid="chauffeur-only-notice"
            className="text-sm font-medium text-text-primary"
          >
            {CHAUFFEUR_ONLY_NOTICE}
          </p>
        )}
        {CHAUFFEUR_SERVICE_TYPES.has(serviceType) && (
          <p className="text-sm text-muted-foreground">
            A professional chauffeur is included with this service.
          </p>
        )}
      </div>

      {/* Calendar */}
      <div>
        <AvailabilityCalendar
          vehicleId={vehicleId}
          onDateSelect={(start, end) => setDates(start, end)}
          initialRange={initialRange}
        />
      </div>

      {/* Times */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="pickupTime">Pickup time</Label>
          <Input
            id="pickupTime"
            type="time"
            value={pickupTime}
            onChange={(e) => setTimes(e.target.value, returnTime)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="returnTime">Return time</Label>
          <Input
            id="returnTime"
            type="time"
            value={returnTime}
            onChange={(e) => setTimes(pickupTime, e.target.value)}
          />
        </div>
      </div>

      {/* Server quote preview */}
      {pickupAt && returnAt && (
        <QuoteSummary
          quote={quote}
          status={quoteStatus}
          error={quoteError}
          title="Price Preview"
        />
      )}

      <Button
        type="submit"
        disabled={!canContinue}
        className="w-full bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
      >
        Continue to Extras
      </Button>
    </form>
  );
}
