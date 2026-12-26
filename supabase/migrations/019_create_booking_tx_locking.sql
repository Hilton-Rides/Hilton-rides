-- ============================================================================
-- 019_create_booking_tx_locking.sql
-- create_booking_tx: remove two deadlocks found by the concurrency integration
-- test (platform-foundation task 15.6). Requirements: 8.1, 8.2, 8.5
--
-- Only locking changes; the result codes, writes and signature are identical to
-- 010a.
--
--  1. Concurrent conflicting requests for the SAME vehicle could fail with
--     40P01 deadlock_detected (after the 1s deadlock_timeout) instead of
--     returning {"ok": false, "code": "VEHICLE_UNAVAILABLE"}. Now each call
--     takes pg_advisory_xact_lock on the vehicle first, so requests for one
--     vehicle run one after another and the exclusion constraint is only ever
--     hit by an already committed row.
--  2. Concurrent requests using the SAME discount code (even for different
--     vehicles) could deadlock: the booking INSERT takes FOR KEY SHARE on the
--     discount_codes row through the bookings.discount_code_id foreign key,
--     and the later SELECT ... FOR UPDATE tried to upgrade that lock. The code
--     row is now locked FOR UPDATE before the INSERT.
--
-- Lock order is always: vehicle advisory lock, then discount code row. Idempotent.
-- ============================================================================
CREATE OR REPLACE FUNCTION create_booking_tx(
  p_customer_id             UUID,
  p_vehicle_id              UUID,
  p_service_type            TEXT,
  p_pickup_at               TIMESTAMPTZ,
  p_return_at               TIMESTAMPTZ,
  p_quote                   JSONB,
  p_extras                  JSONB DEFAULT '[]'::jsonb,
  p_pickup_location         TEXT DEFAULT NULL,
  p_dropoff_location        TEXT DEFAULT NULL,
  p_flight_number           TEXT DEFAULT NULL,
  p_flight_arrival_at       TIMESTAMPTZ DEFAULT NULL,
  p_chauffeur_requested     BOOLEAN DEFAULT FALSE,
  p_guest_info              JSONB DEFAULT '{}'::jsonb,
  p_guest_access_token_hash TEXT DEFAULT NULL,
  p_partner_id              UUID DEFAULT NULL,
  p_actor_id                UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now            TIMESTAMPTZ := clock_timestamp();
  v_hold_minutes   INTEGER;
  v_buffer_minutes INTEGER;
  v_hold_expires   TIMESTAMPTZ;
  v_occ_start      TIMESTAMPTZ;
  v_occ_end        TIMESTAMPTZ;

  v_total_kobo     BIGINT;
  v_base_kobo      BIGINT;
  v_due_kobo       BIGINT;
  v_loyalty_kobo   BIGINT;
  v_extras_kobo    BIGINT;
  v_code_id        UUID;

  v_code           discount_codes%ROWTYPE;
  v_booking_id     UUID;
  v_reference      TEXT;
  v_outstanding    NUMERIC;
  v_extra          JSONB;
  v_expired        RECORD;
BEGIN
  -- ---- Input validation (errors here propagate: they are caller bugs) ------
  IF p_quote IS NULL OR jsonb_typeof(p_quote) <> 'object' THEN
    RAISE EXCEPTION 'p_quote must be a JSON object' USING ERRCODE = '22023';
  END IF;
  IF p_extras IS NULL OR jsonb_typeof(p_extras) <> 'array' THEN
    RAISE EXCEPTION 'p_extras must be a JSON array' USING ERRCODE = '22023';
  END IF;

  v_total_kobo   := (p_quote ->> 'totalKobo')::BIGINT;
  v_base_kobo    := (p_quote ->> 'baseKobo')::BIGINT;
  v_due_kobo     := COALESCE((p_quote ->> 'amountDueNowKobo')::BIGINT, v_total_kobo);
  v_loyalty_kobo := COALESCE((p_quote ->> 'loyaltyDiscountKobo')::BIGINT, 0);
  v_code_id      := NULLIF(p_quote ->> 'discountCodeId', '')::UUID;

  IF v_total_kobo IS NULL OR v_base_kobo IS NULL
     OR v_total_kobo < 0 OR v_base_kobo < 0 OR v_loyalty_kobo < 0
     OR v_due_kobo < 0 OR v_due_kobo > v_total_kobo THEN
    RAISE EXCEPTION 'p_quote has missing or invalid amounts' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM((li ->> 'amountKobo')::BIGINT), 0)
    INTO v_extras_kobo
    FROM jsonb_array_elements(COALESCE(p_quote -> 'lineItems', '[]'::jsonb)) AS li
   WHERE li ->> 'kind' = 'extra';

  -- ---- Settings (read at creation time, 22.5) -------------------------------
  SELECT COALESCE((SELECT (value #>> '{}')::INTEGER FROM system_settings WHERE key = 'hold_duration_minutes'), 30),
         COALESCE((SELECT (value #>> '{}')::INTEGER FROM system_settings WHERE key = 'buffer_minutes'), 60)
    INTO v_hold_minutes, v_buffer_minutes;

  v_hold_expires := v_now + make_interval(mins => v_hold_minutes);
  v_occ_start    := booking_shift_minutes(p_pickup_at, -v_buffer_minutes);
  v_occ_end      := booking_shift_minutes(p_return_at, v_buffer_minutes);

  -- ---- Serialise creations per vehicle (8.1, 8.2) ---------------------------
  -- Without this, two concurrent conflicting INSERTs each add their tuple to the
  -- exclusion index and then wait on the other's uncommitted tuple, so Postgres
  -- breaks the cycle with 40P01 (deadlock_detected) instead of 23P01. A
  -- transaction-scoped advisory lock per vehicle lets the first request
  -- finish; the others then hit the constraint and get VEHICLE_UNAVAILABLE.
  PERFORM pg_advisory_xact_lock(hashtextextended('create_booking_tx:vehicle:' || p_vehicle_id::TEXT, 0));

  -- Take the discount code row lock before the booking INSERT. The INSERT
  -- takes FOR KEY SHARE on the code row (bookings.discount_code_id FK); two
  -- transactions holding KEY SHARE that then both ask for FOR UPDATE below
  -- deadlock. Locking first removes the lock upgrade. Validation stays where it
  -- was, so the result codes and their precedence are unchanged.
  IF v_code_id IS NOT NULL THEN
    PERFORM 1 FROM discount_codes WHERE id = v_code_id FOR UPDATE;
  END IF;
  -- ---- Blocked periods (8.6): maintenance days are Africa/Lagos, end inclusive
  IF EXISTS (
    SELECT 1
      FROM maintenance_records m
     WHERE m.vehicle_id = p_vehicle_id
       AND m.status IN ('scheduled', 'in_progress')
       AND tstzrange(
             (m.start_date::TIMESTAMP) AT TIME ZONE 'Africa/Lagos',
             ((m.end_date + 1)::TIMESTAMP) AT TIME ZONE 'Africa/Lagos'
           ) && tstzrange(v_occ_start, v_occ_end)
  ) THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'VEHICLE_BLOCKED');
  END IF;

  -- ---- Free expired holds that would still trip the exclusion constraint ----
  FOR v_expired IN
    SELECT b.id, b.status
      FROM bookings b
     WHERE b.vehicle_id = p_vehicle_id
       AND b.status IN ('pending', 'awaiting_payment')
       AND b.hold_expires_at IS NOT NULL
       AND b.hold_expires_at <= v_now
       AND tstzrange(b.occupied_start, b.occupied_end) && tstzrange(v_occ_start, v_occ_end)
     FOR UPDATE
  LOOP
    UPDATE bookings
       SET status = 'cancelled', cancellation_reason = 'hold_expired'
     WHERE id = v_expired.id;

    INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason)
    VALUES (v_expired.id, v_expired.status, 'cancelled', NULL, 'hold_expired');

    WITH released AS (
      UPDATE discount_code_reservations
         SET released = TRUE, released_at = v_now
       WHERE booking_id = v_expired.id AND NOT released
      RETURNING code_id
    )
    UPDATE discount_codes d
       SET used_count = GREATEST(d.used_count - r.n, 0)
      FROM (SELECT code_id, COUNT(*)::INTEGER AS n FROM released GROUP BY code_id) r
     WHERE d.id = r.code_id;
  END LOOP;

  -- ---- Everything below is all-or-nothing -----------------------------------
  -- The inner block is a subtransaction: any exception rolls back all of its
  -- writes. Known business failures are returned as ok:false; others propagate.
  BEGIN
    -- Booking first: the exclusion constraint is the arbiter (8.1, 8.2).
    INSERT INTO bookings (
      customer_id, vehicle_id, service_type, pickup_at, return_at, buffer_minutes,
      pickup_location, dropoff_location, flight_number, flight_arrival_at,
      chauffeur_requested, guest_info, guest_access_token_hash, partner_id,
      base_price, extras_price, loyalty_discount, total_amount,
      payment_plan, outstanding_amount, status, hold_expires_at, discount_code_id,
      start_date, end_date, reference_number
    ) VALUES (
      p_customer_id, p_vehicle_id, p_service_type, p_pickup_at, p_return_at, v_buffer_minutes,
      p_pickup_location, p_dropoff_location, p_flight_number, p_flight_arrival_at,
      COALESCE(p_chauffeur_requested, FALSE), COALESCE(p_guest_info, '{}'::jsonb),
      p_guest_access_token_hash, p_partner_id,
      v_base_kobo::NUMERIC / 100, v_extras_kobo::NUMERIC / 100, v_loyalty_kobo::NUMERIC / 100,
      v_total_kobo::NUMERIC / 100,
      CASE WHEN v_due_kobo < v_total_kobo THEN 'deposit_payment' ELSE 'full_payment' END,
      (v_total_kobo - v_due_kobo)::NUMERIC / 100,
      'pending', v_hold_expires, v_code_id,
      (p_pickup_at AT TIME ZONE 'Africa/Lagos')::DATE,
      (p_return_at AT TIME ZONE 'Africa/Lagos')::DATE,
      NULL
    )
    RETURNING id, reference_number INTO v_booking_id, v_reference;

    -- Extras (8.4)
    FOR v_extra IN SELECT * FROM jsonb_array_elements(p_extras) LOOP
      INSERT INTO booking_extras (booking_id, extra_type, quantity, price)
      VALUES (
        v_booking_id,
        v_extra ->> 'extraType',
        COALESCE((v_extra ->> 'quantity')::INTEGER, 1),
        (v_extra ->> 'priceKobo')::BIGINT::NUMERIC / 100
      );
    END LOOP;

    -- Immutable snapshot: the full quote verbatim plus rule ids/versions (13.1)
    INSERT INTO booking_price_snapshots (booking_id, quote, rule_refs)
    VALUES (v_booking_id, p_quote, COALESCE(p_quote -> 'ruleRefs', '[]'::jsonb));

    INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason)
    VALUES (v_booking_id, NULL, 'pending', p_actor_id, 'Booking created');

    -- Discount reservation (14.5, 14.6). The row lock serialises concurrent
    -- bookings on the same code; the conditional UPDATE is the arbiter.
    IF v_code_id IS NOT NULL THEN
      SELECT * INTO v_code FROM discount_codes WHERE id = v_code_id FOR UPDATE;

      IF NOT FOUND
         OR NOT v_code.is_active
         OR (v_code.valid_from IS NOT NULL AND v_now < v_code.valid_from)
         OR (v_code.valid_to IS NOT NULL AND v_now > v_code.valid_to)
         OR (v_code.total_limit IS NOT NULL AND v_code.used_count >= v_code.total_limit) THEN
        RAISE EXCEPTION 'CODE_NO_LONGER_AVAILABLE' USING ERRCODE = 'HRB01';
      END IF;

      IF v_code.per_customer_limit IS NOT NULL AND (
           SELECT COUNT(*) FROM discount_code_reservations r
            WHERE r.code_id = v_code_id AND r.customer_id = p_customer_id AND NOT r.released
         ) >= v_code.per_customer_limit THEN
        RAISE EXCEPTION 'CODE_CUSTOMER_LIMIT' USING ERRCODE = 'HRB01';
      END IF;

      UPDATE discount_codes
         SET used_count = used_count + 1
       WHERE id = v_code_id
         AND (total_limit IS NULL OR used_count < total_limit);
      IF NOT FOUND THEN
        RAISE EXCEPTION 'CODE_NO_LONGER_AVAILABLE' USING ERRCODE = 'HRB01';
      END IF;

      INSERT INTO discount_code_reservations (code_id, booking_id, customer_id)
      VALUES (v_code_id, v_booking_id, p_customer_id);
    END IF;

    RETURN jsonb_build_object(
      'ok', TRUE,
      'booking_id', v_booking_id,
      'reference_number', v_reference,
      'hold_expires_at', v_hold_expires
    );
  EXCEPTION
    WHEN exclusion_violation THEN
      RETURN jsonb_build_object('ok', FALSE, 'code', 'VEHICLE_UNAVAILABLE');
    WHEN SQLSTATE 'HRB01' THEN
      RETURN jsonb_build_object('ok', FALSE, 'code', SQLERRM);
  END;
END;
$$;

COMMENT ON FUNCTION create_booking_tx(UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, JSONB, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ, BOOLEAN, JSONB, TEXT, UUID, UUID)
  IS 'Atomic booking + extras + price snapshot + status history + discount reservation. Service role only.';

REVOKE ALL ON FUNCTION create_booking_tx(UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, JSONB, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ, BOOLEAN, JSONB, TEXT, UUID, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION create_booking_tx(UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, JSONB, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ, BOOLEAN, JSONB, TEXT, UUID, UUID)
  TO service_role;
