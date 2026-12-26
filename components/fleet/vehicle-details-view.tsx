/**
 * Vehicle_Details_Page body (Requirements 19.1-19.6, 19.12, 19.13, 13.10, 13.12, 24.1).
 *
 * Server Component: no "use client", no hooks, no browser APIs. Every value
 * comes from the `VehicleDetail` loaded on the server. Client code is limited to
 * islands: the `VehicleGallery` (thumbnail selection, lazy full-screen viewer,
 * attribution), the `BookingForm` (pickup/return, Service_Mode, prefilled
 * start of the booking flow; Requirements 19.7, 19.8, 19.10) and the related
 * vehicle cards' image fallback and the `FavouriteToggle` slots (Requirement 18.1).
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import type { ServiceMode } from "@/lib/booking/validation";
import type { VehicleDetail } from "@/lib/fleet/server/vehicle-detail";
import type { VehicleListItem } from "@/lib/fleet/types";
import { AVAILABILITY_LABELS } from "@/lib/fleet/availability-status";
import { AVAILABILITY_SECTION_ID, cardCta, cardHrefs, RATE_ON_REQUEST } from "@/lib/fleet/card";
import {
  buildDetailSpecList,
  CALENDAR_WEEKDAYS,
  type CalendarDay,
  type CalendarMonth,
  type DurationRate,
} from "@/lib/fleet/detail";
import { formatDate, formatNaira } from "@/lib/format/locale";
import { BookingForm } from "./booking-form";
import { VehicleCard } from "./vehicle-card";
import { VehicleGallery } from "./vehicle-gallery";

/** Element id of the booking panel that holds the BookingForm island. */
export const BOOKING_SECTION_ID = "book";

const STATUS_DOT: Record<VehicleDetail["availability"], string> = {
  available: "bg-accent-blue",
  booked: "bg-accent-gold",
  in_maintenance: "bg-destructive",
  unavailable: "bg-text-muted",
};

const UNIT_SUFFIX: Record<DurationRate["unit"], string> = {
  hour: "/ hour",
  day: "/ day",
  week: "/ week",
  month: "/ month",
};

const linkBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const sectionClass = "border-t border-border py-12";

export interface VehicleDetailsViewProps {
  vehicle: VehicleDetail;
  durationRates: DurationRate[];
  calendar: CalendarMonth;
  related: VehicleListItem[];
  /**
   * Service_Modes offered by the booking form, from
   * `allowedServiceModes(vehicle, self_drive_enabled)` on the server.
   */
  serviceModes: ServiceMode[];
  /** Favourite control for this vehicle (FavouriteToggle island), shown by the name. */
  favouriteSlot?: ReactNode;
  /** Favourite control per related vehicle card. */
  renderFavourite?: (vehicle: VehicleListItem) => ReactNode;
}

