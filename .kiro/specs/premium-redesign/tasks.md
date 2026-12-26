# Implementation Plan

## Overview

Phase 2 implementation: premium redesign, image root-cause fix and hydration fix for Hilton-Rides. Tasks are ordered so the token/theme foundation and pure core land first, then the data layer and migration, then server pages with client islands, then page coverage, then the verification sweeps. Subtasks marked `*` are optional tests; the 13 property subtasks map one-to-one to the design's correctness properties. Phase 1 engines (availability, pricing, booking, settings) are reused, not modified, except the additive self-drive guard and settings entry called out below.

## Tasks

- [x] 1. Design tokens and typography
- [x] 1.1 Define tokens and typography
  - Define the semantic token set (surface, surface-raised, surface-inverse, text-primary, text-muted, accent-gold, accent-blue, brown, border, ring) with a light and a dark value each, and the motion tokens, in `app/globals.css` and `tailwind.config.ts`
  - Darken light-mode gold/blue to meet 4.5:1 on Ivory; brighten dark-mode values for Charcoal
  - Load the display and sans typefaces through `next/font` with `display: swap` and the responsive `clamp()` type scale; set body ≥16px, line-height 1.6
  - Add the global `prefers-reduced-motion` rule that zeroes durations and disables reveal/parallax
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 22.1_
- [ ]* 1.2 Example test: token sets have identical keys across themes and every declared text/surface token pair meets the 1.7 contrast ratios
  - _Requirements: 1.2, 1.7_

- [x] 2. Theme system
- [x] 2.1 Reconfigure `ThemeProvider` to `defaultTheme="system"` with `enableSystem`, keep the `hilton-rides-theme` storage key, and keep `suppressHydrationWarning` only on `<html>`; drive colour transitions from tokens gated by reduced motion
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 23.6_
- [x] 2.2 Rebuild `ThemeToggle` as a Light/Dark/System control with sun/moon/monitor icons, a mount-safe initial icon, and an accessible name reflecting the current choice
  - _Requirements: 3.8, 3.9_
- [ ]* 2.3 Component test: toggle stores the preference, offers all three options, and exposes the current state through its accessible name
  - _Requirements: 3.2, 3.8_

- [x] 3. Pure listing, image and format core
- [x] 3.1 Implement `lib/format/locale.ts` (`formatNaira`, `formatDate` with fixed `en-NG`/`Africa/Lagos`) and `lib/theme/scroll-state.ts` (`navbarIsOpaque`)
  - _Requirements: 5.3, 5.4, 5.5, 23.2_
- [x] 3.2 Implement `lib/images/resolver.ts` (`resolveImageRef`, `storagePathToPublicUrl`, allow-list) and `lib/images/gallery-set.ts` (`buildGallerySet`, `imageAlt`)
  - _Requirements: 11.1, 11.2, 11.3, 11.8, 12.3_
- [x] 3.3 Implement `lib/fleet/availability-status.ts` (`classifyAvailability`, window selection) reusing `isBlocking`/`overlaps`
  - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_
- [x] 3.4 Implement `lib/fleet/filter.ts`, `lib/fleet/sort.ts` and `lib/fleet/query.ts` (`matchesFleetFilter`, `legacyTypeToFilter`, `compareForSort`, `parseFleetQuery`, `serializeFleetQuery`, `escapeLikePattern`)
  - _Requirements: 16.2, 16.4, 16.5, 16.6, 16.7, 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9_
- [x] 3.5 Implement card decision helpers `lib/fleet/card.ts` (`cardCta`, `buildSpecList`) and hero selection `lib/fleet/hero.ts` (`selectHeroSlides`)
  - _Requirements: 9.1, 9.4, 13.10, 13.12, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_
- [x] 3.6 Extend the Phase 1 booking core with `allowedServiceModes` and a sample/self-drive guard in `validateBookingRequest`, and add `self_drive_enabled` to `lib/settings/definitions.ts` (default true)
  - _Requirements: 13.11, 19.7, 19.8, 19.9, 19.11_
- [ ]* 3.7 Property test: hero slide selection (Property 1)
  - _Requirements: 9.1_
- [ ]* 3.8 Property test: storage-path → public URL round trip (Property 2)
  - _Requirements: 11.1_
