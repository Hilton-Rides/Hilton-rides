-- ============================================================================
-- 006_audit.sql
-- Audit logging (platform-foundation Requirement 4, task 6.2)
--
--  * Renames activity_logs -> audit_logs (no compatibility view: app code and
--    types are updated in the same change) and widens it to the shape written
--    by lib/audit/audit-logger.ts.
--  * Makes audit rows immutable for every role, including service_role:
--    no UPDATE/DELETE policies (explicit deny), privilege revokes, and
--    BEFORE UPDATE/DELETE/TRUNCATE triggers that raise.
--  * Records booking status and payment status changes, including
--    system-initiated ones (webhooks, Hold_Manager), via triggers.
--
-- DESIGN CHOICE (status history): booking_status_history is created in
-- migration 008 and `payments` in 011, neither exists yet. The triggers
-- therefore write to audit_logs directly (action_type update/cancel/refund,
-- resource_type 'booking' | 'payment', changes {"status":{"old","new"}}),
-- which satisfies Requirement 4.2 now. The booking trigger is attached
-- immediately; the payment trigger is attached here only if a `payments`
-- table with a `status` column already exists, and migration 011 must call
-- audit_attach_status_trigger('payments', 'payment') after creating it.
-- Note: a triggered row is written in addition to any row the app-level
-- logger writes for the same action; the two records are complementary.
--
-- Residual risk: a database superuser/table owner can still disable triggers
-- or drop them. Application roles (anon, authenticated, service_role) cannot.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Rename and widen activity_logs -> audit_logs
-- ----------------------------------------------------------------------------

DO $$
BEGIN
  IF to_regclass('public.activity_logs') IS NOT NULL
     AND to_regclass('public.audit_logs') IS NULL THEN
    ALTER TABLE activity_logs RENAME TO audit_logs;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'audit_logs'
               AND column_name = 'admin_id') THEN
    ALTER TABLE audit_logs RENAME COLUMN admin_id TO actor_id;
  END IF;
END $$;

-- Audit rows must outlive profiles: drop the cascading FK to profiles and
-- allow NULL actor for system-initiated changes.
ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS activity_logs_admin_id_fkey;
ALTER TABLE audit_logs ALTER COLUMN actor_id DROP NOT NULL;

-- resource_id becomes TEXT (not every resource is keyed by UUID).
ALTER TABLE audit_logs ALTER COLUMN resource_id TYPE TEXT USING resource_id::text;

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS actor_roles JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Backfill actor_roles for pre-existing rows (before immutability applies).
UPDATE audit_logs al
SET actor_roles = COALESCE((
  SELECT jsonb_agg(r.name ORDER BY r.name)
  FROM user_roles ur JOIN roles r ON r.id = ur.role_id
  WHERE ur.user_id = al.actor_id
), '[]'::jsonb)
WHERE al.actor_roles = '[]'::jsonb AND al.actor_id IS NOT NULL;

