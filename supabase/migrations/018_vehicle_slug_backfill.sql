-- ============================================================================
-- 018_vehicle_slug_backfill.sql
-- Backfill slugs for vehicles that existed before 007 (Requirements 5.7, 5.8)
--
-- 007 created vehicle_slugs and vehicles.current_slug but left both empty, and
-- the TypeScript backfillVehicleSlugs() helper is not run by any deployment
-- step. Without a slug, /vehicles/{id} returns 404 and /fleet/{slug} cannot
-- resolve for existing vehicles. This migration does the same work in SQL,
-- mirroring lib/utils/slugify.ts (lowercase, strip special characters, spaces
-- to hyphens, collapse hyphens, trim; collisions get -2, -3, ...).
--
-- Additive and idempotent: vehicles that already have a current slug are not
-- touched, existing slugs are never changed or reused, no row is deleted.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v RECORD;
  base_slug TEXT;
  candidate TEXT;
  n INTEGER;
  existing_slug TEXT;
BEGIN
  FOR v IN
    SELECT id, brand, model
    FROM vehicles
    WHERE current_slug IS NULL
    ORDER BY created_at, id
  LOOP
    -- A current slug row may already exist (e.g. written by the app helper
    -- before current_slug was updated): just link it.
    SELECT slug INTO existing_slug
    FROM vehicle_slugs
    WHERE vehicle_id = v.id AND is_current
    ORDER BY created_at, slug
    LIMIT 1;

    IF existing_slug IS NOT NULL THEN
      UPDATE vehicles SET current_slug = existing_slug WHERE id = v.id;
      CONTINUE;
    END IF;

    base_slug := lower(btrim(coalesce(v.brand, '') || ' ' || coalesce(v.model, '')));
    base_slug := regexp_replace(base_slug, '[^a-z0-9\s-]', '', 'g');
    base_slug := regexp_replace(base_slug, '\s+', '-', 'g');
    base_slug := regexp_replace(base_slug, '-+', '-', 'g');
    base_slug := regexp_replace(base_slug, '^-|-$', '', 'g');
    IF base_slug = '' THEN
      base_slug := 'vehicle';
    END IF;

    candidate := base_slug;
    n := 2;
    WHILE EXISTS (SELECT 1 FROM vehicle_slugs WHERE slug = candidate) LOOP
      candidate := base_slug || '-' || n;
      n := n + 1;
    END LOOP;

    INSERT INTO vehicle_slugs (slug, vehicle_id, is_current) VALUES (candidate, v.id, TRUE);
    -- Sync triggers on vehicles (updated_at) are intentionally left enabled;
    -- bumping updated_at on a one-off backfill is harmless.
    UPDATE vehicles SET current_slug = candidate WHERE id = v.id;
  END LOOP;
END;
$$;

COMMIT;