- [ ]* 3.9 Property test: image host allow-list classification (Property 3)
  - _Requirements: 11.2, 11.3_
- [ ]* 3.10 Property test: gallery set construction (Property 4)
  - _Requirements: 12.3_
- [ ]* 3.11 Property test: availability classification equals reference model (Property 5)
  - _Requirements: 15.3, 15.4, 15.5, 15.6, 15.7_
- [ ]* 3.12 Property test: fleet filter mapping (Property 6)
  - _Requirements: 16.2_
- [ ]* 3.13 Property test: listing query round trip and totality (Property 7)
  - _Requirements: 16.4, 16.5, 16.6, 16.7, 17.1, 17.2, 17.8_
- [ ]* 3.14 Property test: sort comparators are deterministic permutations (Property 8)
  - _Requirements: 17.3, 17.4, 17.5, 17.6, 17.7_
- [ ]* 3.15 Property test: LIKE pattern escaping round trip (Property 9)
  - _Requirements: 17.9_
- [ ]* 3.16 Property test: locale-fixed formatting is environment-independent (Property 10)
  - _Requirements: 23.2_
- [ ]* 3.17 Property test: card CTA and price display decision (Property 11)
  - _Requirements: 13.10, 13.12, 14.4, 14.5, 14.6, 9.4_
- [ ]* 3.18 Property test: card specification list omits empty values (Property 12)
  - _Requirements: 14.1, 14.2, 14.3_
- [ ]* 3.19 Property test: booking eligibility and service-mode guard (Property 13)
  - _Requirements: 13.11, 19.7, 19.8, 19.11_

- [x] 4. Data layer and migration 020
- [x] 4.1 Author `lib/catalogue/sample-data.ts`: typed sample vehicles (Mercedes-Benz, Toyota, Lexus, Tesla, BYD, Changan, Range Rover, Land Rover) with verified specs + per-spec source URLs and up to five Wikimedia images each (view, author, licence, licenceUrl, sourceUrl)
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.6, 13.7_
- [x] 4.2 Write migration `020_fleet_redesign.sql`: add `is_sample`/`spec_sources`/`sample_key`, gate the price check on `is_sample`, add image `image_view`/`attribution`, one-primary and no-duplicate-url indexes, insert the `Bus` category, create `vehicle_favourites` with owner-only RLS, and insert `self_drive_enabled`
  - _Requirements: 12.1, 12.2, 12.4, 13.1, 13.5, 16.3, 18.4, 18.5, 19.9_
- [x] 4.3 In migration `020`, repair broken legacy `vehicle_images` rows to valid Wikimedia URLs per vehicle and delete rows that cannot be resolved; seed the sample catalogue idempotently from the dataset without touching pre-existing vehicle rows
  - _Requirements: 11.7, 13.1, 13.5, 13.7, 13.8_
- [x] 4.4 Point `next.config.ts` `images.remotePatterns` at exactly `**.supabase.co` and `upload.wikimedia.org`; add `public/images/brand-placeholder.svg` and the OG/background assets referenced by the layout, removing any reference to a still-missing asset
  - _Requirements: 11.4, 21.10_
- [ ]* 4.5 DB-harness test: migration applies, repairs broken rows, enforces one-primary/no-duplicate, creates favourites RLS, and leaves pre-existing vehicles/bookings unchanged; re-running is idempotent
  - _Requirements: 11.7, 12.2, 12.4, 13.8, 18.5_
- [ ]* 4.6 DB-harness test: every sample vehicle has spec sources, ≤5 distinct-view images with complete attribution under an allowed licence, and an assigned category
  - _Requirements: 13.2, 13.3, 13.4, 13.6, 13.7_

- [x] 5. Server data loaders
- [x] 5.1 Implement `getBatchAvailability(vehicleIds, window, now)` as a single batched query over blocking bookings + maintenance, classifying each vehicle with `classifyAvailability`
  - _Requirements: 15.6, 15.8_
- [x] 5.2 Implement `getFleetListing(query)` building one Supabase query from `FleetQuery` (filter→SQL, sort→order, escaped search, category join) and attaching batched availability and resolved main images
  - _Requirements: 16.8, 17.10, 11.1_
- [x] 5.3 Implement `getVehicleDetail(slug)` returning the vehicle, resolved Gallery_Set, category, specs, features and public availability intervals for the details page
  - _Requirements: 19.1, 19.13_
