-- ============================================================================
-- 008_booking_windows.sql
-- Timed booking windows and database-level double-booking prevention
-- Requirements: 6.1, 6.2, 6.3, 6.12, 8.1, 10.1, 10.6, 11.4, 13.1, 13.2
--
--  * Adds service_type, pickup_at/return_at, generated occupied_start/
--    occupied_end, locations, flight fields, payment plan, outstanding amount,
--    hold expiry, cancellation reason, guest token hash and discount code id.
--  * Widens bookings.status to the ten Booking_Statuses. The column stays TEXT
--    with a CHECK (not a Postgres enum) because existing RLS policies (005)
--    reference bookings.status and ALTER COLUMN TYPE would fail on them.
--    Values are lower snake_case, matching the existing 'pending' etc.
--  * Replaces the whole-date exclusion constraint with a GiST constraint over
--    tstzrange(occupied_start, occupied_end) for the blocking statuses.
--  * Adds booking_status_history and immutable booking_price_snapshots.
--  * Backfills existing bookings: start_date -> 09:00 and end_date -> 18:00
--    Africa/Lagos (default pickup/return times; system_settings arrives in a
--    later migration), keeps reference numbers and statuses unchanged.
--
-- Additive: no column or table is dropped; start_date/end_date are kept and
-- kept in sync with the window by a trigger so existing code keeps working.
--
-- Legacy conflicts: the old constraint only covered confirmed/active. The new
-- blocking set also includes pending, so legacy pending bookings that overlap
-- an earlier blocking booking on the same vehicle are cancelled (reason
-- recorded, status history written) instead of failing the migration.
--
-- Not done here: discount_codes does not exist yet, so discount_code_id has no
-- FK; the migration that creates discount_codes must add it.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ----------------------------------------------------------------------------
-- 1. Immutable helper for generated columns
--    timestamptz +/- interval is STABLE in Postgres, but a whole-minute
--    interval has no day/month part, so the result is deterministic.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION booking_shift_minutes(ts TIMESTAMPTZ, mins INTEGER)
RETURNS TIMESTAMPTZ
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT ts + make_interval(mins => mins);
$$;

-- ----------------------------------------------------------------------------
-- 2. New booking columns
-- ----------------------------------------------------------------------------
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS service_type TEXT NOT NULL DEFAULT 'self_drive',
  ADD COLUMN IF NOT EXISTS pickup_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS return_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS buffer_minutes INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS pickup_location TEXT,
  ADD COLUMN IF NOT EXISTS dropoff_location TEXT,
  ADD COLUMN IF NOT EXISTS flight_number TEXT,
  ADD COLUMN IF NOT EXISTS flight_arrival_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_plan TEXT NOT NULL DEFAULT 'full_payment',
  ADD COLUMN IF NOT EXISTS outstanding_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS guest_access_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS discount_code_id UUID;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_service_type_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_service_type_check CHECK (service_type IN (
  'chauffeur_driven', 'airport_pickup', 'airport_dropoff', 'point_to_point',
  'hourly_chauffeur', 'daily_rental', 'weekly_rental', 'monthly_rental',
  'corporate', 'one_way_transfer', 'round_trip', 'hotel_pickup',
  'event_vip', 'self_drive'
));

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_payment_plan_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_payment_plan_check
  CHECK (payment_plan IN ('full_payment', 'deposit_payment'));

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_outstanding_amount_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_outstanding_amount_check
  CHECK (outstanding_amount >= 0);

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_buffer_minutes_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_buffer_minutes_check
  CHECK (buffer_minutes >= 0);

-- ----------------------------------------------------------------------------
-- 3. Widen status to the ten Booking_Statuses (existing values are a subset)
-- ----------------------------------------------------------------------------
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_status_check CHECK (status IN (
  'pending', 'awaiting_payment', 'confirmed', 'assigned', 'active',
  'in_progress', 'completed', 'cancelled', 'refunded', 'no_show'
));

-- ----------------------------------------------------------------------------
-- 4. Backfill existing bookings (Africa/Lagos default times)
--    Reference numbers and statuses are not touched.
-- ----------------------------------------------------------------------------
ALTER TABLE bookings DISABLE TRIGGER update_bookings_updated_at;

UPDATE bookings
SET pickup_at = ((start_date + TIME '09:00') AT TIME ZONE 'Africa/Lagos'),
    return_at = ((end_date + TIME '18:00') AT TIME ZONE 'Africa/Lagos'),
    service_type = CASE WHEN chauffeur_requested THEN 'chauffeur_driven' ELSE 'self_drive' END
WHERE pickup_at IS NULL OR return_at IS NULL;

ALTER TABLE bookings ENABLE TRIGGER update_bookings_updated_at;

