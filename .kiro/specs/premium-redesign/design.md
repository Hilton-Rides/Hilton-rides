# Design Document

## Overview

This phase reskins Hilton-Rides into a premium automotive brand and fixes two root-cause defects (broken vehicle images, hydration mismatches) without disturbing the Phase 1 engines. The work is organised into five layers:

1. **Design System** — a single token layer (`app/globals.css` + `tailwind.config.ts`) that defines every colour, type step, radius, shadow and motion value with a light and a dark value, consumed by restyled shared UI components.
2. **Theme System** — `next-themes` reconfigured to follow the OS until the visitor chooses, resolving before first paint, applied only on `<html>`.
3. **Rendering move** — the homepage, fleet listing and vehicle details page become Server Components that fetch data on the server and pass serialisable props to small Client Components ("islands"): the hero carousel, fleet controls, gallery and booking form.
4. **Image pipeline** — a pure `Image_Resolver` that turns stored references into validated URLs, an additive migration that repairs the broken `vehicle_images` rows, and a Wikimedia-sourced sample catalogue.
5. **Listing core** — pure, tested modules for availability classification, filter mapping, sort comparators, listing-query parse/serialise and locale-fixed formatting, reused by both server pages and the islands.

### Key decisions

- **Reuse Phase 1, do not rebuild.** The Availability_Engine (`lib/availability/core.ts`), Pricing_Engine (`lib/pricing/`), Booking_Engine (`lib/booking/`) and system settings (`lib/settings/`) are consumed as-is. New pure modules live beside them under `lib/fleet/`, `lib/theme/` and `lib/images/`.
- **Tokens over ad-hoc classes.** Today many sections use inverted pairs like `bg-luxury-black dark:bg-luxury-cream`. The redesign replaces these with semantic tokens (`bg-surface`, `text-primary`) that already carry the correct per-theme value, so a component never needs a `dark:` inversion except for intentionally fixed-dark sections.
- **Server-first pages.** `app/page.tsx` becomes a Server Component; the current `"use client"` + `useEffect` data fetch is the direct cause of the server-rendered spinner and the hero fallback to hardcoded cars. This also removes a class of hydration mismatches.
- **Fix images at the data layer.** The seed points at files that do not exist. An additive migration (`020`) rewrites those rows to Wikimedia URLs for the three legacy vehicles and inserts the sample catalogue; the resolver guarantees the UI never renders an invalid URL.
- **No new dependencies beyond those already installed.** Swiper, framer-motion, `motion`, lucide-react, `@phosphor-icons/react`, next-themes, yet-another-react-lightbox and Radix Dialog/DropdownMenu are already installed and cover every interaction.
  - **Icon libraries (accepted deviation, Requirement 6.11).** The navbar, About and Services use Phosphor. All other UI, including the Vehicle_Card, keeps lucide-react.
  - Client Components import Phosphor from `@phosphor-icons/react`. Server Components must import from `@phosphor-icons/react/dist/ssr`, because the default entry point uses React context and fails in a Server Component.
  - Modules without `"use client"` that reference Phosphor (e.g. `lib/nav/config.ts`) must only be consumed by Client Components.

### Requirements not suited to property tests

UI rendering, layout, metadata, structured data, CSS motion, DB migrations/RLS and performance budgets are verified by example tests, component tests, Playwright route sweeps (including axe-core and console-error capture), DB-harness integration tests and Lighthouse CI — not property tests. Property tests are reserved for the pure listing/image/formatting core where inputs vary over a large domain (see Correctness Properties).

## Architecture

