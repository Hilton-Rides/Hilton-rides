-- ============================================================================
-- 009_system_settings.sql
-- Configurable operational settings (platform-foundation Requirement 22, task 13)
--
--  * system_settings(key PK, value jsonb, updated_by, updated_at), seeded with
--    the Requirement 22.1 keys and defaults.
--  * RLS: only holders of settings.manage may read or update through a user
--    session. Server code that needs settings for everyone (booking creation,
--    pricing) reads them with the service-role client. No INSERT/DELETE
--    policies: the key set is fixed by this migration.
--  * Range validation lives in lib/settings/definitions.ts (the single source
--    of the allowed ranges) and runs before every write; it returns the range
--    in the message (Requirement 22.3). The audit row (22.4) is written by the
--    settings server action.
--  * Existing bookings are unaffected: price snapshots are immutable (008) and
--    settings are read at booking-creation time (Requirement 22.5).
--
-- Defaults reuse the 008 backfill times: pickup 09:00, return 18:00 in
-- Africa/Lagos. Money amounts are in kobo. Idempotent.
-- ============================================================================
CREATE TABLE IF NOT EXISTS system_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
DROP TRIGGER IF EXISTS update_system_settings_updated_at ON system_settings;
CREATE TRIGGER update_system_settings_updated_at
  BEFORE UPDATE ON system_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "system_settings_select_manage" ON system_settings;
CREATE POLICY "system_settings_select_manage" ON system_settings FOR SELECT
  USING (auth_has_permission('settings.manage'));
DROP POLICY IF EXISTS "system_settings_update_manage" ON system_settings;
CREATE POLICY "system_settings_update_manage" ON system_settings FOR UPDATE
  USING (auth_has_permission('settings.manage'))
  WITH CHECK (auth_has_permission('settings.manage'));
INSERT INTO system_settings (key, value) VALUES
  ('buffer_minutes',            '60'::jsonb),
  ('hold_duration_minutes',     '30'::jsonb),
  ('payment_window_minutes',    '60'::jsonb),
  ('min_lead_time_minutes',     '120'::jsonb),
  ('max_rental_days',           '30'::jsonb),
  ('min_hourly_hours',          '4'::jsonb),
  ('grace_minutes',             '60'::jsonb),
  ('default_pickup_time',       '"09:00"'::jsonb),
  ('default_return_time',       '"18:00"'::jsonb),
  ('tax_rate_percent',          '7.5'::jsonb),
  ('default_security_deposit',  '0'::jsonb),
  ('payment_plan',              '"full"'::jsonb),
  ('deposit_percentage',        '30'::jsonb),
  ('enabled_payment_providers', '["paystack"]'::jsonb),
  ('guest_checkout_enabled',    'false'::jsonb),
  ('business_legal_name',       '"Hilton Rides"'::jsonb),
  ('business_address',          '""'::jsonb)
ON CONFLICT (key) DO NOTHING;
