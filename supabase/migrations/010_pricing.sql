-- ============================================================================
-- 010_pricing.sql
-- Pricing rules, discount codes and discount code reservations
-- Requirements: 12.1, 13.3, 13.4, 14.1, 14.2 (platform-foundation task 14.1)
--
--  * pricing_rules: versioned. Every logical rule has a stable rule_key; each
--    edit inserts a new row with version + 1 and marks the previous row
--    inactive with superseded_by pointing at the new row, so earlier versions
--    stay readable (13.4) and price snapshots can cite (id, version) (13.1).
--    A version's pricing fields are immutable; only is_active and
--    superseded_by may change on an existing row. Rows cannot be deleted.
--    The audit rows (13.3) are written by the server actions.
--  * discount_codes: code is CITEXT UNIQUE (case-insensitive, 14.2) with the
--    14.1 limits. used_count is maintained by the booking RPCs (task 14.x) with
--    an atomic conditional UPDATE; the CHECK keeps it within total_limit.
--  * discount_code_reservations: one use per booking (UNIQUE booking_id, which
--    also enforces at most one code per booking); released = TRUE returns the
--    use.
--  * Adds the foreign key bookings.discount_code_id -> discount_codes(id) that
--    008 deferred.
--
-- Money is integer kobo. Percentages are stored as numeric percent (e.g. 7.5).
-- The legacy seasonal_pricing table (001) is left untouched.
-- RLS: all three tables are enabled. Writes require pricing.manage or
-- promotions.manage. The server pricing engine and booking RPCs use the
-- service role. Idempotent.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS citext;

-- ----------------------------------------------------------------------------
-- 1. pricing_rules (versioned)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pricing_rules (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key         UUID NOT NULL DEFAULT gen_random_uuid(),
  version          INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  scope            TEXT NOT NULL CHECK (scope IN ('global', 'category', 'vehicle')),
  vehicle_id       UUID REFERENCES vehicles(id) ON DELETE RESTRICT,
  category_id      UUID REFERENCES vehicle_categories(id) ON DELETE RESTRICT,
  service_type     TEXT,
  unit             TEXT NOT NULL CHECK (unit IN ('hour', 'day', 'week', 'month', 'fixed_transfer')),
  segment          TEXT NOT NULL DEFAULT 'base' CHECK (segment IN ('base', 'seasonal', 'weekend', 'peak')),
  -- base rules: the rate. Other segments: a fixed per-unit surcharge (kobo).
  amount_kobo      BIGINT CHECK (amount_kobo IS NULL OR amount_kobo >= 0),
  -- non-base segments: percentage adjustment per unit (may be negative for discounts).
  adjustment_percent NUMERIC(6, 2) CHECK (adjustment_percent IS NULL OR adjustment_percent > -100),
  date_range       DATERANGE,
  day_of_week      SMALLINT[] CHECK (day_of_week IS NULL OR day_of_week <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::SMALLINT[]),
  priority         INTEGER NOT NULL DEFAULT 0,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  superseded_by    UUID REFERENCES pricing_rules(id) ON DELETE RESTRICT,
  created_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT pricing_rules_version_unique UNIQUE (rule_key, version),
  CONSTRAINT pricing_rules_scope_target_check CHECK (
    (scope = 'global'   AND vehicle_id IS NULL     AND category_id IS NULL) OR
    (scope = 'category' AND vehicle_id IS NULL     AND category_id IS NOT NULL) OR
    (scope = 'vehicle'  AND vehicle_id IS NOT NULL AND category_id IS NULL)
  ),
  CONSTRAINT pricing_rules_amount_check CHECK (
    (segment = 'base' AND amount_kobo IS NOT NULL AND adjustment_percent IS NULL) OR
    (segment <> 'base' AND (amount_kobo IS NOT NULL) <> (adjustment_percent IS NOT NULL))
  ),
  CONSTRAINT pricing_rules_segment_period_check CHECK (
    segment = 'base' OR date_range IS NOT NULL OR day_of_week IS NOT NULL
  ),
  CONSTRAINT pricing_rules_date_range_check CHECK (date_range IS NULL OR NOT isempty(date_range)),
  CONSTRAINT pricing_rules_superseded_inactive_check CHECK (superseded_by IS NULL OR is_active = FALSE)
);