```mermaid
flowchart TD
  subgraph Server[Server Components]
    Home[app/page.tsx]
    Fleet[app/(customer)/vehicles/page.tsx]
    Details[/fleet/[slug]/page.tsx]
    About[/about]
    Services[/services]
  end
  subgraph Data[Server data loaders]
    VL[getFleetListing]
    AV[getBatchAvailability]
    VD[getVehicleDetail]
  end
  subgraph Core[Pure core lib/]
    IMG[images/resolver]
    FLT[fleet/filter,sort,query]
    STAT[fleet/availability-status]
    FMT[format/locale]
    GAL[images/gallery-set]
  end
  subgraph Islands[Client islands]
    Hero[HeroCarousel]
    Controls[FleetControls]
    Gallery[VehicleGallery]
    Form[BookingForm]
    Fav[FavouriteToggle]
    Nav[Navbar/ThemeToggle]
  end
  subgraph DB[(Supabase)]
    V[vehicles]
    VI[vehicle_images]
    F[vehicle_favourites]
    B[bookings/maintenance]
    S[system_settings]
  end
  Home --> VL --> V
  Fleet --> VL
  Fleet --> AV --> B
  Details --> VD --> V
  VL --> FLT
  VL --> STAT
  AV --> STAT
  VD --> GAL --> IMG
  VL --> IMG
  Home --> Hero
  Fleet --> Controls
  Details --> Gallery
  Details --> Form
  Fleet --> Fav
  FLT --> FMT
  Controls -. URL query .-> Fleet
  Nav --> S
```

### Server/client boundaries (Req 24)

- Server Components fetch data and render static markup; they import pure core directly.
- Islands receive serialisable props (plain objects, ISO strings, numbers). Dates cross the boundary as ISO strings and are parsed inside the island.
- `"use client"` is limited to: `Navbar`, `ThemeToggle`, `ThemeProvider`, `HeroCarousel`, `FleetControls`, `VehicleGallery`, booking form, `FavouriteToggle`, toasts, charts and maps. Admin pages stay client where they already are; they are restyled, not re-architected.
- Lazy-loaded via `next/dynamic`: the full-screen lightbox, chart components and Google Maps.

## Components and Interfaces

### Design System tokens (`app/globals.css`, `tailwind.config.ts`)

Semantic tokens, each with a light and dark value, mapped to the Brand_Palette:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--surface` | Ivory `#F7F4EC` | Charcoal `#121212` | page background |
| `--surface-raised` | `#FFFFFF` | `#1C1C1E` | cards, panels, dropdowns |
| `--surface-inverse` | Deep Black `#0A0A0A` | Deep Black `#0A0A0A` | fixed-dark sections |
| `--text-primary` | `#1A1A1A` | `#F2EFE6` | body/headings |
| `--text-muted` | `#55525A` | `#B8B4AA` | secondary text |
| `--accent-gold` | `#B8912E` (light) / `#D4AF37` (dark) | | CTAs, badges |
| `--accent-blue` | `#1F6FB2` (light) / `#5BB7F0` (dark) | | links, focus |
| `--brown` | `#5A3E2B` | `#3A281C` | warm surfaces |
| `--border` | `rgba(26,26,26,.12)` | `rgba(242,239,230,.14)` | borders |
| `--ring` | `--accent-blue` | `--accent-blue` | focus ring |

Light-mode gold/blue values are darkened to meet 4.5:1 on Ivory; dark-mode values brightened for Charcoal. Motion tokens: `--dur-fast 160ms`, `--dur 240ms`, `--dur-slow 420ms`, `--ease cubic-bezier(.22,.61,.36,1)`. A global `@media (prefers-reduced-motion: reduce)` rule sets all durations to `0ms` and disables reveal/parallax.

Typography: `next/font` loads a display face (`Playfair Display`) as `--font-display` and a sans (`Inter`) as `--font-sans`, both `display: swap`, Latin subset. Type scale via `clamp()` steps `--text-xs`…`--text-5xl`; body ≥16px, line-height 1.6.

Fixed-dark sections (hero overlay, Luxury_CTA, footer, admin sidebar) use `--surface-inverse` with `--text-on-inverse` tokens so contrast is computed against the fixed background, satisfying Req 4.4/4.5.

### Theme System (`components/providers/theme-provider.tsx`, `lib/theme/`)

