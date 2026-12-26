-- ============================================================================
-- 021_wikimedia_thumbnails.sql
-- premium-redesign task 14.6 (image regression found at checkpoint 13)
-- Requirements: 11.1, 11.2, 11.7, 12.2, 12.4, 13.8, 13.9, 13.12
--
-- 1. Rewrites vehicle_images.image_url rows that hold a Wikimedia Commons
--    ORIGINAL file URL to the standard 1280px thumbnail of the same file.
--    Wikimedia rate-limits (HTTP 429) or refuses server-side requests for
--    original files, which is how the Next image optimizer fetches them, so
--    every such image fell back to the brand placeholder. Thumbnails at a
--    standard width ($wgThumbnailSteps) are served normally.
--    The rewrite is the same as wikimediaThumbnailUrl() in
--    lib/images/resolver.ts (which also applies it at render time):
--      https://upload.wikimedia.org/wikipedia/commons/<a>/<ab>/<File>[?query][#frag]
--   -> https://upload.wikimedia.org/wikipedia/commons/thumb/<a>/<ab>/<File>/<name>
--      <name> = 1280px-<File>                 jpg, jpeg, png, gif, webp
--               1280px-<File>.png             svg
--               lossy-page1-1280px-<File>.jpg tif, tiff
--    Other formats (pdf, djvu, video, audio, ...), thumbnails, other hosts and
--    other wikis are left unchanged. Only rows whose file segment uses
--    URL-safe characters are rewritten, so the stored value is exactly what
--    the resolver produces; anything else is still rewritten by the resolver
--    at render time. Attribution (attribution.sourceUrl -> Commons file page)
--    is not touched.
--    uniq_vehicle_image_url (020): two originals of one vehicle can map to the
--    same thumbnail (e.g. the same file with and without a ?utm query), and a
--    vehicle can already hold the thumbnail of an original it also holds.
--    Each such group is merged into one row: the primary row if the group has
--    one, else the row already at the thumbnail URL, else the lowest
--    display_order. Its missing image_view/attribution are filled from the
--    merged rows, and the other rows are deleted. Primary flags are never
--    moved, so uniq_primary_image (020) still holds.
--
-- 2. Closes the gap in 020's price check: CHECK (is_sample OR price_per_day > 0)
--    passes for a live vehicle with a NULL rate (FALSE OR NULL is NULL, and a
--    CHECK only fails on FALSE). The new check requires a positive rate for
--    every live vehicle. A live vehicle that has no rate today cannot be priced
--    or booked, so it is returned to Sample_Vehicle status ("Rate on request",
--    not bookable), the change is written to audit_logs, and a NOTICE lists
--    the vehicle ids. Staff can confirm it again with a rate (task 10.4).
--    Live vehicles with a rate, and their bookings, are not touched.
--
-- Single transaction; additive; idempotent (a second run finds no originals
-- and no live NULL-rate vehicles, and re-creates the same check).
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Wikimedia originals -> standard thumbnails
-- ----------------------------------------------------------------------------
CREATE TEMP TABLE _wm_rewrite ON COMMIT DROP AS
SELECT x.id,
       x.vehicle_id,
       'https://upload.wikimedia.org/wikipedia/commons/thumb/'
         || x.m[1] || '/' || x.m[2] || '/' || x.m[3] || '/'
         || CASE lower(substring(x.m[3] FROM '\.([A-Za-z0-9]+)$'))
              WHEN 'jpg'  THEN '1280px-' || x.m[3]
              WHEN 'jpeg' THEN '1280px-' || x.m[3]
              WHEN 'png'  THEN '1280px-' || x.m[3]
              WHEN 'gif'  THEN '1280px-' || x.m[3]
              WHEN 'webp' THEN '1280px-' || x.m[3]
              WHEN 'svg'  THEN '1280px-' || x.m[3] || '.png'
              WHEN 'tif'  THEN 'lossy-page1-1280px-' || x.m[3] || '.jpg'
              WHEN 'tiff' THEN 'lossy-page1-1280px-' || x.m[3] || '.jpg'
            END AS new_url