export function VehicleDetailsView({
  vehicle,
  durationRates,
  calendar,
  related,
  serviceModes,
  favouriteSlot,
  renderFavourite,
}: VehicleDetailsViewProps) {
  const name = `${vehicle.brand} ${vehicle.model}`;
  const cta = cardCta(vehicle);
  const enquireHref = cardHrefs(vehicle, "enquire").cta;
  const specs = buildDetailSpecList(vehicle.specs);
  const category = vehicle.category?.name?.trim() || null;
  const description = vehicle.description?.trim() || null;
  const lists = [
    { id: "features", title: "Key features", items: vehicle.features },
    { id: "safety", title: "Safety features", items: vehicle.safetyFeatures },
    { id: "conditions", title: "Rental conditions", items: vehicle.rentalConditions },
  ].filter((l) => l.items.length > 0);

  return (
    <div className="bg-surface text-text-primary">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm">
          <ol className="flex flex-wrap items-center gap-2 text-text-muted">
            <li>
              <Link
                href="/"
                className="inline-flex items-center hover:text-text-primary max-lg:min-h-11 max-lg:min-w-11"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-4 w-4" />
            </li>
            <li>
              <Link
                href="/vehicles"
                className="inline-flex items-center hover:text-text-primary max-lg:min-h-11 max-lg:min-w-11"
              >
                Fleet
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-4 w-4" />
            </li>
            <li aria-current="page" className="font-medium text-text-primary">
              {name}
            </li>
          </ol>
        </nav>

        <div className="grid gap-8 pb-12 lg:grid-cols-2 lg:gap-12">
          <VehicleGallery
            vehicle={{ brand: vehicle.brand, model: vehicle.model, year: vehicle.year }}
            images={vehicle.gallery}
          />

          <div className="space-y-6">
            <header className="space-y-3">
              <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold uppercase tracking-widest text-accent-gold">
                {category && <span>{category}</span>}
                {category && <span aria-hidden="true">·</span>}
                <span>{vehicle.year}</span>
              </p>
              {favouriteSlot != null ? (
                <div className="flex items-start justify-between gap-4">
                  <h1 className="text-balance">{name}</h1>
                  {favouriteSlot}
                </div>
              ) : (
                <h1 className="text-balance">{name}</h1>
              )}
              {vehicle.isSample && (
                <p>
                  <span className="inline-flex items-center rounded-full bg-surface-inverse px-3 py-1 text-xs font-semibold text-text-on-inverse">
                    Sample listing
                  </span>
                </p>
              )}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
                <DetailFact term="Manufacturer" value={vehicle.brand} />
                <DetailFact term="Model" value={vehicle.model} />
                <DetailFact term="Year" value={String(vehicle.year)} />
                {category && <DetailFact term="Category" value={category} />}
              </dl>
            </header>

            <p className="flex items-center gap-2 text-sm">
              <span
                aria-hidden="true"
                className={`inline-block h-2.5 w-2.5 rounded-full ${STATUS_DOT[vehicle.availability]}`}
              />
              <span className="sr-only">Availability: </span>
              <span className="font-medium">{AVAILABILITY_LABELS[vehicle.availability]}</span>
              <span className="text-text-muted">for the next 24 hours</span>
            </p>

            <p className="text-3xl font-semibold" data-testid="detail-rate">
              {cta.priceLabel}
              {cta.priceLabel !== RATE_ON_REQUEST && (
                <span className="text-base font-normal text-text-muted"> / day</span>
              )}
            </p>

            <section
              id={BOOKING_SECTION_ID}
              aria-labelledby="book-title"
              className="space-y-4 rounded-xl border border-border bg-surface-raised p-6"
            >
              <h2 id="book-title" className="text-xl">
                {vehicle.isSample ? "Interested in this vehicle?" : "Book this vehicle"}
              </h2>
              {vehicle.isSample ? (
                <>
                  <p className="text-sm text-text-muted">
                    This is a sample listing and cannot be booked online. Contact us for
                    rates and availability.
                  </p>
                  <Link href={enquireHref} className={`btn-primary ${linkBase} w-full`}>
                    Enquire
                    <span className="sr-only"> about the {name}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <BookingForm
                  vehicleId={vehicle.id}
                  vehicleName={name}
                  serviceModes={serviceModes}
                  enquireHref={enquireHref}
                  availabilityHref={`#${AVAILABILITY_SECTION_ID}`}
                />
              )}
            </section>
          </div>
        </div>

        {description && (
          <section aria-labelledby="about-title" className={sectionClass}>
            <h2 id="about-title" className="mb-4">
              About this vehicle
            </h2>
            <p className="max-w-3xl text-lg text-text-muted">{description}</p>
          </section>
        )}

        {specs.length > 0 && (
          <section aria-labelledby="specs-title" className={sectionClass}>
            <h2 id="specs-title" className="mb-6">
              Specifications
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {specs.map((spec) => (
                <div
                  key={spec.key}
                  data-spec={spec.key}
                  className="rounded-lg border border-border bg-surface-raised p-4"
                >
                  <dt className="text-sm text-text-muted">{spec.label}</dt>
                  <dd className="mt-1 text-lg font-medium">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {lists.length > 0 && (
          <section aria-labelledby="features-title" className={sectionClass}>
            <h2 id="features-title" className="mb-6">
              Features and conditions
            </h2>
            <div className="grid gap-8 md:grid-cols-3">
              {lists.map((list) => (
                <div key={list.id} data-list={list.id}>
                  <h3 className="mb-3 text-xl">{list.title}</h3>
                  <ul className="list-disc space-y-2 pl-5 text-text-muted marker:text-accent-gold">
                    {list.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="pricing-title" className={sectionClass}>
          <h2 id="pricing-title" className="mb-6">
            Pricing
          </h2>
          {durationRates.length > 0 ? (
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {durationRates.map((rate) => (
                <div
                  key={rate.unit}
                  data-rate={rate.unit}
                  className="rounded-lg border border-border bg-surface-raised p-4"
                >
                  <dt className="text-sm text-text-muted">{rate.label}</dt>
                  <dd className="mt-1 text-2xl font-semibold">
                    {formatNaira(rate.amountNaira)}
                    <span className="text-sm font-normal text-text-muted">
                      {" "}
                      {UNIT_SUFFIX[rate.unit]}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-text-muted">
              {RATE_ON_REQUEST}.{" "}
              <Link href={enquireHref} className="font-medium text-accent-blue underline">
                Contact us for a quote
              </Link>
              .
            </p>
          )}
          {durationRates.length > 0 && (
            <p className="mt-4 text-sm text-text-muted">
              The booking flow shows the full price for your dates, including any
              seasonal adjustments and extras.
            </p>
          )}
        </section>

        <section
          id={AVAILABILITY_SECTION_ID}
          aria-labelledby="availability-title"
          className={`${sectionClass} scroll-mt-24`}
        >
          <h2 id="availability-title" className="mb-2">
            Availability
          </h2>
          <p className="mb-6 text-text-muted">
            Currently {AVAILABILITY_LABELS[vehicle.availability].toLowerCase()}. Marked
            dates are already booked or blocked.
          </p>
          <MonthCalendar calendar={calendar} />
        </section>

        {related.length > 0 && (
          <section aria-labelledby="related-title" className={sectionClass}>
            <h2 id="related-title" className="mb-6">
              Related vehicles
            </h2>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <li key={item.id}>
                  <VehicleCard
                    vehicle={item}
                    headingLevel="h3"
                    favouriteSlot={renderFavourite?.(item)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function DetailFact({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-text-muted">{term}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function dayLabel(day: CalendarDay): string {
  // Noon on the day keeps the formatted date inside the Lagos day.
  const noon = new Date(new Date(day.startIso).getTime() + 12 * 3_600_000).toISOString();
  return `${formatDate(noon)}, ${day.unavailable ? "unavailable" : "available"}`;
}

function MonthCalendar({ calendar }: { calendar: CalendarMonth }) {
  const cells: (CalendarDay | null)[] = [
    ...Array.from({ length: calendar.leadingBlanks }, () => null),
    ...calendar.days,
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div className="max-w-md rounded-xl border border-border bg-surface-raised p-4">
      <table className="w-full table-fixed border-separate border-spacing-1 text-center text-sm">
        <caption className="mb-3 text-left text-lg font-semibold">{calendar.label}</caption>
        <thead>
          <tr>
            {CALENDAR_WEEKDAYS.map((d) => (
              <th key={d} scope="col" className="py-1 text-xs font-medium text-text-muted">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((day, i) =>
                day ? (
                  <td
                    key={day.date}
                    data-date={day.date}
                    data-unavailable={day.unavailable ? "true" : undefined}
                    aria-current={day.today ? "date" : undefined}
                    className={[
                      "rounded-md py-2",
                      day.unavailable
                        ? "bg-surface-inverse text-text-on-inverse line-through"
                        : day.past
                          ? "text-text-muted"
                          : "text-text-primary",
                      day.today ? "ring-2 ring-accent-gold" : "",
                    ].join(" ")}
                  >
                    <span aria-hidden="true">{day.day}</span>
                    <span className="sr-only">{dayLabel(day)}</span>
                  </td>
                ) : (
                  <td key={`blank-${w}-${i}`} aria-hidden="true" />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 flex flex-wrap gap-4 text-xs text-text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm border border-border" />
          Available
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm bg-surface-inverse" />
          Unavailable
        </li>
      </ul>
    </div>
  );
}
