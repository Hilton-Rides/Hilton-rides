-- 015_refund_failure_reason.sql (platform-foundation task 20.1)
-- Requirement 19.7: record the provider's reason when a refund is rejected.
-- Requirement 19.3: race-safe over-refund guard (create_refund_tx).
-- Idempotent.
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS failure_reason TEXT;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ;

-- Creates a pending refund request after checking, under a lock on the
-- booking row, that active refunds (pending/approved/processing/completed)
-- never exceed the succeeded payments, in total and per payment. Concurrent
-- requests for the same booking serialise on the lock, so they cannot both
-- pass the check. Service role only.
CREATE OR REPLACE FUNCTION create_refund_tx(
  p_booking_id   UUID,
  p_payment_id   UUID,
  p_amount_kobo  BIGINT,
  p_reason       TEXT,
  p_requested_by UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_total_paid   BIGINT;
  v_total_active BIGINT;
  v_payment      RECORD;
  v_pay_active   BIGINT;
  v_chosen       UUID := NULL;
  v_refund_id    UUID;
BEGIN
  IF p_amount_kobo IS NULL OR p_amount_kobo <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_AMOUNT');
  END IF;

  PERFORM 1 FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BOOKING_NOT_FOUND');
  END IF;

  SELECT COALESCE(SUM(amount_kobo), 0) INTO v_total_paid
  FROM payments
  WHERE booking_id = p_booking_id
    AND status IN ('success', 'partially_refunded', 'refunded');
  IF v_total_paid = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_SUCCEEDED_PAYMENT');
  END IF;

  SELECT COALESCE(SUM(amount_kobo), 0) INTO v_total_active
  FROM refunds
  WHERE booking_id = p_booking_id
    AND status IN ('pending', 'approved', 'processing', 'completed');
  IF v_total_active + p_amount_kobo > v_total_paid THEN
    RETURN jsonb_build_object(
      'ok', false, 'code', 'OVER_REFUND',
      'refundable_kobo', GREATEST(v_total_paid - v_total_active, 0));
  END IF;

  -- A provider refund targets one transaction: pick (or validate) a payment
  -- that still has enough unrefunded capacity.
  FOR v_payment IN
    SELECT id, amount_kobo FROM payments
    WHERE booking_id = p_booking_id
      AND status IN ('success', 'partially_refunded', 'refunded')
      AND (p_payment_id IS NULL OR id = p_payment_id)
    ORDER BY created_at
  LOOP
    SELECT COALESCE(SUM(amount_kobo), 0) INTO v_pay_active
    FROM refunds
    WHERE payment_id = v_payment.id
      AND status IN ('pending', 'approved', 'processing', 'completed');
    IF v_payment.amount_kobo - v_pay_active >= p_amount_kobo THEN
      v_chosen := v_payment.id;
      EXIT;
    END IF;
  END LOOP;

  IF v_chosen IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'OVER_REFUND');
  END IF;

  INSERT INTO refunds (booking_id, payment_id, amount_kobo, reason, status, requested_by)
  VALUES (p_booking_id, v_chosen, p_amount_kobo, p_reason, 'pending', p_requested_by)
  RETURNING id INTO v_refund_id;

  RETURN jsonb_build_object('ok', true, 'refund_id', v_refund_id, 'payment_id', v_chosen);
END;
$$;

REVOKE ALL ON FUNCTION create_refund_tx(UUID, UUID, BIGINT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION create_refund_tx(UUID, UUID, BIGINT, TEXT, UUID) TO service_role;
