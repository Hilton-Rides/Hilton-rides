/**
 * Shared Vehicle_Card (Requirements 14.1-14.10, 13.10, 13.12, 11.5, 11.6).
 *
 * Server-compatible: no "use client", no hooks, no browser APIs. The only
 * client code is the image island (`VehicleCardImage`, error fallback) and
 * whatever the caller passes in `favouriteSlot` (the FavouriteToggle island).
 * Every fleet surface (fleet page, homepage Fleet_Section, related vehicles)
 * renders this one component from `VehicleListItem` data.
 *
 * Decisions come from the pure core: CTA and price text from `cardCta`, link
 * targets from `cardHrefs`, specifications (empty values omitted) from
 * `buildSpecList`, the electric badge from the Electric Fleet_Filter and the
 * status label from `AVAILABILITY_LABELS`.
 *
 * Hover: the image scales to 1.05 and the shadow rises over `--dur` (240ms)
 * with `--ease`. The scale is applied only without a reduced-motion
 * preference, and the global reduced-motion rule makes the shadow change
 * instant.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Crown,
  Fuel,
  Settings2,
  Snowflake,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { buildSpecList, cardCta, cardHrefs, RATE_ON_REQUEST, type SpecItem } from "@/lib/fleet/card";
import { AVAILABILITY_LABELS } from "@/lib/fleet/availability-status";
import { matchesFleetFilter } from "@/lib/fleet/filter";
import type { AvailabilityStatus, BookingWindow, VehicleListItem } from "@/lib/fleet/types";
import { imageAlt } from "@/lib/images/gallery-set";
import { VehicleCardImage } from "./vehicle-card-image";

/**
 * Rendered image width for the 1/2/3-column fleet grid: one column below
 * 640px, two from 640px, three from 1024px, capped by the 1280px container.
 */
export const VEHICLE_CARD_SIZES =
  "(min-width: 1280px) 400px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

const SPEC_ICONS: Record<SpecItem["icon"], LucideIcon> = {
  Users,
  Briefcase,
  Settings2,
  Fuel,
  Snowflake,
};

/** Status dot colour per Availability_Status (label text stays text-primary for contrast). */
const STATUS_DOT: Record<AvailabilityStatus, string> = {
  available: "bg-accent-blue",
  booked: "bg-accent-gold",
  in_maintenance: "bg-destructive",
  unavailable: "bg-text-muted",
};

const linkBase =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const badgeBase =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm";

export interface VehicleCardProps {
  vehicle: VehicleListItem;
  /** Preload the image; set only for cards in the first visible row. */
  priority?: boolean;
  /** Heading level for the vehicle name, to fit the page outline. */
  headingLevel?: "h2" | "h3";
  /** Favourite control (FavouriteToggle island), shown over the image. */
  favouriteSlot?: ReactNode;
  /** Fleet_Page pickup/return window; Book Now prefills the booking flow with it. */
  bookingWindow?: BookingWindow | null;
}

export function VehicleCard({
  vehicle,
  priority = false,
  headingLevel = "h3",
  favouriteSlot,
  bookingWindow,
}: VehicleCardProps) {
  const name = `${vehicle.brand} ${vehicle.model}`;
  const cta = cardCta(vehicle);
  const hrefs = cardHrefs(vehicle, cta.kind, bookingWindow);
  const specs = buildSpecList(vehicle);
  const isElectric = matchesFleetFilter(vehicle, "electric");
  const category = vehicle.categoryName?.trim() || null;
  const description = vehicle.description?.trim() || null;
  const Heading = headingLevel;

  return (
    <article
      data-testid="vehicle-card"
      data-cta={cta.kind}
      className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface-raised text-text-primary shadow-sm transition-shadow duration-(--dur) ease-(--ease) hover:shadow-xl"
    >
      <div
        data-testid="vehicle-card-media"
        className="relative aspect-16/10 w-full overflow-hidden bg-surface-muted"
      >
        <VehicleCardImage
          src={vehicle.mainImage?.url ?? null}
          alt={imageAlt(vehicle)}
          sizes={VEHICLE_CARD_SIZES}
          priority={priority}
        />

        {(vehicle.isFeatured || isElectric || vehicle.isSample) && (
          <ul aria-label="Highlights" className="absolute left-3 top-3 flex flex-wrap gap-2 pr-14">
            {vehicle.isFeatured && (
              <li className={`${badgeBase} bg-accent-gold text-accent-gold-foreground`}>
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Premium
              </li>
            )}
            {isElectric && (
              <li className={`${badgeBase} bg-surface-raised text-text-primary`}>
                <Zap className="h-3.5 w-3.5 text-accent-blue" aria-hidden="true" />
                Electric
              </li>
            )}
            {vehicle.isSample && (
              <li className={`${badgeBase} bg-surface-inverse text-text-on-inverse`}>
                Sample listing
              </li>
            )}
          </ul>
        )}

        {favouriteSlot != null && (
          <div className="absolute right-2 top-2 z-10">{favouriteSlot}</div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="space-y-1">
          <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-widest text-accent-gold">
            {category && <span>{category}</span>}
            {category && <span aria-hidden="true">·</span>}
            <span>{vehicle.year}</span>
          </p>
          <Heading className="text-xl leading-snug text-text-primary">{name}</Heading>
          <p className="flex items-center gap-2 text-sm text-text-primary">
            <span
              aria-hidden="true"
              className={`inline-block h-2 w-2 rounded-full ${STATUS_DOT[vehicle.availability]}`}
            />
            <span className="sr-only">Availability: </span>
            {AVAILABILITY_LABELS[vehicle.availability]}
          </p>
        </div>

        {description && (
          <p className="line-clamp-2 text-sm text-text-muted">{description}</p>
        )}

        {specs.length > 0 && (
          <dl aria-label="Specifications" className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {specs.map((spec) => {
              const Icon = SPEC_ICONS[spec.icon];
              return (
                <div key={spec.key} data-spec={spec.key} className="flex items-center gap-2">
                  <dt className="flex items-center gap-2 text-text-muted">
                    <Icon className="h-4 w-4 shrink-0 text-accent-gold" aria-hidden="true" />
                    {spec.label}
                  </dt>
                  <dd className="ml-auto font-medium text-text-primary">{spec.value}</dd>
                </div>
              );
            })}
          </dl>
        )}

        <div className="mt-auto space-y-4">
          <p className="text-lg font-semibold text-text-primary">
            {cta.priceLabel}
            {cta.priceLabel !== RATE_ON_REQUEST && (
              <span className="text-sm font-normal text-text-muted"> / day</span>
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={hrefs.details}
              className={`${linkBase} border-2 border-accent-gold text-accent-gold transition-colors duration-(--dur-fast) hover:bg-surface-muted`}
            >
              View Details
              <span className="sr-only"> for {name}</span>
            </Link>
            <Link href={hrefs.cta} className={`btn-primary ${linkBase}`}>
              {cta.label}
              <span className="sr-only"> {name}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
