# Design Document

## Overview

Phase 1 hardens the Hilton-Rides foundation: access control, booking engine, availability, pricing and payments. It builds on the existing Next.js 15 (App Router, React 19, Server Actions) and Supabase (PostgreSQL, Auth, RLS, Realtime) stack. The work is additive migrations (`004`+) plus refactors of existing server modules; no table is dropped and no confirmed booking price changes.

### Key decisions

1. **Permissions as data, enforcement in two layers.** Roles map to permissions in the database. A server-side `authorize(permission)` guard protects every privileged server action, and RLS protects the data directly so a leaked session or direct PostgREST call cannot bypass it. Hard-coded `role === "admin"` checks are replaced.
2. **A single `SECURITY DEFINER` staff-check function** (`auth_has_permission(text)`) is used inside RLS policies to avoid the recursive `profiles`-selects-`profiles` pattern present today.
3. **Timed rental windows with a buffer, enforced by a GiST exclusion constraint** on `tstzrange(occupied_start, occupied_end)`. This replaces the whole-date constraint and makes double booking impossible at the database level, including for same-day hourly bookings.
4. **Holds are just Pending/Awaiting_Payment bookings with an `hold_expires_at`.** Because they are rows subject to the exclusion constraint, a pending booking genuinely reserves the vehicle. A cron job and an availability-time filter both honour expiry.
5. **Confirmation is server-only.** The client-callable `confirmBooking` is removed. Confirmation happens inside `confirm_booking_tx` RPC, invoked only by the webhook processor and the verified payment callback, both using the service-role client.
6. **Pricing is pure and server-only.** A deterministic `computeQuote(input, rules, settings)` function produces the quote; the booking transaction stores it as an immutable snapshot and ignores all client-supplied amounts.
7. **Idempotent payments.** Every payment attempt is a `payments` row with a unique reference; every webhook event is recorded by a unique key, and the charge-success path re-verifies with the provider before mutating.

### Technology choices

- Date/interval math: `date-fns` + `date-fns-tz` (new) for Africa/Lagos conversions. Postgres `tstzrange` for storage/constraints.
- PDF invoices: `@react-pdf/renderer` (new) rendered in a server route.
- Scheduled jobs: Supabase `pg_cron` where available, with a secured `/api/cron/*` route (invoked by Vercel Cron) as the portable fallback.
- Property testing: `fast-check` (already a dev dependency), minimum 100 runs per property.

## Architecture

```mermaid
flowchart TD
  subgraph Client
    UI[Booking wizard / Fleet / Admin UI]
  end
  subgraph Server[Next.js server]
    SA[Server Actions]
    GUARD[authorize permission guard]
    PRICE[Pricing Engine pure]
    AVAIL[Availability Engine]
    BOOK[Booking Engine]
    PAY[Payment Service]
    WH[Webhook routes]
    CRON[Cron routes: holds, reconcile]
    INV[Invoice Service]
  end
  subgraph DB[Supabase Postgres]
    RLS[(RLS + SECURITY DEFINER auth_has_permission)]
    RPC[(RPCs: create_booking_tx, confirm_booking_tx)]
    EXC[(GiST exclusion constraint)]
  end
  PROV[Paystack / Flutterwave]

  UI --> SA --> GUARD --> BOOK
  BOOK --> PRICE
  BOOK --> AVAIL
  BOOK --> RPC --> EXC
  SA --> PAY --> PROV
  PROV -- webhook --> WH --> RPC
  PAY -- verify --> PROV
  CRON --> RPC
  BOOK --> INV
  GUARD --> RLS
```

### Request flow: booking then payment

```mermaid
sequenceDiagram
  participant C as Customer
  participant S as Server Action
  participant P as Pricing Engine
  participant DB as Postgres RPC
  participant PP as Paystack
  participant WH as Webhook route

  C->>S: createBooking(vehicle, window, extras, code)
  S->>P: computeQuote(...)
  P-->>S: Quote
  S->>DB: create_booking_tx(quote snapshot)  [exclusion + hold]
  DB-->>S: booking (Pending, hold_expires_at)
  C->>S: initializePayment(bookingId, provider)
  S->>DB: set Awaiting_Payment, extend hold
  S->>PP: initialize(amount from snapshot)
  PP-->>C: checkout redirect
  PP-->>WH: charge.success (signed)
  WH->>PP: verify(reference)
  WH->>DB: confirm_booking_tx (idempotent)
  DB-->>WH: Confirmed + loyalty + invoice
```