-- At most one active version per logical rule.
CREATE UNIQUE INDEX IF NOT EXISTS idx_pricing_rules_one_active_version
  ON pricing_rules(rule_key) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_pricing_rules_lookup
  ON pricing_rules(scope, vehicle_id, category_id, service_type, unit, segment)
  WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_pricing_rules_vehicle ON pricing_rules(vehicle_id) WHERE vehicle_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pricing_rules_category ON pricing_rules(category_id) WHERE category_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pricing_rules_rule_key ON pricing_rules(rule_key, version);

DROP TRIGGER IF EXISTS update_pricing_rules_updated_at ON pricing_rules;
CREATE TRIGGER update_pricing_rules_updated_at
  BEFORE UPDATE ON pricing_rules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- A version's pricing fields never change; only activation state and the
-- supersede pointer may be updated. Versions are never deleted.
CREATE OR REPLACE FUNCTION pricing_rules_guard_versions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'pricing_rules versions cannot be deleted; deactivate the rule instead'
      USING ERRCODE = '42501';
  END IF;

  IF (to_jsonb(NEW) - 'is_active' - 'superseded_by' - 'updated_at')
     IS DISTINCT FROM
     (to_jsonb(OLD) - 'is_active' - 'superseded_by' - 'updated_at') THEN
    RAISE EXCEPTION 'pricing_rules versions are immutable; insert a new version instead'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pricing_rules_guard_update ON pricing_rules;
CREATE TRIGGER pricing_rules_guard_update
  BEFORE UPDATE ON pricing_rules
  FOR EACH ROW EXECUTE FUNCTION pricing_rules_guard_versions();

DROP TRIGGER IF EXISTS pricing_rules_guard_delete ON pricing_rules;
CREATE TRIGGER pricing_rules_guard_delete
  BEFORE DELETE ON pricing_rules
  FOR EACH ROW EXECUTE FUNCTION pricing_rules_guard_versions();

ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pricing_rules_select_manage" ON pricing_rules;
CREATE POLICY "pricing_rules_select_manage" ON pricing_rules FOR SELECT
  USING (auth_has_permission('pricing.manage'));
DROP POLICY IF EXISTS "pricing_rules_insert_manage" ON pricing_rules;
CREATE POLICY "pricing_rules_insert_manage" ON pricing_rules FOR INSERT
  WITH CHECK (auth_has_permission('pricing.manage'));
DROP POLICY IF EXISTS "pricing_rules_update_manage" ON pricing_rules;
CREATE POLICY "pricing_rules_update_manage" ON pricing_rules FOR UPDATE
  USING (auth_has_permission('pricing.manage'))
  WITH CHECK (auth_has_permission('pricing.manage'));
-- No DELETE policy: versions are kept.

-- ----------------------------------------------------------------------------
-- 2. discount_codes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS discount_codes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code              CITEXT NOT NULL UNIQUE,
  type              TEXT NOT NULL CHECK (type IN ('percentage', 'fixed')),
  -- percentage: 0 < value <= 100. fixed: whole kobo > 0.
  value             NUMERIC(12, 2) NOT NULL,
  valid_from        TIMESTAMPTZ,
  valid_to          TIMESTAMPTZ,
  min_subtotal_kobo BIGINT NOT NULL DEFAULT 0 CHECK (min_subtotal_kobo >= 0),
  max_discount_kobo BIGINT CHECK (max_discount_kobo IS NULL OR max_discount_kobo > 0),
  total_limit       INTEGER CHECK (total_limit IS NULL OR total_limit > 0),
  per_customer_limit INTEGER CHECK (per_customer_limit IS NULL OR per_customer_limit > 0),
  -- {"service_types": [...], "category_ids": [...]}; missing/empty key = no restriction.
  applies_to        JSONB NOT NULL DEFAULT '{}'::jsonb,
  used_count        INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_by        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT discount_codes_code_format_check CHECK (code::TEXT ~ '^[A-Za-z0-9_-]{3,40}$'),
  CONSTRAINT discount_codes_value_check CHECK (
    (type = 'percentage' AND value > 0 AND value <= 100) OR
    (type = 'fixed' AND value > 0 AND value = trunc(value))
  ),
  CONSTRAINT discount_codes_validity_check CHECK (
    valid_from IS NULL OR valid_to IS NULL OR valid_to > valid_from
  ),
  CONSTRAINT discount_codes_applies_to_check CHECK (jsonb_typeof(applies_to) = 'object'),
  CONSTRAINT discount_codes_used_within_limit_check CHECK (
    total_limit IS NULL OR used_count <= total_limit
  )
);