- `ThemeProvider`: `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `storageKey="hilton-rides-theme"`, `disableTransitionOnChange` removed (we transition via tokens, gated by reduced-motion).
- `next-themes` injects its pre-paint script and sets the class on `<html>`; `suppressHydrationWarning` stays only on `<html>` (Req 23.6, 3.3).
- `ThemeToggle` becomes a 3-option control (Light/Dark/System) using a `DropdownMenu`; renders a stable neutral icon until mounted to avoid mismatch, then shows sun/moon/monitor with an accessible name reflecting the current `theme`.

```ts
// lib/theme/scroll-state.ts (pure, Req 5.3-5.5)
export function navbarIsOpaque(scrollY: number, pageHasHero: boolean): boolean {
  return !pageHasHero || scrollY > 24;
}
```

### Navbar (`components/shared/navbar.tsx` + `lib/nav/config.ts`)

- Nav config is a typed array (label, href, icon, dropdown items) in `lib/nav/config.ts`; a smoke test asserts every href resolves to an existing route (Req 5.7).
- Desktop dropdowns render through a Radix `DropdownMenu` (already a dependency) so panels portal to the body and are never clipped (Req 6.4), with `--surface-raised` background (Req 6.3). Keyboard behaviour (Req 6.8–6.10) comes from Radix; animation via `data-state` + tokens (Req 6.5–6.6).
- Auth state (Req 8.6): the navbar is rendered by the layout, which is a Server Component; it passes `session` and `isStaff` + `unreadCount` as props to the client `Navbar`. The customer layout becomes `async` and reads the user server-side. This removes the auth-dependent hydration mismatch.
- `Account_Menu` content switches on `isStaff`; badge count in accessible name (Req 8.4).
- `Mobile_Menu`: Radix `Dialog` drawer (focus trap + scroll lock for free), closes on route change via `usePathname` effect.

### Server data loaders (`lib/fleet/server/`)

```ts
export interface FleetQuery {
  category: FleetFilter;      // default "all"
  sort: FleetSort;            // default "recommended"
  q: string;                  // "" when absent
  pickupAt?: string; returnAt?: string; // ISO
}
export interface VehicleListItem {
  id: string; slug: string; brand: string; model: string; year: number;
  categoryName: string; pricePerDay: number | null; isSample: boolean;
  isFeatured: boolean; fuelType: string | null; transmission: string;
  passengers: number; luggageCapacity: number | null; airConditioning: boolean | null;
  chauffeurAvailable: boolean; description: string | null;
  mainImage: ResolvedImage | null; availability: AvailabilityStatus;
}
// getFleetListing(query): builds ONE Supabase query from FleetQuery via
//   fleet/query.ts (filter→SQL, sort→order, q→escaped ilike, join categories),
//   then batches availability via getBatchAvailability (Req 15.8, 17.10).
```

`getBatchAvailability(vehicleIds, window, now)` issues a single query for blocking bookings + maintenance across all vehicle ids (extends `availability.service.ts`) and classifies each with `classifyAvailability` (below).

### Pure listing core (`lib/fleet/`)

```ts
// availability-status.ts (Req 15.3-15.7)
export type AvailabilityStatus = "available" | "booked" | "in_maintenance" | "unavailable";
export function classifyAvailability(
  v: { status: VehicleStatus },
  busy: BusyWindow[], window: Interval, now: Date,
): AvailabilityStatus;   // precedence: maintenance > booked > unavailable > available

// filter.ts (Req 16.2)
export type FleetFilter =
  | "all" | "luxury-sedans" | "executive-sedans" | "suvs"
  | "luxury-suvs" | "buses-vans" | "electric" | "chauffeur";
export function matchesFleetFilter(v: VehicleListItem, f: FleetFilter): boolean;
export function legacyTypeToFilter(type: string): FleetFilter;

// sort.ts (Req 17.3-17.7)
export type FleetSort =
  | "recommended" | "popular" | "price-asc" | "price-desc" | "newest";
export function compareForSort(sort: FleetSort): (a, b) => number; // deterministic, id tiebreak

// query.ts (Req 16.4-16.7, 17.1-17.2, 17.8)
export function parseFleetQuery(sp: Record<string,string|string[]|undefined>): FleetQuery;
export function serializeFleetQuery(q: FleetQuery): URLSearchParams;
export function escapeLikePattern(s: string): string; // escapes % _ \
```

### Image pipeline (`lib/images/`)

```ts
// resolver.ts (Req 11.1-11.3)
const ALLOWED_HOSTS = [supabaseStorageHost(), "upload.wikimedia.org"];
export function resolveImageRef(ref: string | null): ResolvedImage | null;
//  - storage path "vehicles/x.jpg" -> `${SUPABASE_URL}/storage/v1/object/public/vehicle-images/vehicles/x.jpg`
//  - absolute https URL -> kept iff host ∈ ALLOWED_HOSTS
//  - "/images/..." missing-file relative, empty, or disallowed host -> null (+ server warn)
export function storagePathToPublicUrl(path: string): string; // encode segments, preserve path

