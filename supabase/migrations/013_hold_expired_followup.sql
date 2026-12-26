-- ============================================================================
-- 013_hold_expired_followup.sql
-- Support for hold-expired reinstatement/refund (platform-foundation task 18.4)
-- Requirements: 9.7
--
-- bookings.needs_staff_follow_up / follow_up_reason: staff follow-up flag set
-- when a verified payment arrives for a hold_expired booking whose vehicle is
-- no longer available. A partial unique index keeps the automatic full refund
-- request to one per payment, so callback and webhook racing cannot duplicate it.
-- Idempotent migration.
-- ============================================================================
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS needs_staff_follow_up BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS follow_up_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_bookings_needs_follow_up
  ON bookings(created_at) WHERE needs_staff_follow_up;
CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_one_hold_expired_per_payment
  ON refunds(payment_id) WHERE reason = 'hold_expired_vehicle_unavailable';