-- Widen the action_type set.
DO $$
DECLARE c RECORD;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.audit_logs'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%action_type%'
  LOOP
    EXECUTE format('ALTER TABLE audit_logs DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_action_type_check
  CHECK (action_type IN
    ('create', 'update', 'delete', 'approve', 'cancel', 'assign', 'revoke', 'refund'));

-- Rename indexes and add a filter index for the viewer (actor/action/date).
ALTER INDEX IF EXISTS idx_activity_logs_admin_id RENAME TO idx_audit_logs_actor_id;
ALTER INDEX IF EXISTS idx_activity_logs_resource RENAME TO idx_audit_logs_resource;
ALTER INDEX IF EXISTS idx_activity_logs_created_at RENAME TO idx_audit_logs_created_at;
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON audit_logs(action_type);

-- ----------------------------------------------------------------------------
-- 2. Immutability: policies, privileges, triggers
-- ----------------------------------------------------------------------------

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_logs_select_staff" ON audit_logs;
DROP POLICY IF EXISTS "activity_logs_insert_staff" ON audit_logs;
DROP POLICY IF EXISTS "audit_logs_select_staff" ON audit_logs;
DROP POLICY IF EXISTS "audit_logs_insert_staff" ON audit_logs;
DROP POLICY IF EXISTS "audit_logs_no_update" ON audit_logs;
DROP POLICY IF EXISTS "audit_logs_no_delete" ON audit_logs;

CREATE POLICY "audit_logs_select_staff" ON audit_logs FOR SELECT
  USING (auth_has_permission('audit.view'));

-- Staff sessions may append entries attributed to themselves. The service
-- role bypasses RLS and may append any entry (e.g. system actions).
CREATE POLICY "audit_logs_insert_staff" ON audit_logs FOR INSERT
  WITH CHECK (auth_is_staff() AND actor_id = auth.uid());

-- Explicit deny for UPDATE/DELETE (defence in depth; RLS default is deny).
CREATE POLICY "audit_logs_no_update" ON audit_logs FOR UPDATE
  USING (false) WITH CHECK (false);
CREATE POLICY "audit_logs_no_delete" ON audit_logs FOR DELETE
  USING (false);

REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM PUBLIC, anon, authenticated, service_role;

-- Triggers fire for every role, including service_role (which bypasses RLS).
CREATE OR REPLACE FUNCTION audit_logs_block_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS audit_logs_no_update_delete ON audit_logs;
CREATE TRIGGER audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();

DROP TRIGGER IF EXISTS audit_logs_no_truncate ON audit_logs;
CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_block_mutation();

-- ----------------------------------------------------------------------------
-- 3. Booking / payment status history triggers (write to audit_logs)
-- ----------------------------------------------------------------------------

-- Generic trigger function. TG_ARGV[0] = resource_type label, TG_ARGV[1] =
-- status column name (default 'status'). Runs as owner so session users
-- without direct INSERT rights still produce the record. actor_id is the
-- session user when present; webhooks/cron (service role, no auth.uid())
-- are recorded with a NULL actor and the pseudo-role 'system'.
CREATE OR REPLACE FUNCTION audit_record_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_col      TEXT := COALESCE(TG_ARGV[1], 'status');
  v_old      TEXT := to_jsonb(OLD) ->> v_col;
  v_new      TEXT := to_jsonb(NEW) ->> v_col;
  v_actor    UUID := auth.uid();
  v_roles    JSONB;
  v_action   TEXT;
BEGIN
  IF v_old IS NOT DISTINCT FROM v_new THEN
    RETURN NEW;
  END IF;

  IF v_actor IS NULL THEN
    v_roles := '["system"]'::jsonb;
  ELSE
    SELECT COALESCE(jsonb_agg(r.name ORDER BY r.name), '[]'::jsonb) INTO v_roles
    FROM user_roles ur JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = v_actor;
  END IF;

  v_action := CASE
    WHEN lower(v_new) IN ('cancelled', 'canceled') THEN 'cancel'
    WHEN lower(v_new) IN ('refunded', 'partially_refunded') THEN 'refund'
    ELSE 'update'
  END;

  INSERT INTO audit_logs (actor_id, actor_roles, action_type, resource_type, resource_id, changes)
  VALUES (
    v_actor,
    v_roles,
    v_action,
    TG_ARGV[0],
    to_jsonb(NEW) ->> 'id',
    jsonb_build_object(v_col, jsonb_build_object('old', v_old, 'new', v_new))
  );
  RETURN NEW;
END;
$$;

-- Attach the trigger to a table that has an `id` and a `status` column.
-- Idempotent; returns without error if the table does not exist yet.
CREATE OR REPLACE FUNCTION audit_attach_status_trigger(
  p_table TEXT,
  p_resource_type TEXT,
  p_status_column TEXT DEFAULT 'status'
) RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF to_regclass(format('public.%I', p_table)) IS NULL THEN
    RAISE NOTICE 'audit_attach_status_trigger: table % does not exist, skipped', p_table;
    RETURN;
  END IF;
  EXECUTE format('DROP TRIGGER IF EXISTS audit_status_change ON public.%I', p_table);
  EXECUTE format(
    'CREATE TRIGGER audit_status_change AFTER UPDATE OF %I ON public.%I '
    'FOR EACH ROW EXECUTE FUNCTION audit_record_status_change(%L, %L)',
    p_status_column, p_table, p_resource_type, p_status_column
  );
END;
$$;

REVOKE ALL ON FUNCTION audit_attach_status_trigger(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

SELECT audit_attach_status_trigger('bookings', 'booking');

-- Payments table arrives in 011; attach now only if it already exists.
DO $$
BEGIN
  IF to_regclass('public.payments') IS NOT NULL THEN
    PERFORM audit_attach_status_trigger('payments', 'payment');
  END IF;
END $$;
