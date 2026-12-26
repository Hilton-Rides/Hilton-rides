/**
 * Services page (`/services`). Server Component.
 * One anchored section per service (Requirement 21.3); Self-Drive Rental is
 * omitted while the `self_drive_enabled` setting is false (Requirement 21.4).
 */
import type { Metadata } from "next";
import type { ComponentType } from "react";
import Link from "next/link";
import {
  AirplaneTilt,
  ArrowRight,
  Briefcase,
  CheckCircle,
  Clock,
  Key,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import { loadSystemSettings } from "@/lib/settings/server";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import { visibleServices, type ServiceId } from "@/lib/nav/services";
import { staticPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = staticPageMetadata("services");

// Settings are read on the server; re-check periodically so a change to
// `self_drive_enabled` appears without a redeploy.
export const revalidate = 60;

interface ServiceContent {
  icon: ComponentType<{
    className?: string;
    weight?: "regular" | "bold" | "fill";
    "aria-hidden"?: boolean;
  }>;
  highlights: readonly string[];
  ctaLabel: string;
}

const CONTENT: Record<ServiceId, ServiceContent> = {
  "chauffeur-services": {
    icon: UserCircle,
    highlights: [
      "Licensed, professional drivers",
      "Discreet, punctual and well presented",
      "Local knowledge of Abuja routes",
      "Choose from our premium sedans and SUVs",
    ],
    ctaLabel: "Choose a vehicle",
  },
  "airport-transfers": {
    icon: AirplaneTilt,
    highlights: [
      "Pick-up and drop-off coordinated with your arrival or departure",
      "Direct transfers to and from Transcorp Hilton Abuja",
      "Comfortable vehicles with room for luggage",
      "Arrange by contacting our team",
    ],
    ctaLabel: "Arrange a transfer",
  },
  "corporate-travel": {
    icon: Briefcase,
    highlights: [
      "Vehicles for executives, teams and delegations",
      "Flexible arrangements for multi-day schedules",
      "Professional drivers for business meetings",
      "Tailored to your itinerary",
    ],
    ctaLabel: "Talk to our team",
  },
  "hourly-hire": {
    icon: Clock,
    highlights: [
      "Pay for the hours you need",
      "Suited to meetings, errands and city tours",
      "Vehicle and driver stay with you throughout",
      "A minimum booking duration applies",
    ],
    ctaLabel: "Browse vehicles",
  },
  "self-drive-rental": {
    icon: Key,
    highlights: [
      "Drive the vehicle yourself on your own schedule",
      "Select from the fleet's available vehicles",
      "Booking, payment and confirmation handled online",
      "Subject to the rental terms and eligibility requirements",
    ],
    ctaLabel: "Browse vehicles",
  },
};

/**
 * Reads the `self_drive_enabled` setting. Falls back to true when settings
 * cannot be loaded (for example a database failure) so the page still renders.
 */
async function isSelfDriveEnabled(): Promise<boolean> {
  try {
    const settings = await loadSystemSettings();
    return settings.selfDriveEnabled;
  } catch {
    return DEFAULT_SETTINGS.selfDriveEnabled;
  }
}

const ctaClass =
  "btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm";

export default async function ServicesPage() {
  const services = visibleServices(await isSelfDriveEnabled());

  return (
    <div className="bg-surface text-text-primary">
      <header className="border-b border-border px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
            Hilton-Rides
          </p>
          <h1 className="mb-4 text-balance">Our Services</h1>
          <p className="mx-auto max-w-2xl text-lg text-text-muted">
            Premium transport for guests of Transcorp Hilton Abuja, whether you
            want a driver, a ride from the airport or a vehicle of your own.
          </p>

          <nav aria-label="Services" className="mt-8">
            <ul className="flex flex-wrap items-center justify-center gap-2">
              {services.map((service) => (
                <li key={service.id}>
                  <a
                    href={`#${service.id}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface-raised px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-accent-gold hover:text-accent-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {service.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      {services.map((service, index) => {
        const content = CONTENT[service.id as ServiceId];
        const Icon = content.icon;
        const raised = index % 2 === 1;

        return (
          <section
            key={service.id}
            id={service.id}
            aria-labelledby={`${service.id}-title`}
            className={`scroll-mt-28 border-b border-border px-4 py-14 sm:px-6 sm:py-16 lg:px-8 ${
              raised ? "bg-surface-raised" : "bg-surface"
            }`}
          >
            <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
              <div>
                <span
                  className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-border bg-surface text-accent-gold"
                  aria-hidden="true"
                >
                  <Icon className="size-6" weight="regular" aria-hidden />
                </span>
                <h2 id={`${service.id}-title`} className="mb-3 text-balance">
                  {service.label}
                </h2>
                <p className="text-lg text-text-muted">{service.description}</p>
              </div>

              <div>
                <ul className="mb-8 space-y-3">
                  {content.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-start gap-3">
                      <CheckCircle
                        className="mt-1 size-5 shrink-0 text-accent-gold"
                        weight="fill"
                        aria-hidden
                      />
                      <span className="text-text-primary">{highlight}</span>
                    </li>
                  ))}
                </ul>
                <Link href={service.ctaHref} className={ctaClass}>
                  {content.ctaLabel}
                  <ArrowRight className="size-4" weight="bold" aria-hidden />
                </Link>
              </div>
            </div>
          </section>
        );
      })}

      <section
        aria-labelledby="services-help-title"
        className="bg-surface-inverse px-4 py-14 text-text-on-inverse sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="services-help-title" className="mb-3 text-balance">
            Not sure which service fits?
          </h2>
          <p className="mb-8 text-text-on-inverse-muted">
            Tell us about your trip and our team will recommend the right
            vehicle and arrangement.
          </p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/contact" className={ctaClass}>
              Contact us
              <ArrowRight className="size-4" weight="bold" aria-hidden />
            </Link>
            <Link
              href="/vehicles"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-accent-gold-on-inverse px-6 py-3 text-sm font-semibold text-accent-gold-on-inverse transition-colors hover:bg-accent-gold-on-inverse hover:text-surface-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View the fleet
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
