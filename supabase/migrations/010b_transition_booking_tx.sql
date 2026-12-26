-- ============================================================================
-- 010b_transition_booking_tx.sql
-- transition_booking_tx: validated booking status change with history
-- (platform-foundation task 15.3)
-- Requirements: 10.2, 10.3, 10.4, 10.5, 10.7, 16.1, 16.2
--
-- One call, one transaction: lock the booking row (FOR UPDATE), check the
-- from -> to pair against the permitted map (mirrors ALLOWED_TRANSITIONS in
-- lib/booking/status.ts), update the status, insert the booking_status_history
-- row (previous status, new status, actor, reason, timestamp) and, on
-- cancellation, release the booking's discount reservation and give the use
-- back to the code.
--
-- Arguments
--   p_booking_id  booking to change
--   p_to_status   target status
--   p_actor       'user' | 'admin' | 'system'  (TransitionActor in lib/booking/types.ts)
--                 Cancelled -> Confirmed is allowed for 'system' only (10.4).
--   p_actor_id    profile id recorded in history (NULL for system/cron/webhook)
--   p_reason      free text recorded in history; stored as cancellation_reason
--                 when the target is 'cancelled'
--
-- Result (jsonb); a rejected call changes nothing (10.3):
--   {"ok": true,  "booking_id", "from_status", "to_status"}
--   {"ok": false, "code": "BOOKING_NOT_FOUND"}
--   {"ok": false, "code": "INVALID_TRANSITION", "from_status", "to_status"}
--   {"ok": false, "code": "VEHICLE_UNAVAILABLE"}   exclusion_violation when
--                                                  re-confirming a cancelled booking
-- Invalid arguments (unknown status or actor) raise 22023.
--
-- EXECUTE is restricted to service_role: confirmation is server-only (16.1,
-- 16.2) and no browser-callable path can reach this function. Idempotent.
-- ============================================================================

CREATE OR REPLACE FUNCTION transition_booking_tx(
  p_booking_id UUID,
  p_to_status  TEXT,
  p_actor      TEXT,
  p_actor_id   UUID DEFAULT NULL,
  p_reason     TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now      TIMESTAMPTZ := clock_timestamp();
  v_from     TEXT;
  v_allowed  BOOLEAN;
BEGIN
  IF p_to_status IS NULL OR p_to_status NOT IN (
    'pending', 'awaiting_payment', 'confirmed', 'assigned', 'active',
    'in_progress', 'completed', 'cancelled', 'refunded', 'no_show'
  ) THEN
    RAISE EXCEPTION 'invalid target status: %', p_to_status USING ERRCODE = '22023';
  END IF;
  IF p_actor IS NULL OR p_actor NOT IN ('user', 'admin', 'system') THEN
    RAISE EXCEPTION 'invalid actor: %', p_actor USING ERRCODE = '22023';
  END IF;

  -- Serialise concurrent transitions on the same booking.
  SELECT status INTO v_from FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'BOOKING_NOT_FOUND');
  END IF;

  -- Permitted map (10.2). Keep in sync with lib/booking/status.ts.
  v_allowed := CASE v_from
    WHEN 'pending'          THEN p_to_status IN ('awaiting_payment', 'cancelled')
    WHEN 'awaiting_payment' THEN p_to_status IN ('confirmed', 'pending', 'cancelled')
    WHEN 'confirmed'        THEN p_to_status IN ('assigned', 'active', 'cancelled', 'no_show')
    WHEN 'assigned'         THEN p_to_status IN ('active', 'in_progress', 'cancelled', 'no_show')
    WHEN 'active'           THEN p_to_status IN ('in_progress', 'completed')
    WHEN 'in_progress'      THEN p_to_status IN ('completed')
    WHEN 'completed'        THEN p_to_status IN ('refunded')
    WHEN 'cancelled'        THEN p_to_status IN ('refunded', 'confirmed')
    ELSE FALSE
  END;

  -- Cancelled -> Confirmed only for the payment/webhook system actor (10.4).
  IF v_allowed AND v_from = 'cancelled' AND p_to_status = 'confirmed' AND p_actor <> 'system' THEN
    v_allowed := FALSE;
  END IF;

  IF NOT v_allowed THEN
    RETURN jsonb_build_object(
      'ok', FALSE, 'code', 'INVALID_TRANSITION',
      'from_status', v_from, 'to_status', p_to_status
    );
  END IF;

  -- Writes below are all-or-nothing; the subtransaction rolls back on error.
  BEGIN
    UPDATE bookings
       SET status = p_to_status,
           cancellation_reason = CASE WHEN p_to_status = 'cancelled'
                                      THEN COALESCE(p_reason, cancellation_reason)
                                      ELSE cancellation_reason END
     WHERE id = p_booking_id;

    -- History: previous status, new status, actor, reason, timestamp (10.5).
    INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason, created_at)
    VALUES (p_booking_id, v_from, p_to_status, p_actor_id, p_reason, v_now);

    -- Cancellation releases the discount reservation and the code's use.
    IF p_to_status = 'cancelled' THEN
      WITH released AS (
        UPDATE discount_code_reservations
           SET released = TRUE, released_at = v_now
         WHERE booking_id = p_booking_id AND NOT released
        RETURNING code_id
      )
      UPDATE discount_codes d
         SET used_count = GREATEST(d.used_count - r.n, 0)
        FROM (SELECT code_id, COUNT(*)::INTEGER AS n FROM released GROUP BY code_id) r
       WHERE d.id = r.code_id;
    END IF;

    RETURN jsonb_build_object(
      'ok', TRUE, 'booking_id', p_booking_id,
      'from_status', v_from, 'to_status', p_to_status
    );
  EXCEPTION
    WHEN exclusion_violation THEN
      RETURN jsonb_build_object('ok', FALSE, 'code', 'VEHICLE_UNAVAILABLE');
  END;
END;
$$;

COMMENT ON FUNCTION transition_booking_tx(UUID, TEXT, TEXT, UUID, TEXT)
  IS 'Validated booking status transition with history and discount release on cancel. Service role only.';

REVOKE ALL ON FUNCTION transition_booking_tx(UUID, TEXT, TEXT, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION transition_booking_tx(UUID, TEXT, TEXT, UUID, TEXT)
  TO service_role;