## Components and Interfaces

### Access control (`lib/auth/`)

```ts
type Permission = `${string}.${string}`; // e.g. "bookings.update"
type RoleName = "customer" | "super_admin" | "admin" | "fleet_manager"
  | "booking_manager" | "finance_manager" | "customer_support"
  | "driver" | "chauffeur" | "corporate_account_manager" | "content_editor";

// pure, unit/property tested
function resolvePermissions(roles: RoleName[], map: Record<RoleName, Permission[]>): Set<Permission>;
function evaluateRoleChange(actor: RoleChangeContext, change: RoleChange): { allowed: boolean; reason?: string };
function filterNav(items: NavItem[], perms: Set<Permission>): NavItem[];

// server-only
async function getEffectivePermissions(userId: string): Promise<Set<Permission>>;
async function authorize(permission: Permission): Promise<{ userId: string }>; // throws AuthzError
function withPermission<T>(permission: Permission, name: string, fn: (userId: string) => Promise<T>): Promise<ActionResult<T>>;
```

`withPermission` replaces `withAdminAuth`; `withAdminAuth` is reimplemented to call `authorize` so existing callers keep working during migration. `evaluateRoleChange` enforces 1.9–1.11 purely (last-super-admin and super-admin-granting rules operate on the actor's roles, the target's current roles and the full assignment counts passed in).

### Vehicle catalog (`lib/actions/vehicles.ts`, `app/fleet/[slug]/`)

```ts
function slugify(brand: string, model: string): string;              // pure
function uniquifySlug(base: string, existing: Set<string>): string;  // pure, appends -2, -3, ...
async function resolveVehicleBySlug(slug: string): Promise<VehicleRouteResult>; // found | redirect(oldSlug) | notFound | gone
```

New routes: `app/fleet/[slug]/page.tsx` (canonical), `app/vehicles/[id]/page.tsx` returns `permanentRedirect` (308) to the slug. A `vehicle_slugs` table keeps historical slugs for redirects.

### Booking engine (`lib/actions/bookings.ts`, `lib/booking/`)

```ts
function validateBookingRequest(req: BookingRequest, vehicle: VehicleCompat, settings: Settings, now: Date): ValidationResult; // pure, 6.3–6.10
function computeDuration(window: RentalWindow, graceMinutes: number): { hours: number; billableDays: number }; // pure, 6.11
const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]>; // 10.2
function canTransition(from: BookingStatus, to: BookingStatus, actor: TransitionActor): boolean; // pure, 10.2–10.4
function generateReference(now: Date, rng: () => number): string;  // pure, HR-YYMMDD-XXXXXX, safe alphabet
```

Mutations go through Postgres RPCs: `create_booking_tx` (insert booking + extras + snapshot + discount reservation, subject to the exclusion constraint, all-or-nothing), `confirm_booking_tx`, `transition_booking_tx`. The browser-callable `confirmBooking` export is deleted; callers in `payments.ts` and webhooks switch to `confirm_booking_tx` via the service-role client.

### Availability engine (`lib/services/availability.service.ts`)

```ts
function occupiedWindow(w: RentalWindow, bufferMin: number): Interval;         // pure
function overlaps(a: Interval, b: Interval): boolean;                          // pure, half-open
function filterAvailable(vehicles: V[], windows: BusyWindow[], req: SearchReq, now: Date): V[]; // pure reference-model
function toCalendarIntervals(busy: BusyWindow[]): PublicInterval[];            // pure, strips identity
```

The existing whole-date functions are replaced by timestamp-aware ones; `getBlockedDates` becomes `getBusyIntervals`. Expired holds are excluded by a `hold_expires_at > now()` predicate so availability is correct even before the cron runs.

### Pricing engine (`lib/pricing/`)

```ts
function computeQuote(input: QuoteInput, rules: PricingRule[], settings: Settings): Quote; // pure, deterministic, server-only wrapper
function selectBaseRate(rules: PricingRule[], ctx: RateContext): RateSelection;            // specificity + priority
function applyPeriodAdjustments(units: BillableUnit[], rules: PricingRule[]): LineItem[];
function applyDiscountCode(subtotal: Money, code: DiscountCode, ctx): DiscountResult;      // 14.3–14.4
function round2(m: number): number;                                                       // half-up
```