ALTER TABLE bookings ALTER COLUMN pickup_at SET NOT NULL;
ALTER TABLE bookings ALTER COLUMN return_at SET NOT NULL;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_window_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_window_check CHECK (return_at > pickup_at);

-- Generated Occupied_Window: Rental_Window extended by the buffer on both sides.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS occupied_start TIMESTAMPTZ
    GENERATED ALWAYS AS (booking_shift_minutes(pickup_at, -buffer_minutes)) STORED,
  ADD COLUMN IF NOT EXISTS occupied_end TIMESTAMPTZ
    GENERATED ALWAYS AS (booking_shift_minutes(return_at, buffer_minutes)) STORED;

-- ----------------------------------------------------------------------------
-- 5. Keep start_date/end_date and pickup_at/return_at in sync
--    Legacy inserts that only supply dates get a window; window writes update
--    the legacy dates (Africa/Lagos calendar dates).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION bookings_sync_window()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.pickup_at IS NULL AND NEW.start_date IS NOT NULL THEN
    NEW.pickup_at := (NEW.start_date + TIME '09:00') AT TIME ZONE 'Africa/Lagos';
  END IF;
  IF NEW.return_at IS NULL AND NEW.end_date IS NOT NULL THEN
    NEW.return_at := (NEW.end_date + TIME '18:00') AT TIME ZONE 'Africa/Lagos';
  END IF;

  IF NEW.pickup_at IS NOT NULL AND NEW.return_at IS NOT NULL
     AND (TG_OP = 'INSERT'
          OR NEW.pickup_at IS DISTINCT FROM OLD.pickup_at
          OR NEW.return_at IS DISTINCT FROM OLD.return_at) THEN
    NEW.start_date := (NEW.pickup_at AT TIME ZONE 'Africa/Lagos')::DATE;
    NEW.end_date := (NEW.return_at AT TIME ZONE 'Africa/Lagos')::DATE;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_sync_window ON bookings;
CREATE TRIGGER bookings_sync_window
  BEFORE INSERT OR UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION bookings_sync_window();

-- Legacy start_date/end_date are now optional inputs (derived by the trigger),
-- but the columns stay NOT NULL because the trigger always populates them.

-- ----------------------------------------------------------------------------
-- 6. booking_status_history (created before conflict resolution so that
--    automatic cancellations are recorded)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_status_history_from_check CHECK (from_status IS NULL OR from_status IN (
    'pending', 'awaiting_payment', 'confirmed', 'assigned', 'active',
    'in_progress', 'completed', 'cancelled', 'refunded', 'no_show'
  )),
  CONSTRAINT booking_status_history_to_check CHECK (to_status IN (
    'pending', 'awaiting_payment', 'confirmed', 'assigned', 'active',
    'in_progress', 'completed', 'cancelled', 'refunded', 'no_show'
  ))
);

CREATE INDEX IF NOT EXISTS idx_booking_status_history_booking
  ON booking_status_history(booking_id, created_at);

-- Initial history row for each existing booking.
INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason, created_at)
SELECT b.id, NULL, b.status, NULL, 'Migrated from legacy booking (008)', b.created_at
FROM bookings b
WHERE NOT EXISTS (SELECT 1 FROM booking_status_history h WHERE h.booking_id = b.id);

-- ----------------------------------------------------------------------------
-- 7. Resolve legacy pending conflicts, then swap the exclusion constraint
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  p RECORD;
  n INTEGER := 0;
BEGIN
  FOR p IN
    SELECT id, vehicle_id, occupied_start, occupied_end, created_at
    FROM bookings
    WHERE status = 'pending'
    ORDER BY created_at, id
  LOOP
    IF EXISTS (
      SELECT 1
      FROM bookings q
      WHERE q.vehicle_id = p.vehicle_id
        AND q.id <> p.id
        AND q.status IN ('pending', 'awaiting_payment', 'confirmed', 'assigned', 'active', 'in_progress')
        AND tstzrange(q.occupied_start, q.occupied_end) && tstzrange(p.occupied_start, p.occupied_end)
        AND (q.status <> 'pending' OR (q.created_at, q.id) < (p.created_at, p.id))
    ) THEN
      UPDATE bookings
      SET status = 'cancelled',
          cancellation_reason = 'Cancelled by migration 008: overlapped an earlier booking for the same vehicle'
      WHERE id = p.id;

      INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason)
      VALUES (p.id, 'pending', 'cancelled', NULL,
              'Cancelled by migration 008: overlapped an earlier booking for the same vehicle');
      n := n + 1;
    END IF;
  END LOOP;

  IF n > 0 THEN
    RAISE NOTICE 'Migration 008 cancelled % legacy pending booking(s) that overlapped an earlier booking', n;
  END IF;