- [x] 5.4 Implement the `toggleFavourite` server action and `getFavourites` loader with owner-only access
  - _Requirements: 18.2, 18.4, 18.5_
- [ ]* 5.5 Integration test: fleet listing issues a single combined query and favourites enforce per-user isolation
  - _Requirements: 17.10, 18.5_

- [x] 6. Navbar, dropdowns, mobile menu and account menu
- [x] 6.1 Create `lib/nav/config.ts` (typed items, icons, dropdown entries) and rebuild the desktop `Navbar` with token surfaces, scroll-state via `navbarIsOpaque`, active-item `aria-current`, and Radix `DropdownMenu` panels that portal above content
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11_
- [x] 6.2 Make the customer layout an async Server Component that reads the session and staff status and passes `session`/`isStaff`/`unreadCount` to the client `Navbar`; render the `Account_Menu`, sign-out, and the staff notification badge
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_
- [x] 6.3 Build the `Mobile_Menu` as a Radix `Dialog` drawer with focus trap, scroll lock, expandable Fleet/Services groups, and close-on-route-change
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
- [ ]* 6.4 Component test: dropdown contents match config, keyboard open/arrow/escape behaviour works, and nav hrefs all resolve to existing routes
  - _Requirements: 5.7, 6.1, 6.2, 6.8, 6.9, 6.10_
- [ ]* 6.5 Component test: account menu content switches on auth/staff state and shows the unread badge in its accessible name
  - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 7. Checkpoint — foundation integrated
  - Verify theme follows OS then user choice without flashing, tokens drive both themes, navbar/dropdowns/mobile menu are readable and keyboard-operable, and the pure core and migration tests pass
  - _Requirements: 3.1, 4.1, 4.2, 6.3, 7.2_

- [x] 8. Hero carousel
- [x] 8.1 Convert `app/page.tsx` to a Server Component that loads featured vehicles, builds slides with `selectHeroSlides` and resolved images, and renders the static brand hero when no slide qualifies
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 24.1_
- [x] 8.2 Build the `HeroCarousel` client island on Swiper: first slide active in SSR and client, priority first image + lazy rest, responsive `sizes`, reserved height, View Details/Book Now (or Enquire) links
  - _Requirements: 9.6, 9.7, 9.8, 10.9, 10.10, 11.6_
- [x] 8.3 Implement carousel interaction: 6s autoplay, pause on hover/focus, stop on interaction, reduced-motion disables autoplay/animation, prev/next + pagination controls, keyboard arrows, swipe, labelled region with live announcements
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8_
- [ ]* 8.4 Component test: autoplay pauses on hover and stops after a control activation; reduced motion disables autoplay; controls expose accessible names
  - _Requirements: 10.2, 10.3, 10.4, 10.5_

- [x] 9. Fleet listing and vehicle card
- [x] 9.1 Build the shared `VehicleCard` (16:10 image, fields, icon specs via `buildSpecList`, badges, CTA via `cardCta`, favourite toggle, hover scale) with `next/image` error fallback to the placeholder
  - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 11.5, 11.6_
- [x] 9.2 Convert `app/(customer)/vehicles/page.tsx` to a Server Component that reads `searchParams`, calls `getFleetListing`, renders cards server-side, shows the result count, and renders the empty State_View with a clear-filters action
  - _Requirements: 16.5, 16.9, 16.10, 24.1_
- [x] 9.3 Build the `FleetControls` client island (filter chips for every Fleet_Filter, sort select, debounced search) that syncs state to the `category`/`sort`/`q` URL params
  - _Requirements: 16.1, 16.4, 17.1, 17.8, 25.4_
- [x] 9.4 Build the `Fleet_Section` on the homepage reusing `VehicleCard` and the filter set, replacing the three static category tiles and the emoji vehicle-type select
  - _Requirements: 14.9, 16.1_
- [x] 9.5 Implement the `FavouriteToggle` island (optimistic, rollback+toast on failure, sign-in redirect when unauthenticated) and the dashboard favourites list
  - _Requirements: 18.1, 18.2, 18.3, 18.6, 18.7_
- [ ]* 9.6 Component test: card renders correct CTA/badges per state, omits empty specs, and the favourite toggle rolls back on failure
  - _Requirements: 14.3, 14.4, 18.7_

