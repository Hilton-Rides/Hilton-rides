import { Navbar } from "@/components/shared/navbar";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { BrandHero } from "@/components/home/brand-hero";
import { FleetSection } from "@/components/home/fleet-section";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { HighlightsSection } from "@/components/home/highlights-section";
import { LuxuryCta } from "@/components/home/luxury-cta";
import { QuickBooking } from "@/components/home/quick-booking";
import { TestimonialsSection } from "@/components/home/testimonials-section";
import { Reveal } from "@/components/motion/reveal";
import { getNavbarState } from "@/lib/auth/navbar-session";
import { getHomeFleet } from "@/lib/fleet/server/home";
import { getFavouriteState } from "@/lib/fleet/server/favourite-state";
import { favouriteRenderer } from "@/components/fleet/favourite-slot";
import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = staticPageMetadata("home");

/**
 * Homepage. A Server Component (Requirement 24.1): the Navbar gets the session
 * from the server (Requirement 8.6) and the fleet is loaded here once. Hero
 * slides come from featured vehicles with a valid image (Requirement 9.1);
 * when no slide qualifies, the static brand hero renders instead
 * (Requirement 9.5).
 *
 * Order: hero, quick booking (client island), Fleet_Section with the shared
 * VehicleCard (Requirements 14.9, 16.1), why-choose-us highlights,
 * testimonials, Luxury_CTA (Requirement 20). The hero holds the only `h1`;
 * every section below has one `h2` (Requirement 2.5). Sections below the
 * hero are wrapped in `Reveal`, which is visible in the server HTML and
 * animates only after mount (Requirements 22.2 to 22.5).
 */
export default async function HomePage() {
  const [{ session, isStaff, unreadCount, selfDriveEnabled }, { slides, fleet }, favourites] =
    await Promise.all([getNavbarState(), getHomeFleet(), getFavouriteState()]);

  return (
    <>
      <Navbar
        session={session}
        isStaff={isStaff}
        unreadCount={unreadCount}
        selfDriveEnabled={selfDriveEnabled}
      />
      <main id="main-content" className="min-h-screen bg-surface text-text-primary">
        {slides.length > 0 ? (
          <>
            <h1 className="sr-only">Hilton-Rides luxury car rental in Abuja</h1>
            <HeroCarousel slides={slides} />
          </>
        ) : (
          <BrandHero />
        )}
        <Reveal>
          <QuickBooking />
        </Reveal>
        <Reveal>
          <FleetSection result={fleet} renderFavourite={favouriteRenderer(favourites)} />
        </Reveal>
        <Reveal>
          <HighlightsSection />
        </Reveal>
        <Reveal>
          <TestimonialsSection />
        </Reveal>
        <Reveal>
          <LuxuryCta />
        </Reveal>
      </main>
      <WhatsAppButton />
    </>
  );
}