END;
$$;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS no_overlapping_bookings;
ALTER TABLE bookings ADD CONSTRAINT no_overlapping_bookings EXCLUDE USING gist (
  vehicle_id WITH =,
  tstzrange(occupied_start, occupied_end) WITH &&
) WHERE (status IN ('pending', 'awaiting_payment', 'confirmed', 'assigned', 'active', 'in_progress'));

CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_window
  ON bookings USING gist (vehicle_id, tstzrange(occupied_start, occupied_end));
CREATE INDEX IF NOT EXISTS idx_bookings_pickup_at ON bookings(pickup_at);
CREATE INDEX IF NOT EXISTS idx_bookings_hold_expires_at
  ON bookings(hold_expires_at)
  WHERE status IN ('pending', 'awaiting_payment') AND hold_expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_guest_token_hash
  ON bookings(guest_access_token_hash) WHERE guest_access_token_hash IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 8. booking_price_snapshots (immutable)
--    No UPDATE/DELETE policy for any user role, UPDATE/TRUNCATE blocked by
--    trigger for every role, and the FK is RESTRICT so deleting a booking
--    cannot remove its snapshot.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS booking_price_snapshots (
  booking_id UUID PRIMARY KEY REFERENCES bookings(id) ON DELETE RESTRICT,
  quote JSONB NOT NULL,
  rule_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION booking_price_snapshots_block_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'booking_price_snapshots are immutable (% is not allowed)', TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS booking_price_snapshots_no_update ON booking_price_snapshots;
CREATE TRIGGER booking_price_snapshots_no_update
  BEFORE UPDATE ON booking_price_snapshots
  FOR EACH ROW EXECUTE FUNCTION booking_price_snapshots_block_mutation();

DROP TRIGGER IF EXISTS booking_price_snapshots_no_delete ON booking_price_snapshots;
CREATE TRIGGER booking_price_snapshots_no_delete
  BEFORE DELETE ON booking_price_snapshots
  FOR EACH ROW EXECUTE FUNCTION booking_price_snapshots_block_mutation();

DROP TRIGGER IF EXISTS booking_price_snapshots_no_truncate ON booking_price_snapshots;
CREATE TRIGGER booking_price_snapshots_no_truncate
  BEFORE TRUNCATE ON booking_price_snapshots
  FOR EACH STATEMENT EXECUTE FUNCTION booking_price_snapshots_block_mutation();

REVOKE UPDATE, DELETE, TRUNCATE ON booking_price_snapshots FROM PUBLIC, anon, authenticated;

-- Snapshot for each existing booking, built from its stored price columns.
INSERT INTO booking_price_snapshots (booking_id, quote, rule_refs, created_at)
SELECT b.id,
       jsonb_build_object(
         'legacy', TRUE,
         'base_price', b.base_price,
         'extras_price', b.extras_price,
         'seasonal_multiplier', b.seasonal_multiplier,
         'loyalty_discount', b.loyalty_discount,
         'total_amount', b.total_amount
       ),
       '[]'::jsonb,
       b.created_at
FROM bookings b
WHERE NOT EXISTS (SELECT 1 FROM booking_price_snapshots s WHERE s.booking_id = b.id);

-- ----------------------------------------------------------------------------
-- 9. RLS for the new tables (writes only through the service role / RPCs)
-- ----------------------------------------------------------------------------
ALTER TABLE booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_price_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "booking_status_history_select_own" ON booking_status_history;
DROP POLICY IF EXISTS "booking_status_history_select_staff" ON booking_status_history;
DROP POLICY IF EXISTS "booking_price_snapshots_select_own" ON booking_price_snapshots;
DROP POLICY IF EXISTS "booking_price_snapshots_select_staff" ON booking_price_snapshots;

CREATE POLICY "booking_status_history_select_own" ON booking_status_history FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.id = booking_status_history.booking_id AND b.customer_id = auth.uid()
  ));

CREATE POLICY "booking_status_history_select_staff" ON booking_status_history FOR SELECT
  USING (auth_has_permission('bookings.read') AND NOT auth_is_assigned_only());

CREATE POLICY "booking_price_snapshots_select_own" ON booking_price_snapshots FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.id = booking_price_snapshots.booking_id AND b.customer_id = auth.uid()
  ));

CREATE POLICY "booking_price_snapshots_select_staff" ON booking_price_snapshots FOR SELECT
  USING (auth_has_permission('bookings.read') AND NOT auth_is_assigned_only());

-- No INSERT/UPDATE/DELETE policies: user sessions cannot write either table.

COMMIT;