FROM (
  SELECT vi.id,
         vi.vehicle_id,
         regexp_match(
           vi.image_url,
           '^https://upload\.wikimedia\.org/wikipedia/commons/([0-9a-f])/(\1[0-9a-f])/([A-Za-z0-9._~!$&''()*+,;=:@%-]+)(?:[?#].*)?$'
         ) AS m
  FROM vehicle_images vi
) x
WHERE x.m IS NOT NULL
  AND lower(substring(x.m[3] FROM '\.([A-Za-z0-9]+)$'))
      IN ('jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'tif', 'tiff');

-- Every row whose final URL is one of the rewrite targets, ranked per
-- (vehicle, final URL); rank 1 is kept.
CREATE TEMP TABLE _wm_group ON COMMIT DROP AS
SELECT vi.id,
       vi.vehicle_id,
       COALESCE(rw.new_url, vi.image_url) AS target_url,
       vi.image_view,
       vi.attribution,
       ROW_NUMBER() OVER (
         PARTITION BY vi.vehicle_id, COALESCE(rw.new_url, vi.image_url)
         ORDER BY vi.is_primary DESC, (rw.id IS NULL) DESC, vi.display_order, vi.created_at, vi.id
       ) AS rn
FROM vehicle_images vi
LEFT JOIN _wm_rewrite rw ON rw.id = vi.id
WHERE (vi.vehicle_id, COALESCE(rw.new_url, vi.image_url)) IN (
  SELECT vehicle_id, new_url FROM _wm_rewrite
);

-- Kept rows inherit a missing view/attribution from the rows merged into them.
UPDATE vehicle_images vi
SET image_view = COALESCE(vi.image_view, (
      SELECT d.image_view FROM _wm_group d
      WHERE d.vehicle_id = k.vehicle_id AND d.target_url = k.target_url
        AND d.rn > 1 AND d.image_view IS NOT NULL
      ORDER BY d.rn LIMIT 1)),
    attribution = COALESCE(vi.attribution, (
      SELECT d.attribution FROM _wm_group d
      WHERE d.vehicle_id = k.vehicle_id AND d.target_url = k.target_url
        AND d.rn > 1 AND d.attribution IS NOT NULL
      ORDER BY d.rn LIMIT 1))
FROM _wm_group k
WHERE vi.id = k.id
  AND k.rn = 1
  AND (vi.image_view IS NULL OR vi.attribution IS NULL)
  AND EXISTS (
    SELECT 1 FROM _wm_group d
    WHERE d.vehicle_id = k.vehicle_id AND d.target_url = k.target_url AND d.rn > 1
  );

DELETE FROM vehicle_images vi
USING _wm_group g
WHERE vi.id = g.id AND g.rn > 1;

UPDATE vehicle_images vi
SET image_url = rw.new_url
FROM _wm_rewrite rw
WHERE vi.id = rw.id
  AND vi.image_url IS DISTINCT FROM rw.new_url;

-- ----------------------------------------------------------------------------
-- 2. Price check: every live vehicle needs a positive daily rate
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_ids UUID[];
BEGIN
  SELECT array_agg(id ORDER BY id) INTO v_ids
  FROM vehicles
  WHERE NOT is_sample AND price_per_day IS NULL;

  IF v_ids IS NOT NULL THEN
    UPDATE vehicles SET is_sample = TRUE WHERE id = ANY (v_ids);

    INSERT INTO audit_logs (actor_id, actor_roles, action_type, resource_type, resource_id, changes)
    SELECT NULL, '["system"]'::jsonb, 'update', 'vehicles', id::text,
           jsonb_build_object(
             'isSample', jsonb_build_object('old', FALSE, 'new', TRUE),
             'reason', 'Migration 021: live vehicle had no daily rate; returned to sample listing (Rate on request)'
           )
    FROM unnest(v_ids) AS id;

    RAISE NOTICE '021: % live vehicle(s) without a daily rate returned to sample listing: %',
      array_length(v_ids, 1), v_ids;
  END IF;
END $$;

-- Drop the 020 check (vehicles_price_chk) and any other CHECK on price_per_day
-- (e.g. 001's vehicles_price_per_day_check if 020 ran under another name).
DO $$
DECLARE c RECORD;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.vehicles'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%price_per_day%'
  LOOP
    EXECUTE format('ALTER TABLE vehicles DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE vehicles ADD CONSTRAINT vehicles_price_chk
  CHECK (is_sample OR (price_per_day IS NOT NULL AND price_per_day > 0));

COMMIT;