`Money` is integer kobo internally to avoid float drift; display converts to naira. The booking transaction receives the serialized `Quote` and persists it verbatim as the snapshot.

### Payment service (`lib/services/payment.service.ts`, `lib/actions/payments.ts`, `app/api/webhooks/*`, `app/api/cron/*`)

Existing provider classes are kept. Changes: a `payments` table replaces storing the reference in `guest_info`; `initializePayment` reads the amount from the snapshot; webhook routes use `createServiceRoleClient()` and record events in `webhook_events` with a unique key before processing; a shared `processSuccessfulCharge(ref)` re-verifies with the provider and calls `confirm_booking_tx` idempotently; `/api/cron/reconcile-payments` and `/api/cron/expire-holds` are added, protected by a `CRON_SECRET` header.

### Service-role client (`lib/supabase/service.ts`, new)

```ts
import "server-only";
export function createServiceRoleClient(): SupabaseClient<Database>;
```

The `server-only` import makes the build fail if it is ever pulled into a client bundle (3.7).

## Data models

New/changed tables (migrations `004`–`010`):

- `permissions(key PK, resource, action, description)`
- `roles(name PK, description, is_system)`
- `role_permissions(role_name FK, permission_key FK, PK(role,permission))`
- `user_roles(user_id FK profiles, role_name FK, assigned_by, assigned_at, PK(user_id,role_name))`
- `vehicle_categories(id, name, slug UNIQUE, description, display_order)`
- `vehicle_slugs(slug PK, vehicle_id FK, is_current)` — historical + current slugs
- `vehicles` additions: `category_id FK NOT NULL`, `status` enum, `luggage_capacity`, `fuel_type`, `air_conditioning`, `features jsonb`, `chauffeur_available`, `self_drive_available`, `buffer_minutes` (nullable), `current_slug`.
- `bookings` additions: `service_type`, `pickup_at timestamptz`, `return_at timestamptz`, `occupied_start`/`occupied_end` (generated from pickup/return and buffer), `pickup_location`, `dropoff_location`, `flight_number`, `flight_arrival_at`, `payment_plan`, `outstanding_amount`, `hold_expires_at`, `cancellation_reason`, `guest_access_token_hash`, `discount_code_id`; `status` enum widened to the ten statuses. New exclusion constraint on `(vehicle_id WITH =, tstzrange(occupied_start, occupied_end) WITH &&) WHERE status IN (blocking set)`.
- `booking_price_snapshots(booking_id PK FK, quote jsonb, rule_refs jsonb, created_at)` — immutable (no UPDATE/DELETE policy; trigger blocks updates).
- `booking_status_history(id, booking_id FK, from_status, to_status, actor_id, reason, created_at)`
- `pricing_rules(id, scope, vehicle_id, category_id, service_type, unit, amount_kobo, date_range, day_of_week, segment, priority, version, is_active, superseded_by)`
- `discount_codes(id, code CITEXT UNIQUE, type, value, valid_from, valid_to, min_subtotal_kobo, max_discount_kobo, total_limit, per_customer_limit, applies_to jsonb, used_count)`
- `discount_code_reservations(id, code_id FK, booking_id FK, customer_id, released bool)`
- `payments(id, booking_id FK, provider, reference UNIQUE, amount_kobo, currency, purpose, status, provider_payload jsonb, created_at, updated_at)`
- `refunds(id, booking_id FK, payment_id FK, amount_kobo, reason, status, provider_refund_ref, requested_by, approved_by, created_at)`
- `invoices(id, booking_id FK, number UNIQUE, kind, references_invoice_id, data jsonb, created_at)`
- `webhook_events(id, provider, event_key UNIQUE, event_type, reference, processed bool, payload jsonb, created_at)` — replaces loose `webhooks` usage
- `system_settings(key PK, value jsonb, updated_by, updated_at)`
- `audit_logs` additions: `actor_roles jsonb`, nullable `admin_id` renamed path to `actor_id`; action_type check widened to include `assign`, `revoke`, `refund`.

Enums: `booking_status`, `service_type`, `vehicle_status`, `payment_status`, `payment_purpose`, `refund_status`.

### Status transition map (10.2)

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Awaiting_Payment
  Pending --> Cancelled
  Awaiting_Payment --> Confirmed
  Awaiting_Payment --> Pending
  Awaiting_Payment --> Cancelled
  Confirmed --> Assigned
  Confirmed --> Active
  Confirmed --> Cancelled
  Confirmed --> No_Show
  Assigned --> Active
  Assigned --> In_Progress
  Assigned --> Cancelled
  Assigned --> No_Show
  Active --> In_Progress
  Active --> Completed
  In_Progress --> Completed
  Cancelled --> Refunded
  Cancelled --> Confirmed
  Completed --> Refunded
