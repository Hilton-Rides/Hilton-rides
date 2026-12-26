-- ============================================================================
-- 010c_expire_holds.sql
-- Task 15.4 / Requirements 9.3, 9.4: Hold_Manager.
--
-- expire_holds(p_now) cancels every Pending/Awaiting_Payment booking whose
-- hold_expires_at <= p_now with cancellation_reason 'hold_expired', writes a
-- booking_status_history row and releases the discount reservation
-- (decrementing discount_codes.used_count). Idempotent: only rows still in a
-- hold status are touched, reservations are released at most once, and rows
-- are locked with FOR UPDATE SKIP LOCKED so concurrent runs never double-process.
-- Returns the cancelled booking ids. EXECUTE restricted to service_role.
-- ============================================================================

CREATE OR REPLACE FUNCTION expire_holds(p_now TIMESTAMPTZ DEFAULT now())
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row RECORD;
  v_ids UUID[] := ARRAY[]::UUID[];
BEGIN
  FOR v_row IN
    SELECT b.id, b.status
      FROM bookings b
     WHERE b.status IN ('pending', 'awaiting_payment')
       AND b.hold_expires_at IS NOT NULL
       AND b.hold_expires_at <= p_now
     ORDER BY b.hold_expires_at
     FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE bookings
       SET status = 'cancelled', cancellation_reason = 'hold_expired'
     WHERE id = v_row.id;

    INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason)
    VALUES (v_row.id, v_row.status, 'cancelled', NULL, 'hold_expired');

    WITH released AS (
      UPDATE discount_code_reservations
         SET released = TRUE, released_at = p_now
       WHERE booking_id = v_row.id AND NOT released
      RETURNING code_id
    )
    UPDATE discount_codes d
       SET used_count = GREATEST(d.used_count - r.n, 0)
      FROM (SELECT code_id, COUNT(*)::INTEGER AS n FROM released GROUP BY code_id) r
     WHERE d.id = r.code_id;

    v_ids := v_ids || v_row.id;
  END LOOP;

  RETURN jsonb_build_object('cancelled', COALESCE(to_jsonb(v_ids), '[]'::jsonb), 'count', COALESCE(array_length(v_ids, 1), 0));
END;
$$;

COMMENT ON FUNCTION expire_holds(TIMESTAMPTZ)
  IS 'Hold_Manager: cancels expired Pending/Awaiting_Payment bookings (hold_expired). Service role only.';

REVOKE ALL ON FUNCTION expire_holds(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION expire_holds(TIMESTAMPTZ) TO service_role;
