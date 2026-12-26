-- 014_remove_stripe.sql
-- Stripe support was removed; Paystack is the primary provider.
-- Earlier migrations are not rewritten. This one migrates existing data and
-- tightens the provider CHECK constraints.
--
--  * Historical rows with provider = 'stripe' become 'unknown' (the original
--    gateway is not Paystack, so mapping them to 'paystack' would mislabel them).
--  * system_settings.enabled_payment_providers drops 'stripe' and falls back
--    to ["paystack"] when nothing else remains.

BEGIN;

-- 1. Data
UPDATE webhooks SET provider = 'unknown' WHERE provider = 'stripe';
UPDATE payments SET provider = 'unknown' WHERE provider = 'stripe';
UPDATE webhook_events SET provider = 'unknown' WHERE provider = 'stripe';

UPDATE bookings
SET guest_info = jsonb_set(guest_info, '{payment_provider}', '"unknown"'::jsonb)
WHERE guest_info->>'payment_provider' = 'stripe';

-- 2. Settings
UPDATE system_settings
SET value = COALESCE(
  (
    SELECT jsonb_agg(elem)
    FROM jsonb_array_elements(value) AS elem
    WHERE elem <> '"stripe"'::jsonb
  ),
  '[]'::jsonb
)
WHERE key = 'enabled_payment_providers'
  AND jsonb_typeof(value) = 'array'
  AND value @> '"stripe"'::jsonb;

UPDATE system_settings
SET value = '["paystack"]'::jsonb
WHERE key = 'enabled_payment_providers'
  AND (value IS NULL OR value = '[]'::jsonb);

-- 3. Constraints: drop any provider CHECK that still mentions stripe, then re-add.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conrelid::regclass AS tbl, c.conname
    FROM pg_constraint c
    WHERE c.contype = 'c'
      AND c.conrelid::regclass::text IN ('webhooks', 'payments', 'webhook_events')
      AND pg_get_constraintdef(c.oid) ILIKE '%stripe%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
  END LOOP;
END $$;

-- The payments / webhook_events CHECKs created in 011 do not mention stripe, so the
-- loop above leaves them in place under the same names. Drop them by name so the
-- re-add below cannot collide (and so webhook_events accepts 'unknown').
ALTER TABLE webhooks DROP CONSTRAINT IF EXISTS webhooks_provider_check;
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_provider_check;
ALTER TABLE webhook_events DROP CONSTRAINT IF EXISTS webhook_events_provider_check;

ALTER TABLE webhooks
  ADD CONSTRAINT webhooks_provider_check
  CHECK (provider IN ('paystack', 'flutterwave', 'unknown'));
ALTER TABLE payments
  ADD CONSTRAINT payments_provider_check
  CHECK (provider IN ('paystack', 'flutterwave', 'unknown'));
ALTER TABLE webhook_events
  ADD CONSTRAINT webhook_events_provider_check
  CHECK (provider IN ('paystack', 'flutterwave', 'unknown'));

COMMIT;