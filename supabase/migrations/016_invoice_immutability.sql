-- ============================================================================
-- 016_invoice_immutability.sql (platform-foundation task 21)
-- Requirements: 20.6, 20.7
--
--  * Issued invoices are immutable: a trigger rejects UPDATE, DELETE and
--    TRUNCATE on `invoices` for every role, including the service role (20.6).
--    Corrections are new rows that point at the original (20.7).
--  * kind gains 'supplementary_invoice'. Credit notes and supplementary
--    invoices must reference an invoice.
--  * source_key (e.g. 'refund:<uuid>') makes issuing a correction idempotent:
--    a partial unique index allows one document per source.
--  * issue_adjustment_document_tx: issues a credit note or supplementary
--    invoice for a booking, numbered from invoice_number_seq (CN-YYYY-NNNNNN
--    or INV-YYYY-NNNNNN), copying the header fields of the original invoice.
--    Service role only.
-- Idempotent.
-- ============================================================================
BEGIN;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS source_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_source_key
  ON invoices(source_key) WHERE source_key IS NOT NULL;
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_kind_check;
ALTER TABLE invoices ADD CONSTRAINT invoices_kind_check
  CHECK (kind IN ('invoice', 'credit_note', 'supplementary_invoice'));
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_credit_note_reference_check;
ALTER TABLE invoices ADD CONSTRAINT invoices_credit_note_reference_check
  CHECK (kind = 'invoice' OR references_invoice_id IS NOT NULL);
-- ----------------------------------------------------------------------------
-- Immutability (20.6)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION invoices_block_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Issued invoices are immutable; issue a credit note or supplementary invoice instead'
    USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS invoices_immutable_row ON invoices;
CREATE TRIGGER invoices_immutable_row
  BEFORE UPDATE OR DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION invoices_block_modification();
DROP TRIGGER IF EXISTS invoices_immutable_truncate ON invoices;
CREATE TRIGGER invoices_immutable_truncate
  BEFORE TRUNCATE ON invoices
  FOR EACH STATEMENT EXECUTE FUNCTION invoices_block_modification();
-- ----------------------------------------------------------------------------
-- Credit notes / supplementary invoices (20.7)
-- ----------------------------------------------------------------------------
-- Returns {ok, invoice_id, number, already_issued} or {ok:false, code}.
-- Codes: INVALID_KIND, INVALID_AMOUNT, SOURCE_KEY_REQUIRED, BOOKING_NOT_FOUND,
-- NO_ORIGINAL_INVOICE (the booking has no issued invoice to reference).
CREATE OR REPLACE FUNCTION issue_adjustment_document_tx(
  p_booking_id   UUID,
  p_kind         TEXT,
  p_source_key   TEXT,
  p_amount_kobo  BIGINT,
  p_description  TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now       TIMESTAMPTZ := clock_timestamp();
  v_existing  invoices%ROWTYPE;
  v_original  invoices%ROWTYPE;
  v_signed    BIGINT;
  v_prefix    TEXT;
  v_number    TEXT;
  v_id        UUID;
  v_paid      BIGINT;
  v_refunded  BIGINT;
BEGIN
  IF p_kind NOT IN ('credit_note', 'supplementary_invoice') THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'INVALID_KIND');
  END IF;
  IF p_amount_kobo IS NULL OR p_amount_kobo <= 0 THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'INVALID_AMOUNT');
  END IF;
  IF p_source_key IS NULL OR btrim(p_source_key) = '' THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'SOURCE_KEY_REQUIRED');
  END IF;
  PERFORM 1 FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'BOOKING_NOT_FOUND');
  END IF;
  SELECT * INTO v_existing FROM invoices WHERE source_key = p_source_key;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', TRUE, 'invoice_id', v_existing.id,
                              'number', v_existing.number, 'already_issued', TRUE);
  END IF;
  SELECT * INTO v_original FROM invoices WHERE booking_id = p_booking_id AND kind = 'invoice';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'NO_ORIGINAL_INVOICE');
  END IF;
  v_signed := CASE WHEN p_kind = 'credit_note' THEN -p_amount_kobo ELSE p_amount_kobo END;
  v_prefix := CASE WHEN p_kind = 'credit_note' THEN 'CN' ELSE 'INV' END;
  v_number := v_prefix || '-' || to_char(v_now AT TIME ZONE 'Africa/Lagos', 'YYYY') || '-'
              || lpad(nextval('invoice_number_seq')::TEXT, 6, '0');
  SELECT COALESCE(SUM(amount_kobo), 0) INTO v_paid
    FROM payments
   WHERE booking_id = p_booking_id AND status IN ('success', 'partially_refunded', 'refunded');
  SELECT COALESCE(SUM(amount_kobo), 0) INTO v_refunded
    FROM refunds WHERE booking_id = p_booking_id AND status = 'completed';
  v_paid := v_paid - v_refunded;
  INSERT INTO invoices (booking_id, number, kind, references_invoice_id, source_key, data)
  VALUES (
    p_booking_id, v_number, p_kind, v_original.id, p_source_key,
    jsonb_build_object(
      'business_name',     v_original.data -> 'business_name',
      'business_address',  v_original.data -> 'business_address',
      'booking_reference', v_original.data -> 'booking_reference',
      'customer_name',     v_original.data -> 'customer_name',
      'vehicle',           v_original.data -> 'vehicle',
      'service_type',      v_original.data -> 'service_type',
      'pickup_at',         v_original.data -> 'pickup_at',
      'return_at',         v_original.data -> 'return_at',
      'currency',          COALESCE(v_original.data -> 'currency', '"NGN"'::jsonb),
      'original_invoice_number', v_original.number,
      'description',       COALESCE(NULLIF(btrim(p_description), ''),
                             CASE WHEN p_kind = 'credit_note' THEN 'Refund' ELSE 'Price adjustment' END),
      'line_items',        jsonb_build_array(jsonb_build_object(
                             'kind', p_kind,
                             'label', COALESCE(NULLIF(btrim(p_description), ''),
                               CASE WHEN p_kind = 'credit_note' THEN 'Refund' ELSE 'Price adjustment' END),
                             'amountKobo', v_signed)),
      'discount_kobo',     0,
      'loyalty_discount_kobo', 0,
      'tax_kobo',          0,
      'total_kobo',        v_signed,
      'amount_paid_kobo',  v_paid,
      'issued_at',         v_now
    )
  )
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', TRUE, 'invoice_id', v_id, 'number', v_number, 'already_issued', FALSE);
END;
$$;
COMMENT ON FUNCTION issue_adjustment_document_tx(UUID, TEXT, TEXT, BIGINT, TEXT)
  IS 'Idempotent per source_key: issue a credit note or supplementary invoice referencing the original invoice. Service role only.';
REVOKE ALL ON FUNCTION issue_adjustment_document_tx(UUID, TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION issue_adjustment_document_tx(UUID, TEXT, TEXT, BIGINT, TEXT) TO service_role;
COMMIT;
