"use client";

/**
 * Details-page booking form island (Requirements 19.7, 19.8, 19.10, 19.11).
 *
 * - Service_Mode choices come from `allowedServiceModes(vehicle, policy)`,
 *   computed on the server and passed in as `serviceModes`. Self_Drive and
 *   Chauffeur_Driven are offered as a radio group only when both are allowed;
 *   otherwise the single mode is fixed, and a chauffeur-only vehicle states so.
 * - Pickup and return are Africa/Lagos `datetime-local` values. Their `min`
 *   is set after hydration in an effect, never during render, so the server
 *   and first client render match.
 * - Submit starts the existing booking flow at `/booking/{id}` with the
 *   values as query parameters, which that page reads to prefill step 1. The
 *   Booking_Engine still validates everything, including the self-drive policy.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays } from "lucide-react";
import type { ServiceMode } from "@/lib/booking/validation";
import {
  CHAUFFEUR_ONLY_NOTICE,
  SERVICE_MODE_LABELS,
  bookingHref,
  lagosDateTimeLocal,
  validateBookingForm,
  type BookingFormErrors,
  type BookingFormValues,
} from "@/lib/fleet/booking-form";
import { cn } from "@/lib/utils";

export interface BookingFormProps {
  vehicleId: string;
  /** Display name used in accessible names, e.g. "Mercedes-Benz S-Class". */
  vehicleName: string;
  /** Allowed Service_Modes for this vehicle and the Self_Drive_Policy. */
  serviceModes: readonly ServiceMode[];
  /** Enquiry link used when no mode can be booked online. */
  enquireHref: string;
  /** In-page link to the availability calendar. */
  availabilityHref: string;
}

const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const buttonBase = cn(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold",
  focusRing,
);

const inputClass = cn(
  "min-h-11 w-full rounded-lg border bg-surface px-3 py-2 text-base text-text-primary",
  focusRing,
);

/** Default mode when the visitor has not chosen: chauffeur if offered. */
function defaultMode(modes: readonly ServiceMode[]): ServiceMode {
  return modes.includes("chauffeur_driven") ? "chauffeur_driven" : (modes[0] ?? "chauffeur_driven");
}

