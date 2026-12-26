/**
 * Homepage "why choose us" highlights strip (Requirements 1.8, 4.4, 14.10, 21.1).
 *
 * Server Component: static copy taken from the Why Choose Us page, Phosphor
 * icons from the SSR entry (no emoji), semantic tokens only, and no client JavaScript. Links to
 * `/why-choose-us` for the full list.
 */
import Link from "next/link";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  MapPin,
  UserCheck,
} from "@phosphor-icons/react/dist/ssr";

export const HIGHLIGHTS_HEADING = "Why choose Hilton-Rides";

interface Highlight {
  title: string;
  description: string;
  icon: Icon;
}

export const HIGHLIGHTS: readonly Highlight[] = [
  {
    title: "Professional chauffeurs",
    description: "Experienced drivers available for a premium driven experience.",
    icon: UserCheck,
  },
  {
    title: "24/7 concierge",
    description: "Round-the-clock support via WhatsApp for any assistance you need.",
    icon: Clock,
  },
  {
    title: "Prime location",
    description: "Conveniently located at Transcorp Hilton Hotel Abuja for easy access.",
    icon: MapPin,
  },
  {
    title: "Seamless booking",
    description: "Easy 5-step process with real-time availability and instant confirmation.",
    icon: CalendarCheck,
  },
];

const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function HighlightsSection() {
  return (
    <section
      aria-labelledby="home-highlights-title"
      className="bg-surface-muted px-4 py-16 text-text-primary sm:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
              The Hilton-Rides difference
            </p>
            <h2 id="home-highlights-title" className="mb-3 text-balance">
              {HIGHLIGHTS_HEADING}
            </h2>
            <p className="text-lg text-text-muted">
              Premium vehicles and dedicated service for guests of Transcorp Hilton Abuja and
              visiting business travellers.
            </p>
          </div>
          <Link
            href="/why-choose-us"
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-lg font-semibold text-accent-gold underline-offset-4 hover:underline md:self-auto ${focusRing}`}
          >
            All our benefits
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map(({ title, description, icon: Icon }) => (
            <li
              key={title}
              className="h-full rounded-2xl border border-border bg-surface-raised p-6"
            >
              <span className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-accent-gold/40 text-accent-gold">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mb-2 text-xl">{title}</h3>
              <p className="text-base text-text-muted">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
