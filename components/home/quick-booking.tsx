"use client";

/**
 * Homepage quick booking (Requirements 14.10, 16.1, 23.3, 25.3).
 *
 * Client island: holds the pickup/return/category form state and sends the
 * visitor to the Fleet_Page with `category`, `pickupAt` and `returnAt`, which
 * `parseFleetQuery` reads to filter the listing and check availability for
 * that window.
 *
 * - Pickup and return are Africa/Lagos `datetime-local` values. Their `min`
 *   is set in an effect after hydration, never during render, so the server
 *   and first client render match.
 * - The category is a labelled select of every Fleet_Filter, text only.
 * - Errors are linked to their field with `aria-describedby` and appear
 *   after the first submit attempt. Every control is at least 44px tall.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { FLEET_FILTER_LABELS, isFleetFilter } from "@/lib/fleet/filter";
import { lagosDateTimeLocal } from "@/lib/fleet/booking-form";
import { DEFAULT_CATEGORY } from "@/lib/fleet/query";
import { FLEET_FILTERS } from "@/lib/fleet/types";
import { cn } from "@/lib/utils";
import {
  quickBookingHref,
  validateQuickBooking,
  type QuickBookingErrors,
  type QuickBookingValues,
} from "./quick-booking-core";

export const QUICK_BOOKING_HEADING = "Find an available vehicle";

const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const fieldClass = cn(
  "min-h-11 w-full rounded-lg border bg-surface px-3 py-2 text-base text-text-primary",
  focusRing,
);

const labelClass = "text-sm font-medium text-text-primary";

export function QuickBooking() {
  const router = useRouter();
  const id = useId();
  const ids = {
    title: `${id}-title`,
    hint: `${id}-hint`,
    pickup: `${id}-pickup`,
    pickupError: `${id}-pickup-error`,
    return: `${id}-return`,
    returnError: `${id}-return-error`,
    category: `${id}-category`,
  };
  const pickupRef = useRef<HTMLInputElement>(null);
  const returnRef = useRef<HTMLInputElement>(null);

  const [values, setValues] = useState<QuickBookingValues>({
    pickup: "",
    return: "",
    category: DEFAULT_CATEGORY,
  });
  const [errors, setErrors] = useState<QuickBookingErrors>({});
  const [submitted, setSubmitted] = useState(false);
  // Earliest pickup is the current Lagos time; computed after hydration.
  const [minNow, setMinNow] = useState<string | undefined>(undefined);

  useEffect(() => {
    setMinNow(lagosDateTimeLocal(new Date()));
  }, []);

  const update = (patch: Partial<QuickBookingValues>) => {
    const next = { ...values, ...patch };
    setValues(next);
    if (submitted) setErrors(validateQuickBooking(next, new Date()));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validateQuickBooking(values, new Date());
    setErrors(found);
    if (found.pickup) return pickupRef.current?.focus();
    if (found.return) return returnRef.current?.focus();
    router.push(quickBookingHref(values));
  };

  const describedBy = (...list: (string | false | undefined)[]) =>
    list.filter(Boolean).join(" ") || undefined;

  return (
    <section
      aria-labelledby={ids.title}
      className="bg-surface-muted px-4 py-12 text-text-primary sm:px-6 md:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 max-w-2xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
            Quick booking
          </p>
          <h2 id={ids.title} className="mb-3 text-balance">
            {QUICK_BOOKING_HEADING}
          </h2>
          <p className="text-lg text-text-muted">
            Choose your pickup and return times and a category to see which vehicles are free.
          </p>
        </div>

        <form
          noValidate
          onSubmit={onSubmit}
          className="rounded-2xl border border-border bg-surface-raised p-5 shadow-sm md:p-6"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-start">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.pickup} className={labelClass}>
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
                className={cn(fieldClass, errors.pickup ? "border-destructive" : "border-border")}
              />
              {errors.pickup && (
                <p id={ids.pickupError} className="text-sm text-destructive">
                  {errors.pickup}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.return} className={labelClass}>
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
                className={cn(fieldClass, errors.return ? "border-destructive" : "border-border")}
              />
              {errors.return && (
                <p id={ids.returnError} className="text-sm text-destructive">
                  {errors.return}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.category} className={labelClass}>
                Vehicle category
              </label>
              <select
                id={ids.category}
                name="category"
                value={values.category}
                onChange={(e) => {
                  if (isFleetFilter(e.target.value)) update({ category: e.target.value });
                }}
                className={cn(fieldClass, "border-border")}
              >
                {FLEET_FILTERS.map((filter) => (
                  <option key={filter} value={filter}>
                    {FLEET_FILTER_LABELS[filter]}
                  </option>
                ))}
              </select>
            </div>

            {/* The spacer keeps the button level with the fields from 1024px. */}
            <div className="flex flex-col gap-1.5">
              <span aria-hidden="true" className="hidden text-sm lg:block">
                &nbsp;
              </span>
              <button
                type="submit"
                className={cn(
                  "btn-primary inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-6 py-2 text-sm font-semibold lg:w-auto",
                  focusRing,
                )}
              >
                Search vehicles
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <p id={ids.hint} className="mt-4 text-sm text-text-muted">
            Times are in Abuja time (WAT).
          </p>
        </form>
      </div>
    </section>
  );
}