- [x] 10. Vehicle details page and gallery
- [x] 10.1 Convert the details route to a Server Component using `getVehicleDetail`; render name/manufacturer/model/year/category, gallery, rate (or "Rate on request"), availability, specs (omitting empties), features/safety/conditions lists, pricing, month calendar and related vehicles
  - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.12, 19.13, 13.10, 13.12, 24.1_
- [x] 10.2 Build the `VehicleGallery` island (main viewer + thumbnails, selected `aria-current`, lazy full-screen lightbox, attribution footer, mobile scroll row)
  - _Requirements: 12.5, 12.6, 12.7, 12.8, 12.9, 24.3_
- [x] 10.3 Build the details `BookingForm` island: Service_Mode from `allowedServiceModes`, chauffeur-only notice when self-drive is disabled, submit prefilling the existing booking flow
  - _Requirements: 19.7, 19.8, 19.10, 19.11_
- [x] 10.4 Add the sample→live confirmation action (set rate, flag live, audit) gated on `vehicles.update`
  - _Requirements: 13.9_
- [ ]* 10.5 Component/integration test: gallery thumbnail selection and lightbox keyboard/close; service-mode options reflect vehicle and policy
  - _Requirements: 12.7, 12.8, 19.7, 19.8_

- [x] 11. Compact luxury CTA and motion
  - Rebuild the Luxury_CTA (one heading, ≤25-word line, Book Now + Explore Fleet, fixed dark background, height caps, mobile stacking) and add token-driven scroll-reveal/hover effects that respect reduced motion and keep SSR content visible
  - _Requirements: 20.1, 20.2, 20.3, 20.4, 22.2, 22.3, 22.4, 22.5, 22.6_

- [x] 12. New pages and page-coverage reskin
- [x] 12.1 Add the About page (`/about`) and the Services page (`/services`) with per-service anchored sections and CTAs, omitting Self-Drive Rental while `self_drive_enabled` is false
  - _Requirements: 21.2, 21.3, 21.4_
- [x] 12.2 Apply the Design_System and shared State_View/modal/form components across the homepage, fleet, details, comparison, booking/payment, confirmation, guest, dashboard, auth, contact, FAQ, how-it-works, why-choose-us, legal, not-found and footer pages, removing inverted `dark:` classes
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 21.1, 21.5, 21.6_
- [x] 12.3 Restyle the Admin_Shell (sidebar, header, tables, forms, cards, status badges, charts) with tokens in both themes
  - _Requirements: 21.7_
- [x] 12.4 Remove the demo files `app/button-effects-demo.tsx` and `app/(customer)/vehicles/[id]/gallery-demo.tsx` from production routes
  - _Requirements: 21.9_
- [x] 12.5 Add metadata, canonical URLs and Open Graph tags to the homepage, fleet, details, About and Services pages; add `Product` structured data to details; include About/Services and non-inactive vehicle slugs in the sitemap
  - _Requirements: 26.1, 26.2, 26.3_
- [ ]* 12.6 Example test: metadata/structured-data/sitemap builders output the expected unique values and include all non-inactive vehicle slugs
  - _Requirements: 26.1, 26.2, 26.3_
- [x] 12.7 Replace the remaining legacy homepage sections: delete `quick-booking-section.tsx`, `luxury-components-section.tsx`, `testimonials-section.tsx`, `vehicle-categories-section.tsx` and `home-cta-section.tsx` from `components/home/`, and rebuild quick booking (Fleet_Filter chips or a labelled select with no emoji, date fields using after-hydration minimums, submitting to `/vehicles` with `category` and pickup/return params), a "why choose us" highlights strip and testimonials as token-styled sections, so the homepage is hero → quick booking → Fleet_Section → highlights → testimonials → Luxury_CTA; update or delete legacy homepage tests that assert old copy, old classes or mock `getVehiclesWithImages`
  - _Requirements: 1.8, 2.5, 4.4, 14.9, 14.10, 21.1, 22.6, 23.3_
- [x] 12.8 Remove the legacy styling layer once no consumer remains: delete the `luxury-*` colour/utility classes from `app/globals.css` and `tailwind.config.ts`, any remaining inverted `dark:` pairs, unused legacy components and their tests, and make `/contact` read the `?vehicle=` parameter to prefill the enquiry
  - _Requirements: 1.8, 4.4, 9.4, 21.1, 21.8_

