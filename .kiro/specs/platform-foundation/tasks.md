# Implementation Plan

## Overview

Phase 1 implementation for Hilton-Rides: access control, booking engine, availability, pricing and payments. Tasks are additive migrations (`004`+) plus refactors of existing server modules, ordered so each wave builds on verified foundations. Subtasks marked `*` are optional property/integration/smoke tests mapped one-to-one to the design's correctness properties.

## Tasks

- [x] 1. Access-control data model and migrations
  - Create migration `004_access_control.sql`: `permissions`, `roles`, `role_permissions`, `user_roles` tables with PKs, FKs and indexes
  - Seed the 11 roles and the permission catalogue, and seed `role_permissions` (super_admin = all; content_editor excludes finance/payments/refunds/invoices)
  - Add `SECURITY DEFINER` functions `auth_has_permission(text)` and `auth_is_staff()` that read `user_roles`/`role_permissions` without recursing on `profiles`
  - Backfill: insert an `Administrator` `user_roles` row for every profile with `role = 'admin'`; insert a `Customer` row for every other profile
  - Add a trigger assigning the `Customer` role on new profile creation
  - _Requirements: 1.1, 1.2, 1.4, 1.5, 1.6, 1.7, 2.6, 3.5_

- [x] 2. Access-control pure core
- [x] 2.1 Implement `resolvePermissions`, `evaluateRoleChange`, `filterNav` and the permission/role types in `lib/auth/`
  - _Requirements: 1.3, 1.5, 1.9, 1.10, 1.11, 2.5_
- [ ]* 2.2 Property test: effective permissions equal union and are monotonic (Property 1)
  - _Requirements: 1.3_
- [ ]* 2.3 Property test: super administrator holds every permission (Property 2)
  - _Requirements: 1.5_
- [ ]* 2.4 Property test: role-change guard preserves super-admin and grant rules (Property 3)
  - _Requirements: 1.9, 1.10, 1.11_
- [ ]* 2.5 Property test: admin nav visibility matches permissions (Property 4)
  - _Requirements: 2.5_

- [x] 3. Server-side authorization enforcement
- [x] 3.1 Implement `getEffectivePermissions`, `authorize` and `withPermission` in `lib/auth/`; reimplement `withAdminAuth` on top of `authorize`
  - _Requirements: 2.1, 2.2, 2.3_
- [x] 3.2 Replace every hard-coded `role === "admin"` / `role !== "admin"` check in `lib/actions/*` and `server-action-wrapper.ts` with a `withPermission` guard
  - _Requirements: 2.1, 2.2, 2.8_
- [x] 3.3 Build role/permission-aware admin layout guard and permission-filtered admin navigation
  - _Requirements: 2.4, 2.5_
- [x] 3.4 Implement role assignment/revocation server actions using `evaluateRoleChange` and the audit logger
  - _Requirements: 1.8, 1.9, 1.10, 1.11_
- [ ]* 3.5 Smoke test asserting no hard-coded admin role comparison remains in `lib/actions`
  - _Requirements: 2.8_
- [ ]* 3.6 Example test: unauthenticated and unauthorized privileged calls are rejected with no data change
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 4. RLS hardening and privilege-escalation prevention
- [x] 4.1 Create migration `005_rls_hardening.sql`: rewrite all policies to use `auth_has_permission`/`auth_is_staff`; restrict the `profiles` update policy so a user cannot change `role`, `loyalty_points` or `loyalty_tier`; block user-session writes to booking price/status/payment columns; enable RLS on every new table
  - _Requirements: 3.1, 3.2, 3.3, 3.4_
- [x]* 4.2 Integration test: user session cannot change own roles, loyalty, or booking price/status (Supabase local)
  - _Requirements: 3.2, 3.3, 3.4_
- [ ]* 4.3 Smoke test: RLS enabled on every sensitive table and `auth_has_permission` is non-recursive
  - _Requirements: 3.1, 3.5_

- [x] 5. Service-role client
- [x] 5.1 Create `lib/supabase/service.ts` with a `server-only` import exporting `createServiceRoleClient`
  - _Requirements: 3.6, 3.7_
- [ ]* 5.2 Smoke test: importing the service-role module in a client bundle fails the build
  - _Requirements: 3.7_

- [x] 6. Audit logging
- [x] 6.1 Implement `buildAuditEntry` pure diff helper and the server-side `Audit_Logger` writing `actor_id`, `actor_roles`, action, resource, field diffs and timestamp
  - _Requirements: 4.1, 4.5_
- [x] 6.2 Create migration `006_audit.sql`: widen `audit_logs` (actor_roles, actor_id, action_type set), block UPDATE/DELETE via policy + trigger, add booking-status and payment-status history triggers
  - _Requirements: 4.2, 4.3_
