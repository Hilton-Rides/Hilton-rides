-- ============================================================================
-- 008a_availability_broadcast.sql
-- Broadcast availability changes through Supabase Realtime
-- Requirements: 7.8 (7.7 for the no-identifying-data rule)
--
-- When a blocking booking or a blocked period (maintenance_records) changes,
-- a trigger sends a Realtime broadcast on the public topic
-- "availability:<vehicle_id>" with event "availability_changed".
-- The payload carries only the vehicle id and a change signal. It never
-- contains booking, customer, reference or price data, so anonymous clients
-- may subscribe (private = false).
-- Delivery is asynchronous inside Realtime and normally takes well under the
-- 5 second target.
--
-- Numbered 008a so it sorts after 008 and before the reserved 009 / 010.
-- Additive: no existing object is modified.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION broadcast_availability_change(p_vehicle_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, realtime
AS $$
BEGIN
  IF p_vehicle_id IS NULL THEN
    RETURN;
  END IF;
  PERFORM realtime.send(
    jsonb_build_object('vehicle_id', p_vehicle_id, 'changed', true),
    'availability_changed',
    'availability:' || p_vehicle_id::text,
    false
  );
EXCEPTION WHEN OTHERS THEN
  -- A broadcast failure must never roll back a booking or maintenance write.
  RAISE WARNING 'availability broadcast failed: %', SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION broadcast_availability_change(UUID) FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- bookings: only rows with a blocking status affect availability
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_bookings_broadcast_availability()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  blocking TEXT[] := ARRAY['pending','awaiting_payment','confirmed','assigned','active','in_progress'];
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.status = ANY (blocking) THEN
    PERFORM broadcast_availability_change(OLD.vehicle_id);
  END IF;
  -- Notify the new vehicle unless the OLD broadcast already covered it.
  IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.status = ANY (blocking)
     AND NOT (TG_OP = 'UPDATE' AND OLD.status = ANY (blocking)
              AND OLD.vehicle_id IS NOT DISTINCT FROM NEW.vehicle_id) THEN
    PERFORM broadcast_availability_change(NEW.vehicle_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS broadcast_availability_bookings ON bookings;
CREATE TRIGGER broadcast_availability_bookings
  AFTER INSERT OR UPDATE OR DELETE ON bookings
  FOR EACH ROW EXECUTE FUNCTION trg_bookings_broadcast_availability();

-- ----------------------------------------------------------------------------
-- maintenance_records: blocked periods
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_maintenance_broadcast_availability()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM broadcast_availability_change(OLD.vehicle_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND (TG_OP = 'INSERT' OR OLD.vehicle_id IS DISTINCT FROM NEW.vehicle_id) THEN
    PERFORM broadcast_availability_change(NEW.vehicle_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS broadcast_availability_maintenance ON maintenance_records;
CREATE TRIGGER broadcast_availability_maintenance
  AFTER INSERT OR UPDATE OR DELETE ON maintenance_records
  FOR EACH ROW EXECUTE FUNCTION trg_maintenance_broadcast_availability();

COMMIT;
