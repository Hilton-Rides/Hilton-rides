/**
 * Luxury_CTA: the compact closing call to action (Requirement 20).
 *
 * Server Component: no hooks, no browser APIs, no motion library. Renders one
 * `h2`, one supporting sentence of at most 25 words (20.1), a primary Book Now
 * link and a secondary Explore Fleet link, both to the Fleet_Page `/vehicles`
 * (20.1, Navbar convention for Book Now).
 *
 * Fixed dark (20.3, 4.4, 4.5): Deep Black `surface-inverse` in both themes, a
 * Luxury Gold hairline, and `*-on-inverse` tokens chosen for that surface.
 *
 * Height (20.2): the spacing is budgeted so the section stays at or below
 * 360px from 1024px and at or below 480px below 1024px (about 300px and
 * 420px with the default type scale). There is no hard `max-height`, because
 * a cap with clipping would hide text when the visitor enlarges the font size.
 *
 * Links stack vertically at full width below 640px (20.4); every link is at
 * least 48px tall. Hover effects change only `transform` and `filter`
 * (22.3); the lift is `motion-safe` only (22.4).
 */
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const LUXURY_CTA_HEADING = "Ready to Experience Luxury?";

/** Supporting sentence; at most 25 words (Requirement 20.1). */
export const LUXURY_CTA_LINE =
  "Book your premium vehicle today and enjoy exclusive benefits as a guest of Transcorp Hilton Abuja.";

export const LUXURY_CTA_HREFS = {
  bookNow: "/vehicles",
  exploreFleet: "/vehicles",
} as const;

const linkBase =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-6 py-3 text-base font-semibold sm:w-auto " +
  "transition-[transform,filter] duration-(--dur-fast) ease-(--ease) hover:brightness-110 motion-safe:hover:-translate-y-0.5 " +
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-blue-on-inverse";

export interface LuxuryCtaProps {
  /** Extra classes for the section, for example rounded corners inside a page container. */
  className?: string;
}

export function LuxuryCta({ className }: LuxuryCtaProps = {}) {
  return (
    <section
      aria-labelledby="luxury-cta-title"
      data-testid="luxury-cta"
      className={`relative overflow-hidden bg-surface-inverse px-4 py-12 text-text-on-inverse sm:px-6 lg:px-8 lg:py-14${className ? ` ${className}` : ""}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-accent-gold-on-inverse/70 to-transparent"
      />
      <div className="relative mx-auto max-w-3xl text-center">
        <h2 id="luxury-cta-title" className="mb-3 text-balance text-text-on-inverse">
          {LUXURY_CTA_HEADING}
        </h2>
        <p className="mx-auto mb-6 max-w-2xl text-lg text-text-on-inverse-muted">
          {LUXURY_CTA_LINE}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href={LUXURY_CTA_HREFS.bookNow}
            className={`${linkBase} bg-accent-gold-on-inverse text-surface-inverse`}
          >
            Book Now
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
          <Link
            href={LUXURY_CTA_HREFS.exploreFleet}
            className={`${linkBase} border-2 border-accent-gold-on-inverse text-accent-gold-on-inverse`}
          >
            Explore Fleet
          </Link>
        </div>
      </div>
    </section>
  );
}