// gallery-set.ts (Req 12.3, 11.8)
export function buildGallerySet(images: VehicleImageRow[]): GallerySetItem[];
//  - resolve each ref, drop nulls, dedupe by resolved URL, main first then by display_order, cap 5
export function imageAlt(v, view): string; // "2024 Mercedes-Benz S-Class — front exterior"
```

`next.config.ts` `images.remotePatterns` is set to exactly `**.supabase.co` and `upload.wikimedia.org` (Req 11.4); Unsplash is removed because all real references move to Supabase/Wikimedia.

### Formatting (`lib/format/locale.ts`)

```ts
export const LOCALE = "en-NG"; export const TZ = "Africa/Lagos";
export function formatNaira(kobo_or_naira: number): string;   // Intl with LOCALE
export function formatDate(iso: string): string;              // Intl with LOCALE+TZ
```
All rendered numbers/dates route through these, replacing bare `toLocaleString()` (Req 23.2).

### Islands

- `HeroCarousel` (Swiper): receives `slides: HeroSlide[]` from the server (already selected/ordered), renders slide 0 active in SSR and client (Req 10.9). Autoplay 6s, pause on hover/focus, stop on interaction, reduced-motion disables autoplay + animation. If `slides.length === 0`, server renders the static brand hero instead (the island is not mounted).
- `FleetControls`: filter chips, sort select, search input, favourite toggles. Reads/writes URL query via `router.replace` with `serializeFleetQuery`; the page re-renders on the server from the new query. Debounced search (existing `use-debounce`).
- `VehicleGallery`: main viewer + thumbnails from `GallerySetItem[]`; lightbox lazy-loaded; attribution footer when present (Req 12.5).
- `FavouriteToggle`: optimistic; calls `toggleFavourite` server action; rolls back + toast on error (Req 18.7); unauthenticated → `router.push('/login?redirectTo=…')`.
- `BookingForm` on details page: Service_Mode choice derived from `allowedServiceModes(vehicle, selfDrivePolicy)`; submit routes into the existing booking flow with prefilled params.

### Sample catalogue (`lib/catalogue/sample-data.ts` + migration `020`)

A typed dataset of Verified_Specification vehicles with per-spec source URLs and up to five Wikimedia images each (view + author + licence + licenceUrl + sourceUrl). The migration is generated from this dataset and is idempotent (keyed on a stable `sample_key`).

## Data Models

Additive migration `020_fleet_redesign.sql` (preserves all existing data, Req 13.8):

```sql
-- Req 13: sample vehicles
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS spec_sources jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS sample_key text UNIQUE;
-- allow NULL price for sample "rate on request": keep CHECK but gate on is_sample
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_price_per_day_check;
ALTER TABLE vehicles ADD CONSTRAINT vehicles_price_chk
  CHECK (is_sample OR price_per_day > 0);

-- Req 12: image view + attribution
ALTER TABLE vehicle_images ADD COLUMN IF NOT EXISTS image_view text;  -- enum-like text
ALTER TABLE vehicle_images ADD COLUMN IF NOT EXISTS attribution jsonb; -- {author,licence,licenceUrl,sourceUrl}
-- at most one primary per vehicle
CREATE UNIQUE INDEX IF NOT EXISTS uniq_primary_image
  ON vehicle_images(vehicle_id) WHERE is_primary;
-- no duplicate source per vehicle
CREATE UNIQUE INDEX IF NOT EXISTS uniq_vehicle_image_url
  ON vehicle_images(vehicle_id, image_url);

-- Req 16.3: Bus category
INSERT INTO vehicle_categories (name, slug, description, display_order)
VALUES ('Bus', 'bus', 'Coaches and large passenger buses', 10)
ON CONFLICT (name) DO NOTHING;