- [x] 6.3 Build the audit viewer (filter by actor, resource, action, date) gated on `audit.view`
  - _Requirements: 4.4_
- [ ]* 6.4 Property test: audit entry lists exactly the changed fields with correct old/new values (Property 5)
  - _Requirements: 4.1_
- [ ]* 6.5 Integration test: audit records are immutable for every role
  - _Requirements: 4.3_

- [x] 7. Checkpoint — access control, RLS and audit integrated
  - Verify admin pages load for staff only, role management works, RLS blocks escalation, audit trail records privileged actions
  - _Requirements: 1.8, 2.4, 3.2, 4.2_

- [x] 8. Vehicle categories, statuses and attributes
- [x] 8.1 Create migration `007_vehicle_catalog.sql`: `vehicle_categories`, `vehicle_slugs`; add `category_id`, `status`, luggage/fuel/AC/features/chauffeur/self-drive/buffer columns and `current_slug` to `vehicles`; seed the 9 categories; map each existing `type` to a category; backfill `status` from `is_available`
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_
- [x] 8.2 Implement `slugify` and `uniquifySlug` pure helpers; generate and backfill slugs for existing vehicles into `vehicle_slugs`
  - _Requirements: 5.7, 5.8_
- [ ]* 8.3 Property test: slug generation is valid, unique and idempotent (Property 6)
  - _Requirements: 5.8_

- [x] 9. Fleet slug routing
- [x] 9.1 Add `app/fleet/[slug]/page.tsx` canonical details route and `resolveVehicleBySlug`
  - _Requirements: 5.9, 5.14_
- [x] 9.2 Make `app/vehicles/[id]/page.tsx` return a 308 permanent redirect to the current slug; redirect historical slugs to the current one
  - _Requirements: 5.10, 5.11_
- [x] 9.3 Return 404 for unknown slugs and 410 for inactive vehicles; keep inactive vehicles out of public queries
  - _Requirements: 5.12, 5.13, 5.14_
- [x]* 9.4 Example/edge tests for 308, 404 and 410 slug responses
  - _Requirements: 5.10, 5.12, 5.13_

- [x] 10. Timed booking schema and double-booking constraint
- [x] 10.1 Create migration `008_booking_windows.sql`: add `service_type`, `pickup_at`, `return_at`, generated `occupied_start`/`occupied_end`, locations, flight fields, `payment_plan`, `outstanding_amount`, `hold_expires_at`, `cancellation_reason`, `guest_access_token_hash`, `discount_code_id`; widen `status` to 10 values; replace the whole-date exclusion constraint with the `tstzrange(occupied_start, occupied_end)` GiST constraint over the blocking-status set; add `booking_status_history` and immutable `booking_price_snapshots`; migrate existing bookings to windows (Africa/Lagos default times), mapping statuses and preserving references
  - _Requirements: 6.1, 6.2, 6.3, 6.12, 8.1, 10.1, 10.6, 11.4, 13.1, 13.2_
- [ ]* 10.2 Integration test: migration preserves every existing booking's reference, status and dates-as-window
  - _Requirements: 6.12, 10.6, 11.4_

- [x] 11. Booking engine pure core
- [x] 11.1 Implement `validateBookingRequest`, `computeDuration`, `canTransition`/`ALLOWED_TRANSITIONS`, `generateReference` in `lib/booking/`
  - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 10.2, 10.3, 10.4, 11.1, 11.3_
- [ ]* 11.2 Property test: booking request validation matches the rule set (Property 7)
  - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10_
- [ ]* 11.3 Property test: duration and billable days are well-formed and monotonic (Property 8)
  - _Requirements: 6.11_
- [ ]* 11.4 Property test: status transitions obey the permitted map (Property 13)
  - _Requirements: 10.2, 10.3, 10.4_
- [ ]* 11.5 Property test: booking references are well-formed and collision-retried (Property 14)
  - _Requirements: 11.1, 11.3_

- [x] 12. Availability engine
- [x] 12.1 Implement `occupiedWindow`, `overlaps`, `filterAvailable`, `toCalendarIntervals`; replace whole-date functions with timestamp-aware `getBusyIntervals`
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_
- [x] 12.2 Exclude expired holds in availability queries and wire the vehicle-detail month calendar to `toCalendarIntervals`
  - _Requirements: 7.7, 9.5_
- [x] 12.3 Broadcast availability updates on booking/blocked-period changes via Supabase Realtime
  - _Requirements: 7.8_
- [ ]* 12.4 Property test: interval overlap is symmetric, half-open and reference-correct (Property 9)
  - _Requirements: 7.3_
- [ ]* 12.5 Property test: availability filter equals the brute-force reference model (Property 10)
  - _Requirements: 7.1, 7.2, 7.4, 7.5_
