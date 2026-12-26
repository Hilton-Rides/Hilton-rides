-- 011_payments.sql
-- payments, refunds, invoices, webhook_events (platform-foundation task 17.1)
-- Requirements: 15.1, 15.2, 17.4
--
--  * payments: one row per payment attempt. reference is UNIQUE and is what the
--    provider echoes back, so webhook and callback paths resolve to the same
--    row (15.1, 15.2). Money is integer kobo.
--  * refunds: refund requests against a payment, with requester / approver.
--  * invoices: number is UNIQUE. kind 'credit_note' rows point at the invoice
--    they correct through references_invoice_id; issued invoices are never
--    edited.
--  * webhook_events: event_key is UNIQUE so a redelivered provider event is
--    detected by the insert failing (17.4). Replaces loose use of the legacy
--    `webhooks` table, which is left untouched.
--  * Backfill: every bookings.guest_info->>'payment_reference' becomes a
--    payments row. guest_info is not modified, so the migration is additive
--    and re-runnable (ON CONFLICT DO NOTHING on reference).
--
-- RLS: enabled on all four tables. Staff read through payments.view,
-- refunds.view and invoices.view. Customers may read only the payments and
-- invoices of their own bookings. There are no INSERT/UPDATE/DELETE policies:
-- every write comes from the service role (payment service, webhooks, RPCs).
-- Idempotent.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id       UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  provider         TEXT NOT NULL CHECK (provider IN ('paystack', 'flutterwave', 'unknown')),
  reference        TEXT NOT NULL,
  amount_kobo      BIGINT NOT NULL CHECK (amount_kobo >= 0),
  currency         TEXT NOT NULL DEFAULT 'NGN' CHECK (currency ~ '^[A-Z]{3}$'),
  purpose          TEXT NOT NULL DEFAULT 'full'
                   CHECK (purpose IN ('full', 'deposit', 'balance', 'adjustment')),
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'success', 'failed', 'abandoned',
                                     'amount_mismatch', 'refunded', 'partially_refunded')),
  provider_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT payments_reference_unique UNIQUE (reference)
);

CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

DROP TRIGGER IF EXISTS update_payments_updated_at ON payments;
CREATE TRIGGER update_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payments_select_staff" ON payments;
CREATE POLICY "payments_select_staff" ON payments FOR SELECT
  USING (auth_has_permission('payments.view'));

DROP POLICY IF EXISTS "payments_select_own" ON payments;
CREATE POLICY "payments_select_own" ON payments FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.id = payments.booking_id AND b.customer_id = auth.uid()
  ));

-- ----------------------------------------------------------------------------
-- 2. refunds
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refunds (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id          UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  payment_id          UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  amount_kobo         BIGINT NOT NULL CHECK (amount_kobo > 0),
  reason              TEXT,
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'approved', 'processing', 'completed', 'failed', 'rejected')),
  provider_refund_ref TEXT,
  requested_by        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refunds_booking_id ON refunds(booking_id);
CREATE INDEX IF NOT EXISTS idx_refunds_payment_id ON refunds(payment_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_provider_ref
  ON refunds(provider_refund_ref) WHERE provider_refund_ref IS NOT NULL;

ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "refunds_select_staff" ON refunds;
CREATE POLICY "refunds_select_staff" ON refunds FOR SELECT
  USING (auth_has_permission('refunds.view'));

-- ----------------------------------------------------------------------------
-- 3. invoices
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id            UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  number                TEXT NOT NULL,
  kind                  TEXT NOT NULL DEFAULT 'invoice' CHECK (kind IN ('invoice', 'credit_note')),
  references_invoice_id UUID REFERENCES invoices(id) ON DELETE RESTRICT,
  data                  JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT invoices_number_unique UNIQUE (number),
  CONSTRAINT invoices_credit_note_reference_check CHECK (
    kind <> 'credit_note' OR references_invoice_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_invoices_booking_id ON invoices(booking_id);
CREATE INDEX IF NOT EXISTS idx_invoices_references ON invoices(references_invoice_id)
  WHERE references_invoice_id IS NOT NULL;

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoices_select_staff" ON invoices;
CREATE POLICY "invoices_select_staff" ON invoices FOR SELECT
  USING (auth_has_permission('invoices.view'));

DROP POLICY IF EXISTS "invoices_select_own" ON invoices;
CREATE POLICY "invoices_select_own" ON invoices FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.id = invoices.booking_id AND b.customer_id = auth.uid()
  ));

-- ----------------------------------------------------------------------------
-- 4. webhook_events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhook_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider   TEXT NOT NULL CHECK (provider IN ('paystack', 'flutterwave')),
  event_key  TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference  TEXT,
  processed  BOOLEAN NOT NULL DEFAULT FALSE,
  payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT webhook_events_event_key_unique UNIQUE (event_key)
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_reference ON webhook_events(reference)
  WHERE reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_webhook_events_unprocessed ON webhook_events(created_at)
  WHERE NOT processed;

ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "webhook_events_select_staff" ON webhook_events;
CREATE POLICY "webhook_events_select_staff" ON webhook_events FOR SELECT
  USING (auth_has_permission('payments.view'));

-- ----------------------------------------------------------------------------
-- 5. Backfill from bookings.guest_info->>'payment_reference'
--    Amount: the part of the booking that was payable at initialisation
--    (total minus outstanding balance for deposit plans), in kobo. Status
--    follows the booking: paid states map to success, cancelled to abandoned,
--    anything else stays pending. guest_info is left as is.
-- ----------------------------------------------------------------------------
INSERT INTO payments (booking_id, provider, reference, amount_kobo, currency, purpose, status, provider_payload, created_at)
SELECT
  b.id,
  CASE WHEN b.guest_info->>'payment_provider' IN ('paystack', 'flutterwave')
       THEN b.guest_info->>'payment_provider' ELSE 'unknown' END,
  b.guest_info->>'payment_reference',
  GREATEST(ROUND((b.total_amount - COALESCE(b.outstanding_amount, 0)) * 100), 0)::BIGINT,
  'NGN',
  CASE WHEN b.payment_plan = 'deposit_payment' THEN 'deposit' ELSE 'full' END,
  CASE
    WHEN b.status IN ('confirmed', 'assigned', 'active', 'in_progress', 'completed') THEN 'success'
    WHEN b.status = 'cancelled' THEN 'abandoned'
    ELSE 'pending'
  END,
  jsonb_build_object('migrated_from', 'guest_info'),
  b.created_at
FROM bookings b
WHERE NULLIF(b.guest_info->>'payment_reference', '') IS NOT NULL
ON CONFLICT (reference) DO NOTHING;

COMMIT;
