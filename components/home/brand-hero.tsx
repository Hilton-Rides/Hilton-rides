/**
 * Static brand hero (Requirement 9.5). Server Component rendered instead of
 * the Hero_Carousel when no featured vehicle has a valid image. Shows no
 * vehicle data, so nothing is fabricated.
 */
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";

const ctaBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm";

export function BrandHero() {
  return (
    <section
      aria-labelledby="home-hero-title"
      className="relative overflow-hidden bg-surface-inverse text-text-on-inverse"
    >
      {/* Top padding clears the transparent navbar that overlays the hero. */}
      <div className="mx-auto flex min-h-120 max-w-4xl flex-col items-center justify-center px-4 pb-16 pt-28 text-center sm:px-6 md:min-h-150 lg:px-8 lg:pt-32">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold-on-inverse">
          Hilton-Rides · Abuja
        </p>
        <h1 id="home-hero-title" className="mb-4 text-balance text-text-on-inverse">
          Luxury car rental and chauffeur service
        </h1>
        <p className="mx-auto mb-8 max-w-2xl text-lg text-text-on-inverse-muted">
          Premium vehicles and dedicated drivers for guests of Transcorp Hilton
          Abuja and visiting business travellers.
        </p>
        <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link href="/vehicles" className={`btn-primary ${ctaBase}`}>
            Explore the fleet
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/contact"
            className={`${ctaBase} border-2 border-accent-gold-on-inverse font-semibold text-accent-gold-on-inverse transition-colors hover:bg-accent-gold-on-inverse/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring`}
          >
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}