- [ ]* 12.6 Property test: public calendar intervals expose no identifying data (Property 11)
  - _Requirements: 7.7_

- [x] 13. System settings
  - Create migration `009_system_settings.sql` with the settings keys and defaults from Requirement 22.1
  - Build the settings admin panel (gated on `settings.manage`) with range validation and audit on change
  - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5_

- [x] 14. Pricing engine
- [x] 14.1 Create migration `010_pricing.sql`: `pricing_rules` (versioned), `discount_codes`, `discount_code_reservations`
  - _Requirements: 12.1, 13.3, 13.4, 14.1, 14.2_
- [x] 14.2 Implement `computeQuote`, `selectBaseRate`, `applyPeriodAdjustments`, `applyDiscountCode`, `round2` in `lib/pricing/` (integer kobo)
  - _Requirements: 12.1, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 12.12, 12.13, 12.14, 12.15, 12.16, 12.17, 14.3, 14.4, 14.8_
- [x] 14.3 Build the pricing-rules and discount-code admin panels (gated on `pricing.manage` / `promotions.manage`) with versioning and audit
  - _Requirements: 13.3, 13.4, 14.1, 14.2_
- [ ]* 14.4 Property test: quotes are consistent, non-negative and deterministic (Property 15)
  - _Requirements: 12.12, 12.13, 12.14, 12.15_
- [ ]* 14.5 Property test: duration-tier pricing picks the cheapest applicable tier (Property 16)
  - _Requirements: 12.5, 12.6_
- [ ]* 14.6 Property test: base-rate selection honours specificity then priority (Property 17)
  - _Requirements: 12.3_
- [ ]* 14.7 Property test: discount-code application respects all limits (Property 18)
  - _Requirements: 14.3, 14.4_

- [x] 15. Transactional booking creation and holds
- [x] 15.1 Implement `create_booking_tx` RPC: insert booking + extras + immutable snapshot + discount reservation under the exclusion constraint, all-or-nothing
  - _Requirements: 8.4, 8.5, 8.6, 9.1, 13.1, 14.5, 14.6, 14.7_
- [x] 15.2 Rewrite `createBooking` to call `computeQuote` server-side, ignore client amounts, invoke the RPC, and map constraint violations to a "no longer available" result with same-category alternatives
  - _Requirements: 8.3, 12.1, 12.2, 13.1_
- [x] 15.3 Remove the client-callable `confirmBooking` export; implement `transition_booking_tx` with history recording
  - _Requirements: 10.5, 10.7, 16.1, 16.2_
- [x] 15.4 Implement `/api/cron/expire-holds` and the `Hold_Manager` logic (Pending/Awaiting_Payment past expiry → Cancelled "hold_expired"), secured by `CRON_SECRET`
  - _Requirements: 9.3, 9.4_
- [ ]* 15.5 Property test: hold expiry selection is time-correct (Property 12)
  - _Requirements: 9.3, 9.5_
- [x]* 15.6 Integration test: concurrent overlapping creations commit at most one; failed transactions leave no partial booking
  - _Requirements: 8.1, 8.2, 8.4, 8.5_

- [x] 16. Checkpoint — booking engine on timed windows
  - Verify a customer can create a timed booking, holds reserve the vehicle, availability reflects holds and maintenance, and the price comes only from the server
  - _Requirements: 6.1, 7.1, 8.2, 9.1, 12.2_

- [x] 17. Payment records and initialisation
- [x] 17.1 Create migration `011_payments.sql`: `payments`, `refunds`, `invoices`, `webhook_events` tables with unique keys; migrate existing `guest_info.payment_reference` values into `payments`
  - _Requirements: 15.1, 15.2, 17.4_
- [x] 17.2 Rewrite `initializePayment` to read the amount due from the snapshot/payment plan, set Awaiting_Payment, extend the hold, send kobo, and abandon prior unfinished payments
  - _Requirements: 9.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.10_
- [x] 17.3 Enforce server-only secret-key access and remove any card-data persistence paths
  - _Requirements: 15.8, 15.9_
- [ ]* 17.4 Property test: initialisation amount integrity and reference uniqueness (Property 19)
  - _Requirements: 15.2, 15.3, 15.6_

- [x] 18. Verification, confirmation and idempotent webhooks
- [x] 18.1 Implement `confirm_booking_tx` RPC: confirm booking, award/redeem loyalty, create invoice, all in one transaction
  - _Requirements: 16.4, 16.7, 16.8, 16.9, 20.1_
- [x] 18.2 Implement shared `processSuccessfulCharge(reference)` that re-verifies with the provider, checks amount/currency, and calls `confirm_booking_tx` idempotently
  - _Requirements: 16.3, 16.4, 16.5, 16.6_
