-- ============================================================================
-- 020_fleet_redesign.sql
-- Premium redesign data layer (premium-redesign task 4.2)
-- Requirements: 11.7, 12.1, 12.2, 12.4, 13.1, 13.5, 13.7, 13.8, 16.3, 18.4, 18.5, 19.9
--
--  * vehicles: is_sample, spec_sources, sample_key (UNIQUE). The price check is
--    gated on is_sample so Sample_Vehicles may have no rate ("Rate on request").
--    price_per_day loses NOT NULL for that reason; live vehicles still need
--    price_per_day > 0 (a NULL price fails the gated check for non-samples).
--  * vehicle_images: image_view, attribution; one primary image per vehicle;
--    no duplicate image_url per vehicle.
--  * vehicle_categories: Bus.
--  * vehicle_favourites: owner-only RLS.
--  * system_settings: self_drive_enabled (default true).
--
-- Single idempotent transaction. No pre-existing vehicle or booking row is removed or changed.
-- The only row-level cleanup is what the two unique indexes require: extra
-- primary flags are cleared (keeping the lowest display_order / oldest row)
-- and exact duplicate (vehicle_id, image_url) image rows are removed.
-- Section 7 repairs legacy image rows; section 8 seeds the sample catalogue.
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. vehicles: sample columns and price check gated on is_sample
-- ----------------------------------------------------------------------------
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS is_sample    BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS spec_sources JSONB   NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS sample_key   TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS vehicles_sample_key_key ON vehicles(sample_key);

ALTER TABLE vehicles ALTER COLUMN price_per_day DROP NOT NULL;
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_price_per_day_check;
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_price_chk;
ALTER TABLE vehicles ADD CONSTRAINT vehicles_price_chk
  CHECK (is_sample OR price_per_day > 0);

-- ----------------------------------------------------------------------------
-- 2. vehicle_images: view, attribution, uniqueness
-- ----------------------------------------------------------------------------
ALTER TABLE vehicle_images ADD COLUMN IF NOT EXISTS image_view  TEXT;
ALTER TABLE vehicle_images ADD COLUMN IF NOT EXISTS attribution JSONB;

ALTER TABLE vehicle_images DROP CONSTRAINT IF EXISTS vehicle_images_image_view_check;
ALTER TABLE vehicle_images ADD CONSTRAINT vehicle_images_image_view_check
  CHECK (image_view IS NULL OR image_view IN (
    'front_exterior', 'rear_exterior', 'side_profile',
    'interior_dashboard', 'passenger_cabin', 'other'
  ));

-- Make existing data satisfy the unique indexes below (no-op on clean data).
UPDATE vehicle_images vi
SET is_primary = FALSE
FROM (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY vehicle_id
           ORDER BY display_order, created_at, id
         ) AS rn
  FROM vehicle_images
  WHERE is_primary
) ranked
WHERE vi.id = ranked.id AND ranked.rn > 1;

DELETE FROM vehicle_images vi
USING (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY vehicle_id, image_url
           ORDER BY is_primary DESC, display_order, created_at, id
         ) AS rn
  FROM vehicle_images
) ranked
WHERE vi.id = ranked.id AND ranked.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_primary_image
  ON vehicle_images(vehicle_id) WHERE is_primary;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_vehicle_image_url
  ON vehicle_images(vehicle_id, image_url);

-- ----------------------------------------------------------------------------
-- 3. Bus category (Requirement 16.3)
-- ----------------------------------------------------------------------------
INSERT INTO vehicle_categories (name, slug, description, display_order)
VALUES ('Bus', 'bus', 'Coaches and large passenger buses', 10)
ON CONFLICT (name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. vehicle_favourites (Requirements 18.4, 18.5)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicle_favourites (
  user_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, vehicle_id)
);
CREATE INDEX IF NOT EXISTS idx_vehicle_favourites_vehicle_id ON vehicle_favourites(vehicle_id);

