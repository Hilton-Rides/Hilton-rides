-- ============================================================================
-- 017_guest_checkout.sql
-- Guest checkout (platform-foundation task 22). Requirements: 21.1-21.7
--
--  * bookings.customer_id becomes nullable: a guest booking has no profile.
--    A CHECK guarantees every booking has an owner (a customer) or a guest
--    access token hash, so a row can never be both unreachable and ownerless.
--  * Guest contact details (full_name, email, phone) live in guest_info. The
--    email is stored lower-cased; an index supports linking by email (21.7).
--  * guest_access_token_hash (migration 008) holds only the SHA-256 hash of
--    the Guest_Access_Token (21.2). The raw token is never stored.
--  * confirm_booking_tx is replaced so that guest bookings (no customer) skip
--    loyalty points; everything else is unchanged from migration 012.
--  * RLS: no policy is added. Guests have no direct database access; the
--    existing customer_id = auth.uid() policies never match NULL. All guest
--    operations run through server code with the service role.
-- Idempotent.
-- ============================================================================

ALTER TABLE bookings ALTER COLUMN customer_id DROP NOT NULL;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_owner_or_guest_token;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_owner_or_guest_token
  CHECK (customer_id IS NOT NULL OR guest_access_token_hash IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_bookings_guest_email
  ON bookings ((guest_info ->> 'email'))
  WHERE customer_id IS NULL;

CREATE OR REPLACE FUNCTION confirm_booking_tx(p_payment_reference TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now            TIMESTAMPTZ := clock_timestamp();
  v_pay            payments%ROWTYPE;
  v_booking        bookings%ROWTYPE;
  v_prev_status    TEXT;
  v_was_confirmed  BOOLEAN;
  v_confirmed      BOOLEAN;
  v_total_kobo     BIGINT;
  v_due_kobo       BIGINT;
  v_paid_kobo      BIGINT;
  v_outstanding    BIGINT;
  v_invoice_id     UUID;
  v_balance        INTEGER;
  v_points_earn    INTEGER;
  v_points_redeem  INTEGER;
  v_quote          JSONB;
  v_customer_name  TEXT;
  v_vehicle        TEXT;
BEGIN
  IF p_payment_reference IS NULL OR btrim(p_payment_reference) = '' THEN
    RAISE EXCEPTION 'p_payment_reference is required' USING ERRCODE = '22023';
  END IF;

  -- Serialise on the payment, then on the booking.
  SELECT * INTO v_pay FROM payments WHERE reference = p_payment_reference FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('booking_id', NULL, 'confirmed', FALSE, 'already_confirmed', FALSE,
                              'invoice_id', NULL, 'code', 'PAYMENT_NOT_FOUND');
  END IF;

  SELECT * INTO v_booking FROM bookings WHERE id = v_pay.booking_id FOR UPDATE;
  v_prev_status := v_booking.status;
  v_was_confirmed := v_prev_status IN ('confirmed', 'assigned', 'active', 'in_progress', 'completed');

  SELECT id INTO v_invoice_id FROM invoices WHERE booking_id = v_booking.id AND kind = 'invoice';

  IF v_pay.status IN ('amount_mismatch', 'refunded') THEN
    RETURN jsonb_build_object('booking_id', v_booking.id, 'payment_id', v_pay.id,
                              'confirmed', v_was_confirmed, 'already_confirmed', v_was_confirmed,
                              'invoice_id', v_invoice_id, 'code', 'PAYMENT_NOT_CONFIRMABLE');
  END IF;
  IF v_prev_status IN ('refunded', 'no_show') THEN
    RETURN jsonb_build_object('booking_id', v_booking.id, 'payment_id', v_pay.id,
                              'confirmed', FALSE, 'already_confirmed', FALSE,
                              'invoice_id', v_invoice_id, 'code', 'BOOKING_NOT_CONFIRMABLE');
  END IF;

  -- 1. Mark the payment succeeded (16.4).
  IF v_pay.status IN ('pending', 'failed', 'abandoned') THEN
    UPDATE payments SET status = 'success' WHERE id = v_pay.id;
  END IF;

  -- 2. Totals from succeeded payments (16.8, 16.9).
  SELECT COALESCE(SUM(amount_kobo), 0) INTO v_paid_kobo
    FROM payments
   WHERE booking_id = v_booking.id AND status IN ('success', 'partially_refunded');

  v_total_kobo := ROUND(v_booking.total_amount * 100)::BIGINT;
  SELECT NULLIF(quote ->> 'amountDueNowKobo', '')::BIGINT INTO v_due_kobo
    FROM booking_price_snapshots WHERE booking_id = v_booking.id;
  v_due_kobo := LEAST(COALESCE(v_due_kobo, v_total_kobo), v_total_kobo);
  v_outstanding := GREATEST(v_total_kobo - v_paid_kobo, 0);

  UPDATE bookings
     SET outstanding_amount = v_outstanding::NUMERIC / 100
   WHERE id = v_booking.id AND outstanding_amount IS DISTINCT FROM v_outstanding::NUMERIC / 100;

  -- 3. Confirm once the amount due now is covered.
  v_confirmed := v_was_confirmed;
  IF NOT v_was_confirmed THEN
    IF v_paid_kobo < v_due_kobo THEN
      RETURN jsonb_build_object('booking_id', v_booking.id, 'payment_id', v_pay.id,
                                'confirmed', FALSE, 'already_confirmed', FALSE,
                                'invoice_id', v_invoice_id, 'code', 'DEPOSIT_NOT_REACHED',
                                'paid', FALSE, 'outstanding_kobo', v_outstanding);
    END IF;

    BEGIN
      UPDATE bookings SET status = 'confirmed' WHERE id = v_booking.id;

      INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_id, reason, created_at)
      VALUES (v_booking.id, v_prev_status, 'confirmed', NULL,
              'Payment verified: ' || p_payment_reference, v_now);

      -- 4. Loyalty, in the same transaction (16.7).
      IF v_booking.customer_id IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM loyalty_transactions
                      WHERE booking_id = v_booking.id AND transaction_type = 'redeemed') THEN
        v_points_redeem := FLOOR(v_booking.loyalty_discount)::INTEGER;
        IF v_points_redeem > 0 THEN
          SELECT loyalty_points INTO v_balance FROM profiles WHERE id = v_booking.customer_id FOR UPDATE;
          v_points_redeem := LEAST(v_points_redeem, COALESCE(v_balance, 0));
          IF v_points_redeem > 0 THEN
            UPDATE profiles SET loyalty_points = loyalty_points - v_points_redeem
             WHERE id = v_booking.customer_id;
            INSERT INTO loyalty_transactions (customer_id, booking_id, points_change, transaction_type, description)
            VALUES (v_booking.customer_id, v_booking.id, -v_points_redeem, 'redeemed',
                    'Redeemed ' || v_points_redeem || ' points on booking ' || v_booking.reference_number);
          END IF;
        END IF;
      END IF;

      IF NOT EXISTS (SELECT 1 FROM loyalty_transactions
                      WHERE booking_id = v_booking.id AND transaction_type = 'earned') THEN
        v_points_earn := FLOOR(v_booking.total_amount * 0.02)::INTEGER;
        IF v_points_earn > 0 THEN
          UPDATE profiles SET loyalty_points = loyalty_points + v_points_earn
           WHERE id = v_booking.customer_id;
          INSERT INTO loyalty_transactions (customer_id, booking_id, points_change, transaction_type, description)
          VALUES (v_booking.customer_id, v_booking.id, v_points_earn, 'earned',
                  'Earned ' || v_points_earn || ' points from booking ' || v_booking.reference_number);
        END IF;
      END IF;
      END IF; -- guest bookings (no customer) earn and redeem no loyalty points
      v_confirmed := TRUE;
    EXCEPTION
      WHEN exclusion_violation THEN
        -- Window taken while the booking was cancelled; payment stays succeeded.
        RETURN jsonb_build_object('booking_id', v_booking.id, 'payment_id', v_pay.id,
                                  'confirmed', FALSE, 'already_confirmed', FALSE,
                                  'invoice_id', v_invoice_id, 'code', 'VEHICLE_UNAVAILABLE');
    END;
  END IF;

  -- 5. Invoice, once per booking (20.1).
  IF v_confirmed AND v_invoice_id IS NULL THEN
    SELECT quote INTO v_quote FROM booking_price_snapshots WHERE booking_id = v_booking.id;
    SELECT full_name INTO v_customer_name FROM profiles WHERE id = v_booking.customer_id;
    SELECT btrim(v.brand || ' ' || v.model || ' ' || v.year) INTO v_vehicle
      FROM vehicles v WHERE v.id = v_booking.vehicle_id;

    INSERT INTO invoices (booking_id, number, kind, data)
    VALUES (
      v_booking.id,
      'INV-' || to_char(v_now AT TIME ZONE 'Africa/Lagos', 'YYYY') || '-'
             || lpad(nextval('invoice_number_seq')::TEXT, 6, '0'),
      'invoice',
      jsonb_build_object(
        'business_name',     (SELECT value #>> '{}' FROM system_settings WHERE key = 'business_legal_name'),
        'business_address',  (SELECT value #>> '{}' FROM system_settings WHERE key = 'business_address'),
        'booking_reference', v_booking.reference_number,
        'customer_name',     COALESCE(v_customer_name, v_booking.guest_info ->> 'full_name'),
        'vehicle',           v_vehicle,
        'service_type',      v_booking.service_type,
        'pickup_at',         v_booking.pickup_at,
        'return_at',         v_booking.return_at,
        'currency',          'NGN',
        'line_items',        COALESCE(v_quote -> 'lineItems', '[]'::jsonb),
        'base_kobo',         v_quote -> 'baseKobo',
        'discount_kobo',     COALESCE(v_quote -> 'discountKobo', '0'::jsonb),
        'loyalty_discount_kobo', COALESCE(v_quote -> 'loyaltyDiscountKobo', '0'::jsonb),
        'tax_kobo',          COALESCE(v_quote -> 'taxKobo', '0'::jsonb),
        'total_kobo',        v_total_kobo,
        'amount_paid_kobo',  v_paid_kobo,
        'balance_due_kobo',  v_outstanding,
        'issued_at',         v_now
      )
    )
    RETURNING id INTO v_invoice_id;
  END IF;

  RETURN jsonb_build_object(
    'booking_id',        v_booking.id,
    'payment_id',        v_pay.id,
    'confirmed',         v_confirmed,
    'already_confirmed', v_was_confirmed,
    'invoice_id',        v_invoice_id,
    'paid',              v_outstanding = 0,
    'outstanding_kobo',  v_outstanding
  );
END;
$$;

COMMENT ON FUNCTION confirm_booking_tx(TEXT)
  IS 'Idempotent: mark payment succeeded, confirm booking, settle loyalty, issue invoice. Service role only.';

REVOKE ALL ON FUNCTION confirm_booking_tx(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION confirm_booking_tx(TEXT) TO service_role;