- [x] 18.3 Rewrite Paystack/Flutterwave webhook routes to use the service-role client, verify signature over raw body, record `webhook_events` by unique key, dedupe, and return correct status codes
  - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.8, 17.9_
- [x] 18.4 Implement the verified payment callback handler and hold-expired reinstatement/refund logic
  - _Requirements: 9.6, 9.7, 16.1, 16.3_
- [x]* 18.5 Integration test: callback and webhook racing on the same charge produce exactly one payment, one confirmation and one loyalty award
  - _Requirements: 17.5, 17.7_

- [x] 19. Reconciliation and failed-payment recovery
  - Implement `/api/cron/reconcile-payments` verifying Initiated payments aged 10 min–48 h, applying confirmation logic, abandoning after 48 h
  - Add the customer failed-payment retry view and the staff payments list (gated on `payments.view`) with mismatches first
  - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6_

- [x] 20. Refunds
- [x] 20.1 Implement the `Refund_Service`: create (gated on `refunds.create`), cancellation-tier calculation, over-refund guard, provider submission, status updates, booking → Refunded
  - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7_
- [x] 20.2 Handle refund webhook events with the Requirement 17 idempotency rules
  - _Requirements: 19.8_

- [x] 21. Invoices and receipts
  - Implement the `Invoice_Service` with sequential numbering, PDF rendering, immutability, credit notes/supplementary invoices, and customer-scoped download access
  - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9_

- [x] 22. Guest checkout
  - Implement guest booking creation (when enabled), `Guest_Access_Token` hashing, reference+token access to pay/download/cancel, uniform not-found responses, per-IP rate limiting, and account linking on later verified registration
  - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7_

- [x] 23. Wire the booking wizard and fleet UI to the new engine
  - Replace client-side price math in the booking store/steps with server `computeQuote` calls; show server quote, deposit option, hold timer and status timeline; point vehicle cards/links at `/fleet/{slug}`
  - _Requirements: 6.1, 10.7, 12.1, 12.2, 16.8_

- [x] 24. Final checkpoint — end-to-end foundation verification
- [x] 24.1 Integration test suite: book → pay → webhook confirm → invoice, across Paystack happy path and amount-mismatch path
  - _Requirements: 16.4, 16.5, 17.7, 20.1_
- [ ]* 24.2 E2E (Playwright): full customer booking and payment flow on timed windows with a stubbed provider
  - _Requirements: 6.1, 8.2, 16.4_
- [x] 24.3 Run the full build, lint, type-check and test suites; confirm no hard-coded admin checks, no service-role import in client bundles, and all migrations apply cleanly on a copy of existing data
  - _Requirements: 2.8, 3.7, 6.12, 10.6, 11.4_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "5.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "2.5", "3.1", "5.2"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4", "3.5", "3.6", "4.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "6.1", "6.2"] },
    { "id": 5, "tasks": ["6.3", "6.4", "6.5"] },
    { "id": 6, "tasks": ["7"] },
    { "id": 7, "tasks": ["8.1", "13"] },
    { "id": 8, "tasks": ["8.2", "9.1"] },
    { "id": 9, "tasks": ["8.3", "9.2", "9.3", "9.4"] },
    { "id": 10, "tasks": ["10.1", "11.1", "14.1"] },
    { "id": 11, "tasks": ["10.2", "11.2", "11.3", "11.4", "11.5", "12.1", "14.2"] },
    { "id": 12, "tasks": ["12.2", "12.3", "12.4", "12.5", "12.6", "14.3", "14.4", "14.5", "14.6", "14.7"] },
    { "id": 13, "tasks": ["15.1"] },
    { "id": 14, "tasks": ["15.2", "15.3", "15.4"] },
    { "id": 15, "tasks": ["15.5", "15.6"] },
    { "id": 16, "tasks": ["16"] },
    { "id": 17, "tasks": ["17.1"] },
    { "id": 18, "tasks": ["17.2", "17.3", "17.4"] },
    { "id": 19, "tasks": ["18.1", "18.2"] },
    { "id": 20, "tasks": ["18.3", "18.4", "18.5", "19", "20.1"] },
    { "id": 21, "tasks": ["20.2", "21", "22", "23"] },
    { "id": 22, "tasks": ["24.1", "24.2", "24.3"] }
  ]
}
```

## Notes

- Property tests use `fast-check` with at least 100 runs each and map one-to-one to the 19 design correctness properties.
- Integration tests run against a local Supabase instance; concurrency and migration tests require a database copy that mirrors existing production data.
- Migrations are additive and must preserve every existing vehicle, booking, reference and status; no confirmed booking price may change.
- Cron routes (`expire-holds`, `reconcile-payments`) are guarded by a `CRON_SECRET` header and intended for Vercel Cron or `pg_cron`.