ALTER TABLE vehicle_favourites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fav_owner_all ON vehicle_favourites;
CREATE POLICY fav_owner_all ON vehicle_favourites
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 5. self_drive_enabled setting (Requirement 19.9)
-- Stored as a jsonb boolean, matching 009 and definitions.ts (boolean, true).
-- ----------------------------------------------------------------------------
INSERT INTO system_settings (key, value) VALUES
  ('self_drive_enabled', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. Sample catalogue staging (generated from lib/catalogue/sample-data.ts)
-- Staging tables are dropped at COMMIT. Requirements 13.1, 13.5, 13.7
-- ----------------------------------------------------------------------------
CREATE TEMP TABLE _sample_vehicles (
  sample_key    TEXT PRIMARY KEY,
  slug          TEXT NOT NULL,
  brand         TEXT NOT NULL,
  model         TEXT NOT NULL,
  year          INTEGER NOT NULL,
  type          TEXT NOT NULL,
  passengers    INTEGER NOT NULL,
  transmission  TEXT NOT NULL,
  fuel_type     TEXT NOT NULL,
  luggage       INTEGER,
  category_name TEXT NOT NULL,
  description   TEXT,
  specs         JSONB NOT NULL,
  spec_sources  JSONB NOT NULL
) ON COMMIT DROP;

INSERT INTO _sample_vehicles
  (sample_key, slug, brand, model, year, type, passengers, transmission, fuel_type, luggage, category_name, description, specs, spec_sources)
VALUES
  ('mercedes-benz-s-class-w223-s350d', 'mercedes-benz-s-class-s350d-2021', 'Mercedes-Benz', 'S-Class', 2021, 'luxury', 5, 'automatic', 'diesel', NULL, 'Luxury Sedan', 'Flagship luxury saloon with a 2.9 L inline-six diesel, nine-speed automatic and rear-wheel drive.', '{"engine":"2.9 L inline-6 bi-turbo diesel, 286 hp","driveType":"Rear-wheel drive","performance":"0-100 km/h in 6.4 s","variant":"S 350 d (W223, 286 Hp) 9G-TRONIC"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085","publisher":"auto-data.net"}}'::jsonb),
  ('toyota-land-cruiser-j300-33d-5-seat', 'toyota-land-cruiser-300-3-3d-2021', 'Toyota', 'Land Cruiser 300', 2021, 'suv', 5, 'automatic', 'diesel', NULL, 'Executive SUV', 'Full-size four-wheel-drive SUV with a 3.3 L twin-turbo V6 diesel and ten-speed automatic.', '{"engine":"3.3 L V6 twin-turbo diesel, 309 hp","driveType":"Four-wheel drive","variant":"Land Cruiser (J300) 3.3d V6 (309 Hp) 4WD Direct Shift, 5 seats"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/toyota-land-cruiser-j300-3.3d-v6-309hp-4wd-direct-shift-5-seat-45154","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/toyota-land-cruiser-j300-3.3d-v6-309hp-4wd-direct-shift-5-seat-45154","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/toyota-land-cruiser-j300-3.3d-v6-309hp-4wd-direct-shift-5-seat-45154","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/toyota-land-cruiser-j300-3.3d-v6-309hp-4wd-direct-shift-5-seat-45154","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/toyota-land-cruiser-j300-3.3d-v6-309hp-4wd-direct-shift-5-seat-45154","publisher":"auto-data.net"}}'::jsonb),
  ('lexus-es-xz10-300h', 'lexus-es-300h-2021', 'Lexus', 'ES 300h', 2021, 'sedan', 5, 'automatic', 'hybrid', NULL, 'Executive Sedan', 'Refined executive saloon with a 2.5 L petrol full-hybrid system and front-wheel drive.', '{"engine":"2.5 L inline-4 petrol full hybrid, 215 hp system output","driveType":"Front-wheel drive","performance":"0-60 mph in 8.1 s","variant":"ES VII (XZ10, facelift 2021) 300h (215 Hp) Hybrid e-CVT"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613","publisher":"auto-data.net"}}'::jsonb),
  ('tesla-model-s-2021-long-range', 'tesla-model-s-long-range-2021', 'Tesla', 'Model S', 2021, 'luxury', 5, 'automatic', 'electric', NULL, 'Luxury Sedan', 'All-electric luxury liftback with dual motors, all-wheel drive and a single-speed automatic drive unit.', '{"engine":"Dual electric motors, 670 hp system output","driveType":"All-wheel drive","performance":"0-100 km/h in 3.2 s","variant":"Model S (facelift 2021) Long Range 100 kWh (670 Hp) Dual Motor AWD"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384","publisher":"auto-data.net"}}'::jsonb),
  ('byd-han-ev-76-9-kwh-awd', 'byd-han-ev-2020', 'BYD', 'Han EV', 2020, 'sedan', 5, 'automatic', 'electric', NULL, 'Executive Sedan', 'All-electric executive saloon with dual motors, all-wheel drive and a 76.9 kWh battery.', '{"engine":"Dual electric motors, 494 hp system output","driveType":"All-wheel drive","performance":"0-100 km/h in 3.9 s","variant":"Han EV 76.9 kWh (494 Hp) AWD"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652","publisher":"auto-data.net"}}'::jsonb),
  ('changan-uni-k-idd-1-5t', 'changan-uni-k-idd-2022', 'Changan', 'UNI-K iDD', 2022, 'suv', 5, 'automatic', 'hybrid', NULL, 'Premium SUV', 'Crossover SUV with a 1.5 L turbo plug-in hybrid system, automatic transmission and front-wheel drive.', '{"engine":"1.5 L inline-4 turbo plug-in hybrid, 282 hp","driveType":"Front-wheel drive","performance":"0-100 km/h in 8.1 s","variant":"UNI-K iDD 1.5T (282 Hp) Plug-in Hybrid Automatic"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020","publisher":"auto-data.net"}}'::jsonb),
  ('range-rover-l460-swb-p530', 'range-rover-p530-swb-2021', 'Range Rover', 'P530 SWB', 2021, 'suv', 5, 'automatic', 'petrol', NULL, 'Luxury SUV', 'Flagship luxury SUV with a 4.4 L V8 petrol engine, eight-speed automatic and permanent all-wheel drive.', '{"engine":"4.4 L V8 petrol, 530 hp","driveType":"All-wheel drive","performance":"0-100 km/h in 4.6 s","variant":"Range Rover V SWB 4.4 V8 P530 (530 Hp) AWD Automatic"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918","publisher":"auto-data.net"}}'::jsonb),
  ('land-rover-defender-110-l663-d250', 'land-rover-defender-110-d250-2020', 'Land Rover', 'Defender 110', 2020, 'suv', 5, 'automatic', 'diesel', NULL, 'Premium SUV', 'Five-door off-roader with a 3.0 L mild-hybrid inline-six diesel, eight-speed automatic and all-wheel drive.', '{"engine":"3.0 L inline-6 mild-hybrid diesel, 249 hp","driveType":"All-wheel drive","performance":"0-100 km/h in 8.3 s","variant":"Defender 110 (L663) 3.0 D250 (249 Hp) Mild Hybrid AWD Automatic"}'::jsonb, '{"passengers":{"url":"https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214","publisher":"auto-data.net"},"transmission":{"url":"https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214","publisher":"auto-data.net"},"fuelType":{"url":"https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214","publisher":"auto-data.net"},"engine":{"url":"https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214","publisher":"auto-data.net"},"driveType":{"url":"https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214","publisher":"auto-data.net"},"performance":{"url":"https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214","publisher":"auto-data.net"}}'::jsonb);

CREATE TEMP TABLE _sample_images (
  sample_key    TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  image_url     TEXT NOT NULL,
  image_view    TEXT NOT NULL,
  attribution   JSONB NOT NULL,
  PRIMARY KEY (sample_key, display_order)
) ON COMMIT DROP;

INSERT INTO _sample_images (sample_key, display_order, image_url, image_view, attribution)
VALUES
  ('mercedes-benz-s-class-w223-s350d', 0, 'https://upload.wikimedia.org/wikipedia/commons/9/92/2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg', 'front_exterior', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg"}'::jsonb),
  ('mercedes-benz-s-class-w223-s350d', 1, 'https://upload.wikimedia.org/wikipedia/commons/c/c6/2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Rear.jpg', 'rear_exterior', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Rear.jpg"}'::jsonb),
  ('mercedes-benz-s-class-w223-s350d', 2, 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Mercedes-Benz_S_350_d_W223_black_%281%29.jpg', 'side_profile', '{"author":"Damian B Oh","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Mercedes-Benz_S_350_d_W223_black_(1).jpg"}'::jsonb),
  ('toyota-land-cruiser-j300-33d-5-seat', 0, 'https://upload.wikimedia.org/wikipedia/commons/f/f4/2021_Toyota_Land_Cruiser_300_%28Russia%29_front_view.jpg', 'front_exterior', '{"author":"Авто Плюс Новости","licence":"CC BY 3.0","licenceUrl":"https://creativecommons.org/licenses/by/3.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2021_Toyota_Land_Cruiser_300_(Russia)_front_view.jpg"}'::jsonb),
  ('toyota-land-cruiser-j300-33d-5-seat', 1, 'https://upload.wikimedia.org/wikipedia/commons/3/3b/2021_Toyota_Land_Cruiser_300_%28Russia%29_rear_view.png', 'rear_exterior', '{"author":"Авто Плюс Новости","licence":"CC BY 3.0","licenceUrl":"https://creativecommons.org/licenses/by/3.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2021_Toyota_Land_Cruiser_300_(Russia)_rear_view.png"}'::jsonb),
  ('toyota-land-cruiser-j300-33d-5-seat', 2, 'https://upload.wikimedia.org/wikipedia/commons/6/6e/Moscow%2C_Toyota_Land_Cruiser_black%2C_Aug_2026_02.jpg', 'side_profile', '{"author":"Retired electrician","licence":"CC0","licenceUrl":"https://creativecommons.org/publicdomain/zero/1.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Moscow,_Toyota_Land_Cruiser_black,_Aug_2026_02.jpg"}'::jsonb),
  ('toyota-land-cruiser-j300-33d-5-seat', 3, 'https://upload.wikimedia.org/wikipedia/commons/9/98/2021_Toyota_Land_Cruiser_300_%28Colombia%29_interior.png', 'interior_dashboard', '{"author":"Autosdeprimera","licence":"CC BY 3.0","licenceUrl":"https://creativecommons.org/licenses/by/3.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2021_Toyota_Land_Cruiser_300_(Colombia)_interior.png"}'::jsonb),
  ('lexus-es-xz10-300h', 0, 'https://upload.wikimedia.org/wikipedia/commons/6/6b/2022_Lexus_ES_1.jpg', 'front_exterior', '{"author":"Calreyn88","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2022_Lexus_ES_1.jpg"}'::jsonb),
  ('lexus-es-xz10-300h', 1, 'https://upload.wikimedia.org/wikipedia/commons/2/20/Lexus_ES_BGV-8966_right_side_on_Xinsheng_South_Road_20200809.jpg', 'side_profile', '{"author":"玄史生","licence":"CC0","licenceUrl":"https://creativecommons.org/publicdomain/zero/1.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Lexus_ES_BGV-8966_right_side_on_Xinsheng_South_Road_20200809.jpg"}'::jsonb),
  ('tesla-model-s-2021-long-range', 0, 'https://upload.wikimedia.org/wikipedia/commons/7/76/2024_Tesla_Model_S_%2899028%29.jpg', 'front_exterior', '{"author":"Calreyn88","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2024_Tesla_Model_S_(99028).jpg"}'::jsonb),
  ('tesla-model-s-2021-long-range', 1, 'https://upload.wikimedia.org/wikipedia/commons/1/16/%22CEM%22_%2840710503195%29.jpg', 'rear_exterior', '{"author":"Dennis Elzinga","licence":"CC BY 2.0","licenceUrl":"https://creativecommons.org/licenses/by/2.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:%22CEM%22_(40710503195).jpg"}'::jsonb),
  ('tesla-model-s-2021-long-range', 2, 'https://upload.wikimedia.org/wikipedia/commons/1/11/Black_Tesla_Model_S_on_N_Jones_Blvd.jpg', 'side_profile', '{"author":"Noah Wulf","licence":"CC BY-SA 3.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/3.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Black_Tesla_Model_S_on_N_Jones_Blvd.jpg"}'::jsonb),
  ('byd-han-ev-76-9-kwh-awd', 0, 'https://upload.wikimedia.org/wikipedia/commons/c/cb/2023_BYD_Han_3.3s.jpg', 'front_exterior', '{"author":"Calreyn88","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2023_BYD_Han_3.3s.jpg"}'::jsonb),
  ('byd-han-ev-76-9-kwh-awd', 1, 'https://upload.wikimedia.org/wikipedia/commons/7/7e/2023_BYD_Han_3.9S.jpg', 'rear_exterior', '{"author":"Calreyn88","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2023_BYD_Han_3.9S.jpg"}'::jsonb),
  ('byd-han-ev-76-9-kwh-awd', 2, 'https://upload.wikimedia.org/wikipedia/commons/c/cf/2024_BYD_Han.jpg', 'side_profile', '{"author":"Ssu","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2024_BYD_Han.jpg"}'::jsonb),
  ('byd-han-ev-76-9-kwh-awd', 3, 'https://upload.wikimedia.org/wikipedia/commons/b/b3/2024_BYD_Han_EV_interior.jpg', 'interior_dashboard', '{"author":"Ethan Llamas","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2024_BYD_Han_EV_interior.jpg"}'::jsonb),
  ('changan-uni-k-idd-1-5t', 0, 'https://upload.wikimedia.org/wikipedia/commons/b/b5/Changan_UNI-K_002.jpg', 'front_exterior', '{"author":"Jengtingchen","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Changan_UNI-K_002.jpg"}'::jsonb),
  ('changan-uni-k-idd-1-5t', 1, 'https://upload.wikimedia.org/wikipedia/commons/d/d0/Moscow%2C_Borisa_Petrovskogo_Street%2C_Changan_UNI-K_AWD%2C_April_2025_04.jpg', 'rear_exterior', '{"author":"Retired electrician","licence":"CC0","licenceUrl":"https://creativecommons.org/publicdomain/zero/1.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Moscow,_Borisa_Petrovskogo_Street,_Changan_UNI-K_AWD,_April_2025_04.jpg"}'::jsonb),
  ('changan-uni-k-idd-1-5t', 2, 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Changan_UNI-K_004.jpg', 'side_profile', '{"author":"JustAnotherCarDesigner","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:Changan_UNI-K_004.jpg"}'::jsonb),
  ('range-rover-l460-swb-p530', 0, 'https://upload.wikimedia.org/wikipedia/commons/e/ea/2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Front.jpg', 'front_exterior', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Front.jpg"}'::jsonb),
  ('range-rover-l460-swb-p530', 1, 'https://upload.wikimedia.org/wikipedia/commons/8/8c/2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Rear.jpg', 'rear_exterior', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Rear.jpg"}'::jsonb),
  ('range-rover-l460-swb-p530', 2, 'https://upload.wikimedia.org/wikipedia/commons/f/f6/2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Side.jpg', 'side_profile', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Side.jpg"}'::jsonb),
  ('land-rover-defender-110-l663-d250', 0, 'https://upload.wikimedia.org/wikipedia/commons/1/11/2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Front.jpg', 'front_exterior', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Front.jpg"}'::jsonb),
  ('land-rover-defender-110-l663-d250', 1, 'https://upload.wikimedia.org/wikipedia/commons/2/22/2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Rear.jpg', 'rear_exterior', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Rear.jpg"}'::jsonb),
  ('land-rover-defender-110-l663-d250', 2, 'https://upload.wikimedia.org/wikipedia/commons/c/c7/2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Side.jpg', 'side_profile', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Side.jpg"}'::jsonb),
  ('land-rover-defender-110-l663-d250', 3, 'https://upload.wikimedia.org/wikipedia/commons/8/85/2020_Land_Rover_Defender_S_Diesel_Automatic_2.0_Interior.jpg', 'interior_dashboard', '{"author":"Vauxford","licence":"CC BY-SA 4.0","licenceUrl":"https://creativecommons.org/licenses/by-sa/4.0/","sourceUrl":"https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_S_Diesel_Automatic_2.0_Interior.jpg"}'::jsonb);

-- ----------------------------------------------------------------------------
-- 7. Repair broken legacy vehicle_images rows (Requirement 11.7)
-- A row is broken when it points at /images/vehicles/..., a path that does not
-- exist in public/. Each legacy (non-sample) vehicle that has broken rows and
-- is the same model as a catalogue entry receives that entry's Wikimedia
-- images (with attribution). Every broken row is then removed. A legacy vehicle
-- with no matching catalogue model is left with no image rows, so the UI shows
-- the brand placeholder. Vehicle rows are never modified or deleted.
-- Re-running finds no broken rows, so nothing further changes.
-- ----------------------------------------------------------------------------
CREATE TEMP TABLE _legacy_repair ON COMMIT DROP AS
SELECT DISTINCT
       v.id AS vehicle_id,
       CASE
         WHEN v.brand = 'Mercedes-Benz' AND v.model ILIKE 'S-Class%'
           THEN 'mercedes-benz-s-class-w223-s350d'
         WHEN (v.brand = 'Range Rover' OR (v.brand = 'Land Rover' AND v.model ILIKE 'Range Rover%'))
           THEN 'range-rover-l460-swb-p530'
       END AS sample_key
FROM vehicle_images vi
JOIN vehicles v ON v.id = vi.vehicle_id
WHERE NOT v.is_sample
  AND vi.image_url ~ '^/?images/vehicles/';

DELETE FROM vehicle_images
WHERE image_url ~ '^/?images/vehicles/';

INSERT INTO vehicle_images (vehicle_id, image_url, display_order, is_primary, image_view, attribution)
SELECT r.vehicle_id,
       si.image_url,
       COALESCE(b.next_order, 0) + si.display_order,
       (si.display_order = 0 AND NOT COALESCE(b.has_primary, FALSE)),
       si.image_view,
       si.attribution
FROM _legacy_repair r
JOIN _sample_images si ON si.sample_key = r.sample_key
LEFT JOIN LATERAL (
  SELECT MAX(display_order) + 1 AS next_order, BOOL_OR(is_primary) AS has_primary
  FROM vehicle_images
  WHERE vehicle_id = r.vehicle_id
) b ON TRUE
WHERE r.sample_key IS NOT NULL
ON CONFLICT (vehicle_id, image_url) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. Seed the sample catalogue (Requirements 13.1, 13.5, 13.6, 13.7, 13.8)
-- Keyed on sample_key. A sample that already exists (possibly since confirmed
-- as live inventory or edited by staff) is left exactly as it is, including
-- its images and slug; only samples absent from the table are inserted.
-- Rows with any other sample_key or no sample_key are never touched.
-- Samples have no rate (price_per_day NULL: "Rate on request") and are
-- assigned their Phase 1 category by name.
-- ----------------------------------------------------------------------------
CREATE TEMP TABLE _new_samples ON COMMIT DROP AS
SELECT s.sample_key
FROM _sample_vehicles s
WHERE NOT EXISTS (SELECT 1 FROM vehicles v WHERE v.sample_key = s.sample_key);

INSERT INTO vehicles (
  brand, model, year, type, passengers, transmission, price_per_day, description,
  specifications, is_featured, is_available, category_id, status, luggage_capacity,
  fuel_type, air_conditioning, features, chauffeur_available, self_drive_available,
  is_sample, spec_sources, sample_key
)
SELECT s.brand, s.model, s.year, s.type, s.passengers, s.transmission, NULL, s.description,
       s.specs, FALSE, TRUE, c.id, 'available'::vehicle_status, s.luggage,
       s.fuel_type, TRUE, '[]'::jsonb, TRUE, TRUE,
       TRUE, s.spec_sources, s.sample_key
FROM _sample_vehicles s
JOIN _new_samples n ON n.sample_key = s.sample_key
JOIN vehicle_categories c ON c.name = s.category_name
ON CONFLICT (sample_key) DO NOTHING;

-- Images (distinct views, attribution) for newly inserted samples only.
INSERT INTO vehicle_images (vehicle_id, image_url, display_order, is_primary, image_view, attribution)
SELECT v.id, si.image_url, si.display_order, (si.display_order = 0), si.image_view, si.attribution
FROM _sample_images si
JOIN _new_samples n ON n.sample_key = si.sample_key
JOIN vehicles v ON v.sample_key = si.sample_key AND v.is_sample
ON CONFLICT (vehicle_id, image_url) DO NOTHING;

-- Slugs for newly inserted samples (vehicle_slugs row first, then current_slug).
INSERT INTO vehicle_slugs (slug, vehicle_id, is_current)
SELECT s.slug, v.id, TRUE
FROM _sample_vehicles s
JOIN _new_samples n ON n.sample_key = s.sample_key
JOIN vehicles v ON v.sample_key = s.sample_key AND v.is_sample
ON CONFLICT (slug) DO NOTHING;

UPDATE vehicles v
SET current_slug = s.slug
FROM _sample_vehicles s
JOIN _new_samples n ON n.sample_key = s.sample_key
WHERE v.sample_key = s.sample_key
  AND v.is_sample
  AND v.current_slug IS NULL
  AND EXISTS (SELECT 1 FROM vehicle_slugs vs WHERE vs.slug = s.slug AND vs.vehicle_id = v.id);

COMMIT;