- [x] 13. Checkpoint — all pages redesigned and preserved
  - Verify every route carries the new identity in both themes and that existing booking, payment and admin flows still work end to end
  - _Requirements: 21.1, 21.8_

- [x] 14. Verification sweeps
- [x]* 14.1 Playwright sweep over every route in Requirement 21.1 in both themes: fail on any hydration console warning
  - _Requirements: 23.1, 23.8, 10.9, 8.6_
- [x]* 14.2 Playwright axe-core sweep in both themes failing on serious/critical violations; assert one `h1`, landmarks, visible focus and labelled fields per route
  - _Requirements: 2.5, 26.4, 26.5, 26.6, 26.7_
- [x]* 14.3 Playwright responsive + layout sweep: no horizontal scroll at 360/390/768/1024/1280/1440, card column counts, 44px touch targets, Luxury_CTA height caps
  - _Requirements: 20.2, 25.1, 25.2, 25.3_
- [-]* 14.4 Lighthouse mobile slow-4G run on homepage/fleet/details for LCP ≤2.5s, CLS ≤0.1, TBT ≤300ms, and homepage first-load JS ≤250KB
  - _Requirements: 24.4, 24.5, 24.6_
- [x]* 14.5 Smoke tests: no hardcoded colours or hardcoded vehicle records or emoji icons in components, `suppressHydrationWarning` only on `<html>`, no browser-API/random use during render, and no new carousel/runtime dependency
  - _Requirements: 1.8, 14.9, 14.10, 23.3, 23.4, 23.5, 23.6, 24.2, 24.7, 10.10_
- [x] 14.6 Run the full build, lint, type-check and the existing test suites; fix regressions introduced by the redesign
  - _Requirements: 21.8, 23.7_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "3.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "3.2", "3.3", "3.4", "3.5", "3.6", "4.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.7", "3.8", "3.9", "3.10", "3.11", "3.12", "3.13", "3.14", "3.15", "3.16", "3.17", "3.18", "3.19", "4.2"] },
    { "id": 3, "tasks": ["4.3", "4.4"] },
    { "id": 4, "tasks": ["4.5", "4.6", "5.1", "5.3", "5.4"] },
    { "id": 5, "tasks": ["5.2", "5.5", "6.1"] },
    { "id": 6, "tasks": ["6.2", "6.3", "6.4", "6.5"] },
    { "id": 7, "tasks": ["7"] },
    { "id": 8, "tasks": ["8.1", "9.1"] },
    { "id": 9, "tasks": ["8.2", "8.3", "8.4", "9.2", "10.1"] },
    { "id": 10, "tasks": ["9.3", "9.4", "9.5", "9.6", "10.2", "10.3", "10.4", "10.5"] },
    { "id": 11, "tasks": ["11", "12.1", "12.5"] },
    { "id": 12, "tasks": ["12.2", "12.3", "12.4", "12.6", "12.7"] },
    { "id": 13, "tasks": ["12.8"] },
    { "id": 14, "tasks": ["13"] },
    { "id": 15, "tasks": ["14.1", "14.2", "14.3", "14.4", "14.5", "14.6"] }
  ]
}
```

## Notes

- Property tests use `fast-check` at ≥100 runs each and map one-to-one to the 13 design correctness properties (tasks 3.7–3.19).
- DB-harness tests run on the embedded-Postgres config (`vitest.db.config.ts`) against a copy that mirrors existing data; migration `020` is additive and must preserve every pre-existing vehicle, image and booking.
- Phase 1 engines are reused unchanged except the additive `allowedServiceModes`/self-drive guard (task 3.6) and the `self_drive_enabled` setting.
- No new runtime dependency may be added beyond those already installed; Swiper, framer-motion, `motion`, lucide-react, `@phosphor-icons/react`, next-themes, yet-another-react-lightbox and Radix Dialog/DropdownMenu already cover every interaction.
- Phosphor icons (navbar, About, Services; accepted deviation, Requirement 6.11): Client Components import from `@phosphor-icons/react`; Server Components must import from `@phosphor-icons/react/dist/ssr`, because the default entry point uses React context and fails in a Server Component. Modules without `"use client"` that reference Phosphor (e.g. `lib/nav/config.ts`) must only be consumed by Client Components.