-- Req 11.7: repair broken legacy image rows (map the 3 seeded vehicles to Wikimedia URLs;
-- delete rows that remain unresolved). Done per-vehicle, data-driven from sample-data.

-- Req 18.4/18.5: favourites
CREATE TABLE IF NOT EXISTS vehicle_favourites (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, vehicle_id)
);
ALTER TABLE vehicle_favourites ENABLE ROW LEVEL SECURITY;
CREATE POLICY fav_owner_all ON vehicle_favourites
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Req 19.9: self-drive policy setting
INSERT INTO system_settings (key, value) VALUES ('self_drive_enabled','true')
ON CONFLICT (key) DO NOTHING;
```

`self_drive_enabled` is added to `lib/settings/definitions.ts` as a boolean (default `true`) and consumed by the details page and the Booking_Engine self-drive check (Req 19.11 extends `validateBookingRequest`).

`Image_View` allowed values: `front_exterior`, `rear_exterior`, `side_profile`, `interior_dashboard`, `passenger_cabin`, `other`.

## Error handling

- **Image resolution:** invalid refs are dropped and logged with vehicle/image id (Req 11.3); UI falls back to `Brand_Placeholder` (`public/images/brand-placeholder.svg`, added) without layout change; `next/image` `onError` swaps to the placeholder in the browser (Req 11.6).
- **Empty listing:** empty `State_View` with a clear-filters action (Req 16.10).
- **Favourite failure:** optimistic state rolled back + error toast (Req 18.7).
- **Unknown query params:** `parseFleetQuery` coerces invalid `category`/`sort` to defaults (Req 16.7, 17.2) — total function, never throws.
- **Sample booking attempt:** Booking_Engine returns `VEHICLE_NOT_BOOKABLE` (Req 13.11); details page hides Book Now for samples.
- **Missing OG/background assets:** assets are added under `public/images/`; any remaining reference to an absent asset is removed (Req 21.10).
- **Hero with no valid images:** static brand hero, no fabricated data (Req 9.5).

## Testing strategy

- **Property tests** (`fast-check`, ≥100 runs) for the pure listing/image/formatting core — see Correctness Properties.
- **Unit/example tests** (`vitest`) for token parity + contrast table, theme toggle, navbar/dropdown config and keyboard, gallery/thumbnail behaviour, card field/CTA rendering, metadata/sitemap/structured-data builders, `next.config` remote patterns, settings definition.
- **DB-harness integration** (`vitest.db`, embedded Postgres) for migration `020`: broken-row repair, sample-catalogue invariants (sources present, ≤5 distinct-view images, complete attribution, allowed licence, category assigned, idempotent re-run), pre-existing data untouched, unique primary/duplicate indexes, favourites RLS, sample→live confirmation with audit.
- **Playwright sweep** over every route in Req 21.1 in both themes: fails on any console `Hydration` warning (Req 23.1/23.8), runs axe-core failing on serious/critical (Req 26.7), checks one-`h1`/landmarks/focus (Req 2.5, 26.4–26.5), measures Luxury_CTA height (Req 20.2) and responsive no-horizontal-scroll at the six widths (Req 25.1), and exercises hero/mobile-menu/gallery interactions.
- **Lighthouse CI** mobile slow-4G on homepage/fleet/details for LCP/CLS/TBT budgets and homepage JS ≤250KB (Req 24.5/24.6).
- **Preservation:** existing booking/payment/admin integration + e2e suites must still pass (Req 21.8).

## Correctness Properties

For each property: `fast-check`, ≥100 runs, generators over the stated domain.

### Property 1: Hero slide selection
For any list of vehicles with arbitrary `isFeatured`/image validity/recommended-order keys, `selectHeroSlides` returns a list that (a) contains only featured vehicles with ≥1 valid image, (b) has length ≤ 6, (c) is ordered by the Recommended comparator, and (d) equals the first 6 of the reference `filter-then-sort`.
**Validates: Requirements 9.1**

### Property 2: Storage-path → public URL round trip
For any object path built from arbitrary safe path segments, `storagePathToPublicUrl` produces an HTTPS URL under the `vehicle-images` public prefix whose decoded path equals the original path.
**Validates: Requirements 11.1**

### Property 3: Image host allow-list classification
For any generated URL — including look-alikes `upload.wikimedia.org.evil.com`, `evil.com/upload.wikimedia.org`, and non-HTTPS variants — `resolveImageRef` accepts it iff the scheme is HTTPS and the host is exactly in the allow-list; all others resolve to `null`.
**Validates: Requirements 11.2, 11.3**

### Property 4: Gallery set construction
For any list of image rows (arbitrary refs, primaries, display orders, duplicates), `buildGallerySet` returns at most 5 items, all from valid resolved inputs, with no duplicate URLs, the main image first when a valid primary exists (else the lowest display order), and the remainder in non-decreasing display order.
**Validates: Requirements 12.3**

### Property 5: Availability classification equals reference model
For any vehicle status, set of busy windows and evaluation window, `classifyAvailability` equals a brute-force reference applying the precedence maintenance > booked > unavailable > available, reusing `isBlocking`/`overlaps`.
**Validates: Requirements 15.3, 15.4, 15.5, 15.6, 15.7**

### Property 6: Fleet filter mapping
For any vehicle and any `FleetFilter`, `matchesFleetFilter` equals the reference category/fuel/chauffeur table, and `all` matches every non-inactive vehicle.
**Validates: Requirements 16.2**

### Property 7: Listing query round trip and totality
For any `FleetQuery`, `parseFleetQuery(serializeFleetQuery(q))` equals `q`; and for any arbitrary param record (including invalid `category`/`sort` and short `q`), `parseFleetQuery` returns a valid `FleetQuery` with defaults applied and never throws; legacy `type` maps to the equivalent filter.
**Validates: Requirements 16.4, 16.5, 16.6, 16.7, 17.1, 17.2, 17.8**

### Property 8: Sort comparators are deterministic permutations
For any vehicle list and any `FleetSort`, sorting yields a permutation of the input, ordered per that sort's key spec with Sample_Vehicles placed after rated vehicles for price sorts, and sorting any shuffle of the list produces an identical sequence (id tiebreak).
**Validates: Requirements 17.3, 17.4, 17.5, 17.6, 17.7**

### Property 9: LIKE pattern escaping round trip
For any string, `escapeLikePattern` yields a pattern with every `%`, `_` and `\` escaped such that a reference LIKE-matcher matches only the literal string, and unescaping returns the original.
**Validates: Requirements 17.9**

### Property 10: Locale-fixed formatting is environment-independent
For any number and any ISO date, `formatNaira` and `formatDate` produce identical output regardless of the process default locale and time zone (metamorphic: vary `process.env.TZ`/default locale between runs).
**Validates: Requirements 23.2**

### Property 11: Card CTA and price display decision
For any `(isSample, availabilityStatus)` pair, `cardCta` returns Enquire+"Rate on request" when sample, Check Availability when live and not available, and Book Now+formatted rate when live and available; the function is total over the domain.
**Validates: Requirements 13.10, 13.12, 14.4, 14.5, 14.6, 9.4**

### Property 12: Card specification list omits empty values
For any vehicle, `buildSpecList` outputs exactly the non-empty specifications among passengers, luggage, transmission, fuel, air-conditioning, in the fixed canonical order, and never emits a placeholder for an empty value.
**Validates: Requirements 14.1, 14.2, 14.3**

### Property 13: Booking eligibility and service-mode guard
For any booking request and vehicle/policy, the extended `validateBookingRequest` reports an error iff the vehicle is a Sample_Vehicle, or the request is Self_Drive while the vehicle or `self_drive_enabled` policy forbids it, or a Phase 1 rule already forbids it; and `allowedServiceModes` offers Self_Drive iff both vehicle and policy permit it and Chauffeur_Driven iff the vehicle permits it.
**Validates: Requirements 13.11, 19.7, 19.8, 19.11**

## Mapping of requirements to verification

- Properties 1–13 cover the PROPERTY-classified criteria above.
- All INTEGRATION/EXAMPLE/EDGE_CASE/SMOKE criteria from prework map to the test types named in Testing strategy; each is realised as a task in `tasks.md` with explicit `_Requirements_` traceability.
