/**
 * About page (`/about`). Server Component.
 * Describes Hilton-Rides and its relationship to Transcorp Hilton Abuja guests
 * (Requirement 21.2).
 */
import type { Metadata } from "next";
import type { ComponentType } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  ShieldCheck,
  Sparkle,
  Tag,
} from "@phosphor-icons/react/dist/ssr";
import { staticPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = staticPageMetadata("about");

const VALUES: ReadonlyArray<{
  icon: ComponentType<{ className?: string; weight?: "regular"; "aria-hidden"?: boolean }>;
  title: string;
  description: string;
}> = [
  {
    icon: Sparkle,
    title: "Premium quality",
    description:
      "A carefully chosen fleet of premium vehicles, prepared and inspected before every rental.",
  },
  {
    icon: ShieldCheck,
    title: "Professionalism",
    description:
      "Courteous, punctual service from our team and licensed chauffeurs.",
  },
  {
    icon: Eye,
    title: "Discretion",
    description:
      "We respect the privacy of our guests, executives and visiting delegations.",
  },
  {
    icon: Tag,
    title: "Transparent pricing",
    description:
      "Clear, itemised pricing so you know what you are paying before you confirm.",
  },
];

const ctaClass =
  "btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm";

export default function AboutPage() {
  return (
    <div className="bg-surface text-text-primary">
      <header className="border-b border-border px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
            About Hilton-Rides
          </p>
          <h1 className="mb-4 text-balance">Premium mobility for Abuja</h1>
          <p className="mx-auto max-w-2xl text-lg text-text-muted">
            Luxury car rental and chauffeur service, built around the needs of
            guests at Transcorp Hilton Abuja.
          </p>
        </div>
      </header>

      <section
        aria-labelledby="about-story-title"
        className="px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="mx-auto max-w-3xl">
          <h2 id="about-story-title" className="mb-6 text-balance">
            Our story
          </h2>
          <div className="space-y-4 text-lg text-text-muted">
            <p>
              Hilton-Rides was created to give guests of Transcorp Hilton Abuja
              a dependable way to get around the city in comfort. Our service is
              available to hotel guests and to authorised business service
              users.
            </p>
            <p>
              Whether you arrive at the airport, attend a meeting or explore
              Abuja, you can book a premium vehicle with or without a
              chauffeur, and have everything arranged in one place.
            </p>
            <p>
              We keep the experience simple: a fleet we look after, a team that
              is easy to reach, and a booking process that shows you real
              availability and clear pricing.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="about-values-title"
        className="border-y border-border bg-surface-raised px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="mx-auto max-w-6xl">
          <h2 id="about-values-title" className="mb-10 text-center text-balance">
            What we stand for
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(({ icon: Icon, title, description }) => (
              <li
                key={title}
                className="rounded-xl border border-border bg-surface p-6"
              >
                <span
                  className="mb-4 inline-flex size-11 items-center justify-center rounded-full border border-border text-accent-gold"
                  aria-hidden="true"
                >
                  <Icon className="size-6" weight="regular" aria-hidden />
                </span>
                <h3 className="mb-2 text-xl">{title}</h3>
                <p className="text-text-muted">{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-labelledby="about-cta-title"
        className="bg-surface-inverse px-4 py-14 text-text-on-inverse sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="about-cta-title" className="mb-3 text-balance">
            Ready to ride with us?
          </h2>
          <p className="mb-8 text-text-on-inverse-muted">
            Explore the fleet, see what we offer, or get in touch with our team.
          </p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/vehicles" className={ctaClass}>
              Explore the fleet
              <ArrowRight className="size-4" weight="bold" aria-hidden />
            </Link>
            <Link
              href="/services"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-accent-gold-on-inverse px-6 py-3 text-sm font-semibold text-accent-gold-on-inverse transition-colors hover:bg-accent-gold-on-inverse hover:text-surface-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Our services
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