```

## Error handling

- Authorization failures throw `AuthzError`/`AuthnError`, caught by `withPermission` and returned as `ActionResult{success:false}` with a generic message; the attempt is written to the error log (not audit).
- The exclusion-constraint violation (`SQLSTATE 23P01`) is caught in `create_booking_tx`'s caller and mapped to a "vehicle no longer available" result with alternative vehicles from the same category (8.3).
- Amount/currency mismatch during verification marks the payment `Amount_Mismatch`, leaves the booking unconfirmed and flags for finance (16.5); the webhook still returns 200 to stop retries, since re-verification will not change the outcome.
- Webhook processing failures after signature verification return HTTP 500 so the provider retries (17.8); signature failures return 401 (17.2); duplicate event keys return 200 with no further mutation (17.5).
- Guest access failures return a uniform "booking not found" message and are rate limited per IP (21.5, 21.6).
- Pricing with no matching rule returns a "pricing unavailable" result rather than a zero price (12.17).

## Testing strategy

- **Property-based tests** (`fast-check`, ≥100 runs) for the pure cores listed below.
- **Integration tests** against a local Supabase instance for RLS policies (2.7, 3.2–3.4), the exclusion constraint and concurrent creation (8.1, 8.2), the booking/confirm RPCs and transactionality (8.4, 8.5), migrations preserving existing data (1.7, 5.4, 6.12, 10.6, 11.4), and idempotent webhook + callback races (17.7).
- **Example/edge tests** for routing (slug 308/404/410), unauthenticated rejection, and disabled-provider handling.
- **Static/smoke checks**: a test asserting no `role === "admin"` / `role !== "admin"` remains in `lib/actions` (2.8), RLS-enabled catalog query (3.1), and the `server-only` guard on the service-role module (3.7).
- Playwright E2E for the full book→pay→confirm→invoice flow is deferred to the integration task but stubbed here.

Non-property areas (routing, PDF rendering, admin UI, migrations, Realtime, RLS) are covered by the integration/example/smoke tests above because their correctness depends on the framework, the database or external providers rather than on a pure function over generated inputs.

## Correctness Properties

### Property 1: Effective permissions equal the union of role permissions

For any set of roles `R` drawn from the role catalogue, `resolvePermissions(R, map)` equals the mathematical union of `map[r]` for each `r` in `R`; and for any `R ⊆ R'`, `resolvePermissions(R) ⊆ resolvePermissions(R')` (adding a role never removes a permission).

**Validates: Requirements 1.3**

### Property 2: Super administrator holds every permission

For any role set `R` that contains `super_admin`, `resolvePermissions(R, map)` equals the full permission catalogue.

**Validates: Requirements 1.5**

### Property 3: Role-change guard preserves the super-admin invariant and grant rules

For any actor, any current assignment state with at least one super administrator, and any role change accepted by `evaluateRoleChange`, the resulting assignment state still has at least one super administrator; and any change that grants `super_admin` is accepted only when the actor is a super administrator; and any change performed by an actor lacking `roles.manage` is rejected.

**Validates: Requirements 1.9, 1.10, 1.11**

### Property 4: Admin navigation visibility matches permissions

For any permission set `P` and nav item list, an item appears in `filterNav(items, P)` if and only if the item's required permission is in `P`.

**Validates: Requirements 2.5**

### Property 5: Audit entry lists exactly the changed fields

For any pair of before/after records, `buildAuditEntry(before, after)` contains an entry for a field if and only if that field's value differs, and each entry carries the correct previous and new values.

**Validates: Requirements 4.1**

### Property 6: Slug generation is valid, unique and idempotent

For any brand and model strings and any set of existing slugs, `uniquifySlug(slugify(brand, model), existing)` matches `^[a-z0-9]+(-[a-z0-9]+)*$`, is not a member of `existing`, and `slugify(slugify(x)) == slugify(x)`.

**Validates: Requirements 5.8**

### Property 7: Booking request validation matches the rule set

For any generated booking request, vehicle compatibility and settings at a fixed clock, `validateBookingRequest` returns valid if and only if all of these hold: pickup and drop-off locations present; airport-pickup requests carry flight number and arrival; hourly requests are a whole number of hours at least the minimum; self-drive requests target a self-drive vehicle; chauffeur-service requests target a chauffeur-available vehicle; pickup is at least the minimum lead time ahead of now; return is strictly after pickup; and duration does not exceed the maximum.

**Validates: Requirements 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10**

### Property 8: Duration and billable days are well-formed and monotonic

For any valid rental window and grace value, `computeDuration` yields `hours > 0` and `billableDays >= 1`, equals `max(1, ceil((hours*60 - grace) / 1440))`, and `billableDays` is non-decreasing as the return timestamp increases with pickup fixed.

**Validates: Requirements 6.11**

### Property 9: Interval overlap is symmetric, half-open and reference-correct

For any two intervals, `overlaps(a, b) == overlaps(b, a)`, equals the brute-force point-set reference result for half-open intervals, and adjacent intervals (one ending exactly when the other starts) do not overlap.

**Validates: Requirements 7.3**

### Property 10: Availability filter equals the brute-force reference model

For any set of vehicles, busy windows (bookings and blocked periods) with per-vehicle or default buffers, search criteria and clock, `filterAvailable` returns exactly the vehicles that a brute-force reference implementation returns: not Inactive, not Maintenance, matching every supplied criterion, and whose buffered occupied window overlaps no non-expired busy window of that vehicle.

**Validates: Requirements 7.1, 7.2, 7.4, 7.5**

### Property 11: Public calendar intervals expose no identifying data

For any set of busy windows, every object returned by `toCalendarIntervals` has only start, end and kind keys and contains no customer ID, booking ID or reference.

**Validates: Requirements 7.7**

### Property 12: Hold expiry selection is time-correct

For any set of bookings and any evaluation time, the set selected for expiry is exactly the Pending or Awaiting_Payment bookings whose `hold_expires_at` is at or before that time, and the availability filter treats those same bookings as free.

**Validates: Requirements 9.3, 9.5**

### Property 13: Status transitions obey the permitted map

For any from-status, to-status and actor, `canTransition` returns true if and only if the pair is in `ALLOWED_TRANSITIONS`, and the Cancelled→Confirmed transition returns true only for a system actor (webhook or payment service).

**Validates: Requirements 10.2, 10.3, 10.4**

### Property 14: Booking references are well-formed and collision-retried

For any clock and random stream, `generateReference` produces a string matching `^HR-\d{6}-[A-HJ-NP-Z2-9]{6}$` using only the safe alphabet; and given a reservation predicate that reports collisions, the engine returns a reference absent from the existing set within five attempts or signals failure.

**Validates: Requirements 11.1, 11.3**

### Property 15: Quotes are consistent, non-negative and deterministic

For any quote input and active pricing rules, `computeQuote` produces a quote whose total equals base plus line items minus discount plus tax; no line item is negative; the discount never exceeds the pre-discount subtotal; the total is never negative; every monetary value is rounded to two decimals half-up; and identical inputs with identical rules yield identical quotes.

**Validates: Requirements 12.12, 12.13, 12.14, 12.15**

### Property 16: Duration-tier pricing picks the cheapest applicable tier

For any rental window and rule set, when a weekly rate exists and the window is at least 7 days the charged base is the lower of the weekly and daily calculations, and when a monthly rate exists and the window is at least 30 days the charged base is the lowest of the monthly, weekly and daily calculations.

**Validates: Requirements 12.5, 12.6**

### Property 17: Base-rate selection honours specificity then priority

For any rule set and rate context, `selectBaseRate` chooses a vehicle-scoped rule over a category-scoped rule over a global rule, and among equally specific active rules chooses the one with the highest priority.

**Validates: Requirements 12.3**

### Property 18: Discount-code application respects all limits

For any subtotal and discount code, `applyDiscountCode` reduces the pre-tax subtotal by the code's value capped by its maximum discount and by the subtotal when the code is valid, and rejects the code with the specific failing reason when it is expired, not yet valid, exhausted, below minimum subtotal, inapplicable, or over the per-customer limit.

**Validates: Requirements 14.3, 14.4**

### Property 19: Transaction reference uniqueness and amount integrity on initialisation

For any booking snapshot and payment plan, the amount passed to the provider equals the server-derived amount due in integer kobo (ignoring any client-supplied amount), and generated transaction references are unique across a generated batch.

**Validates: Requirements 15.2, 15.3, 15.6**
