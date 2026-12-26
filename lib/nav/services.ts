/**
 * Services catalogue shared by the Services page (`/services`) and the navbar
 * Services dropdown (Requirements 6.2, 21.3, 21.4). Pure; no I/O and no icons,
 * so it is safe to import from Server and Client Components alike.
 *
 * Each `id` is the anchor of that service's section on the Services page, so a
 * service is reachable at `/services#<id>`.
 */

export interface Service {
  /** Stable lowercase kebab-case anchor, used as `<section id>` and `#fragment`. */
  readonly id: string;
  readonly label: string;
  /** One-line summary, suitable for the page section and a dropdown item. */
  readonly description: string;
  /** Existing route the section's call to action links to. */
  readonly ctaHref: string;
}

export const SELF_DRIVE_SERVICE_ID = "self-drive-rental" as const;

export const SERVICES = [
  {
    id: "chauffeur-services",
    label: "Chauffeur Services",
    description:
      "Professional drivers for a comfortable, stress-free journey around Abuja.",
    ctaHref: "/vehicles",
  },
  {
    id: "airport-transfers",
    label: "Airport Transfers",
    description:
      "Reliable pick-up and drop-off between the airport and Transcorp Hilton Abuja.",
    ctaHref: "/contact",
  },
  {
    id: "corporate-travel",
    label: "Corporate Travel",
    description:
      "Vehicles and drivers for business trips, meetings and visiting delegations.",
    ctaHref: "/contact",
  },
  {
    id: "hourly-hire",
    label: "Hourly Hire",
    description:
      "Book a vehicle by the hour for meetings, errands and short city trips.",
    ctaHref: "/vehicles",
  },
  {
    id: SELF_DRIVE_SERVICE_ID,
    label: "Self-Drive Rental",
    description:
      "Rent a vehicle from our fleet and drive it yourself, on your own schedule.",
    ctaHref: "/vehicles",
  },
] as const satisfies readonly Service[];

export type ServiceId = (typeof SERVICES)[number]["id"];

/**
 * Services to show given the `self_drive_enabled` setting. Self-Drive Rental
 * is omitted while the setting is false (Requirement 21.4). Does not mutate
 * `SERVICES`.
 */
export function visibleServices(selfDriveEnabled: boolean): readonly Service[] {
  return selfDriveEnabled
    ? SERVICES
    : SERVICES.filter((s) => s.id !== SELF_DRIVE_SERVICE_ID);
}
