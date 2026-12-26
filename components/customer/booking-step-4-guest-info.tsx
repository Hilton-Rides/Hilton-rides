"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useBookingStore } from "@/lib/stores/booking-store";
import { parseGuestContact } from "@/lib/guest/contact";
import { lagosInstant } from "@/lib/booking/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface BookingStep4Props {
  /** True when the visitor is signed out and guest checkout is enabled. */
  guestCheckout?: boolean;
}

type Errors = Partial<Record<"fullName" | "email" | "phone" | "pickupLocation" | "dropoffLocation" | "flightNumber" | "flightArrivalAt", string>>;

export function BookingStep4GuestInfo({ guestCheckout = false }: BookingStep4Props) {
  const {
    serviceType,
    guestInfo,
    guestContact,
    pickupLocation,
    dropoffLocation,
    flightNumber,
    flightArrivalAt,
    setGuestInfo,
    setGuestContact,
    setBookingDetails,
    nextStep,
    prevStep,
  } = useBookingStore();

  const [contact, setContact] = useState(guestContact);
  const [pickup, setPickup] = useState(pickupLocation);
  const [dropoff, setDropoff] = useState(dropoffLocation);
  const [flight, setFlight] = useState(flightNumber);
  // Stored as an ISO instant; the input works in Lagos wall-clock "YYYY-MM-DDTHH:mm".
  const [arrival, setArrival] = useState(() =>
    flightArrivalAt
      ? new Date(new Date(flightArrivalAt).getTime() + 60 * 60_000).toISOString().slice(0, 16)
      : "",
  );
  const [room, setRoom] = useState(guestInfo.roomNumber ?? "");
  const [requests, setRequests] = useState(guestInfo.specialRequests ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const pathname = usePathname();

  const isAirportPickup = serviceType === "airport_pickup";

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {};

    if (guestCheckout) {
      const parsed = parseGuestContact(contact);
      if (!parsed.ok) {
        const msg = parsed.error;
        if (/name/i.test(msg)) next.fullName = msg;
        else if (/email/i.test(msg)) next.email = msg;
        else next.phone = msg;
      }
    }
    if (!pickup.trim()) next.pickupLocation = "Pickup location is required";
    if (!dropoff.trim()) next.dropoffLocation = "Drop-off location is required";

    let arrivalIso = "";
    if (isAirportPickup) {
      if (!flight.trim()) next.flightNumber = "Flight number is required for airport pickup";
      const [d, t] = arrival.split("T");
      const iso = d && t ? lagosInstant(d, t) : null;
      if (!iso) next.flightArrivalAt = "Flight arrival time is required for airport pickup";
      else arrivalIso = iso;
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (guestCheckout) setGuestContact(contact);
    setBookingDetails({
      pickupLocation: pickup.trim(),
      dropoffLocation: dropoff.trim(),
      flightNumber: flight.trim(),
      flightArrivalAt: arrivalIso,
    });
    setGuestInfo({ ...guestInfo, roomNumber: room, specialRequests: requests });
    nextStep();
    toast.success("Details saved");
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div>
        <h2 className="text-2xl font-bold text-foreground">
          {guestCheckout ? "Your Details" : "Pickup Details"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Please provide your details for a seamless pickup experience at
          Transcorp Hilton Hotel Abuja.
        </p>
      </div>

      {guestCheckout && (
        <fieldset className="space-y-4 rounded-lg border border-accent-gold/60 p-4">
          <legend className="px-2 text-sm font-semibold">Contact (booking as guest)</legend>
          <p className="text-sm text-muted-foreground">
            We will email you a private link to view, pay for and manage this booking. Already have an
            account?{" "}
            <a className="text-accent-blue underline-offset-4 hover:underline" href={`/login?redirectTo=${encodeURIComponent(pathname ?? "/")}`}>
              Sign in
            </a>
          </p>
          <div className="space-y-2">
            <Label htmlFor="guestFullName">Full name</Label>
            <Input
              id="guestFullName"
              autoComplete="name"
              value={contact.fullName}
              onChange={(e) => setContact({ ...contact, fullName: e.target.value })}
              error={errors.fullName}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guestEmail">Email</Label>
            <Input
              id="guestEmail"
              type="email"
              autoComplete="email"
              value={contact.email}
              onChange={(e) => setContact({ ...contact, email: e.target.value })}
              error={errors.email}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guestPhone">Phone</Label>
            <Input
              id="guestPhone"
              type="tel"
              autoComplete="tel"
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              error={errors.phone}
            />
          </div>
        </fieldset>
      )}

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="pickupLocation">Pickup location</Label>
          <Input
            id="pickupLocation"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
            error={errors.pickupLocation}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="dropoffLocation">Drop-off location</Label>
          <Input
            id="dropoffLocation"
            value={dropoff}
            onChange={(e) => setDropoff(e.target.value)}
            error={errors.dropoffLocation}
          />
        </div>

        {isAirportPickup && (
          <>
            <div className="space-y-2">
              <Label htmlFor="flightNumber">Flight number</Label>
              <Input
                id="flightNumber"
                placeholder="e.g., BA123"
                value={flight}
                onChange={(e) => setFlight(e.target.value)}
                error={errors.flightNumber}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="flightArrivalAt">Flight arrival (Lagos time)</Label>
              <Input
                id="flightArrivalAt"
                type="datetime-local"
                value={arrival}
                onChange={(e) => setArrival(e.target.value)}
                error={errors.flightArrivalAt}
              />
            </div>
          </>
        )}

        <div className="space-y-2">
          <Label htmlFor="roomNumber">
            Room Number{" "}
            <span className="text-xs text-muted-foreground">(Optional)</span>
          </Label>
          <Input
            id="roomNumber"
            placeholder="e.g., 1205"
            maxLength={20}
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="specialRequests">
            Special Requests{" "}
            <span className="text-xs text-muted-foreground">(Optional)</span>
          </Label>
          <Textarea
            id="specialRequests"
            rows={4}
            maxLength={500}
            placeholder="Any special requirements or preferences..."
            value={requests}
            onChange={(e) => setRequests(e.target.value)}
          />
        </div>
      </div>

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
          type="submit"
          className="flex-1 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
        >
          Continue to Payment
        </Button>
      </div>
    </form>
  );
}