export function BookingForm({
  vehicleId,
  vehicleName,
  serviceModes,
  enquireHref,
  availabilityHref,
}: BookingFormProps) {
  const router = useRouter();
  const id = useId();
  const ids = {
    pickup: `${id}-pickup`,
    pickupError: `${id}-pickup-error`,
    return: `${id}-return`,
    returnError: `${id}-return-error`,
    hint: `${id}-hint`,
    service: `${id}-service`,
    serviceError: `${id}-service-error`,
    notice: `${id}-notice`,
  };
  const pickupRef = useRef<HTMLInputElement>(null);
  const returnRef = useRef<HTMLInputElement>(null);

  const [values, setValues] = useState<BookingFormValues>({
    pickup: "",
    return: "",
    serviceMode: defaultMode(serviceModes),
  });
  const [errors, setErrors] = useState<BookingFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  // Current Lagos time as the earliest pickup; computed after hydration.
  const [minNow, setMinNow] = useState<string | undefined>(undefined);

  useEffect(() => {
    setMinNow(lagosDateTimeLocal(new Date()));
  }, []);

  const bothModes = serviceModes.includes("self_drive") && serviceModes.includes("chauffeur_driven");
  const chauffeurOnly = !serviceModes.includes("self_drive") && serviceModes.includes("chauffeur_driven");

  if (serviceModes.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-text-muted">
          This vehicle cannot be booked online. Contact us to arrange it.
        </p>
        <Link href={enquireHref} className={cn("btn-primary w-full", buttonBase)}>
          Enquire
          <span className="sr-only"> about the {vehicleName}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const update = (patch: Partial<BookingFormValues>) => {
    const next = { ...values, ...patch };
    setValues(next);
    // Re-check live only after the first submit attempt, so errors do not
    // appear while the visitor is still filling the form in.
    if (submitted) setErrors(validateBookingForm(next, serviceModes, new Date()));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validateBookingForm(values, serviceModes, new Date());
    setErrors(found);
    if (found.pickup) return pickupRef.current?.focus();
    if (found.return) return returnRef.current?.focus();
    if (found.serviceMode) return;
    router.push(bookingHref(vehicleId, values));
  };

  const describedBy = (...list: (string | false | undefined)[]) =>
    list.filter(Boolean).join(" ") || undefined;

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5" aria-label={`Book the ${vehicleName}`}>
      <p id={ids.hint} className="text-sm text-text-muted">
        Times are in Abuja time (WAT).
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.pickup} className="text-sm font-medium text-text-primary">
            Pickup date and time
          </label>
          <input
            ref={pickupRef}
            id={ids.pickup}
            name="pickup"
            type="datetime-local"
            required
            min={minNow}
            value={values.pickup}
            onChange={(e) => update({ pickup: e.target.value })}
            aria-invalid={errors.pickup ? true : undefined}
            aria-describedby={describedBy(ids.hint, errors.pickup && ids.pickupError)}
            className={cn(inputClass, errors.pickup ? "border-destructive" : "border-border")}
          />
          {errors.pickup && (
            <p id={ids.pickupError} className="text-sm text-destructive">
              {errors.pickup}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.return} className="text-sm font-medium text-text-primary">
            Return date and time
          </label>
          <input
            ref={returnRef}
            id={ids.return}
            name="return"
            type="datetime-local"
            required
            min={values.pickup || minNow}
            value={values.return}
            onChange={(e) => update({ return: e.target.value })}
            aria-invalid={errors.return ? true : undefined}
            aria-describedby={describedBy(ids.hint, errors.return && ids.returnError)}
            className={cn(inputClass, errors.return ? "border-destructive" : "border-border")}
          />
          {errors.return && (
            <p id={ids.returnError} className="text-sm text-destructive">
              {errors.return}
            </p>
          )}
        </div>
      </div>

      {bothModes ? (
        <fieldset
          aria-describedby={errors.serviceMode ? ids.serviceError : undefined}
          className="space-y-2"
        >
          <legend className="mb-2 text-sm font-medium text-text-primary">Service</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {serviceModes.map((mode) => (
              <label
                key={mode}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-sm font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                  values.serviceMode === mode
                    ? "border-accent-gold bg-surface-muted"
                    : "border-border",
                )}
              >
                <input
                  type="radio"
                  name={ids.service}
                  value={mode}
                  checked={values.serviceMode === mode}
                  onChange={() => update({ serviceMode: mode })}
                  className="h-4 w-4 accent-accent-gold"
                />
                {SERVICE_MODE_LABELS[mode]}
              </label>
            ))}
          </div>
          {errors.serviceMode && (
            <p id={ids.serviceError} className="text-sm text-destructive">
              {errors.serviceMode}
            </p>
          )}
        </fieldset>
      ) : (
        <div className="space-y-1">
          <p className="text-sm">
            <span className="font-medium text-text-primary">Service: </span>
            <span data-testid="booking-service-mode">{SERVICE_MODE_LABELS[serviceModes[0]]}</span>
          </p>
          {chauffeurOnly && (
            <p
              id={ids.notice}
              data-testid="chauffeur-only-notice"
              className="rounded-lg border border-accent-gold bg-surface-muted px-3 py-2 text-sm text-text-primary"
            >
              {CHAUFFEUR_ONLY_NOTICE}.
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" className={cn("btn-primary flex-1", buttonBase)}>
          Book Now
          <span className="sr-only"> {vehicleName}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <Link
          href={availabilityHref}
          className={cn(
            buttonBase,
            "flex-1 border-2 border-accent-gold text-accent-gold hover:bg-surface-muted",
          )}
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          Check availability
        </Link>
      </div>
    </form>
  );
}