CREATE INDEX IF NOT EXISTS idx_discount_codes_active ON discount_codes(is_active) WHERE is_active;

DROP TRIGGER IF EXISTS update_discount_codes_updated_at ON discount_codes;
CREATE TRIGGER update_discount_codes_updated_at
  BEFORE UPDATE ON discount_codes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE discount_codes ENABLE ROW LEVEL SECURITY;

-- Codes are never readable by customers; validation runs server-side.
DROP POLICY IF EXISTS "discount_codes_select_manage" ON discount_codes;
CREATE POLICY "discount_codes_select_manage" ON discount_codes FOR SELECT
  USING (auth_has_permission('promotions.manage'));
DROP POLICY IF EXISTS "discount_codes_insert_manage" ON discount_codes;
CREATE POLICY "discount_codes_insert_manage" ON discount_codes FOR INSERT
  WITH CHECK (auth_has_permission('promotions.manage'));
DROP POLICY IF EXISTS "discount_codes_update_manage" ON discount_codes;
CREATE POLICY "discount_codes_update_manage" ON discount_codes FOR UPDATE
  USING (auth_has_permission('promotions.manage'))
  WITH CHECK (auth_has_permission('promotions.manage'));
DROP POLICY IF EXISTS "discount_codes_delete_manage" ON discount_codes;
CREATE POLICY "discount_codes_delete_manage" ON discount_codes FOR DELETE
  USING (auth_has_permission('promotions.manage'));

-- ----------------------------------------------------------------------------
-- 3. discount_code_reservations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS discount_code_reservations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id     UUID NOT NULL REFERENCES discount_codes(id) ON DELETE RESTRICT,
  booking_id  UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  released    BOOLEAN NOT NULL DEFAULT FALSE,
  released_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- One code per booking (14.8) and one reservation row per booking.
  CONSTRAINT discount_code_reservations_booking_unique UNIQUE (booking_id),
  CONSTRAINT discount_code_reservations_released_check CHECK (released OR released_at IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_discount_code_reservations_code
  ON discount_code_reservations(code_id) WHERE NOT released;
CREATE INDEX IF NOT EXISTS idx_discount_code_reservations_customer
  ON discount_code_reservations(code_id, customer_id) WHERE NOT released AND customer_id IS NOT NULL;

ALTER TABLE discount_code_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "discount_code_reservations_select_own" ON discount_code_reservations;
CREATE POLICY "discount_code_reservations_select_own" ON discount_code_reservations FOR SELECT
  USING (customer_id = auth.uid());
DROP POLICY IF EXISTS "discount_code_reservations_select_manage" ON discount_code_reservations;
CREATE POLICY "discount_code_reservations_select_manage" ON discount_code_reservations FOR SELECT
  USING (auth_has_permission('promotions.manage'));
-- Writes happen only inside the booking RPCs (service role / SECURITY DEFINER),
-- so there are no INSERT/UPDATE/DELETE policies for user sessions.

-- ----------------------------------------------------------------------------
-- 4. bookings.discount_code_id foreign key (deferred from 008)
-- ----------------------------------------------------------------------------
UPDATE bookings SET discount_code_id = NULL
WHERE discount_code_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM discount_codes d WHERE d.id = bookings.discount_code_id);

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_discount_code_id_fkey;
ALTER TABLE bookings ADD CONSTRAINT bookings_discount_code_id_fkey
  FOREIGN KEY (discount_code_id) REFERENCES discount_codes(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_bookings_discount_code_id
  ON bookings(discount_code_id) WHERE discount_code_id IS NOT NULL;

COMMIT;
