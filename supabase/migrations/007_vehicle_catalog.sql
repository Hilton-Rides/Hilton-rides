-- Migration 007: Vehicle Categories, Statuses and Attributes
-- Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
-- Creates vehicle_categories, vehicle_slugs tables; adds new columns to vehicles; seeds categories

BEGIN;

-- ============================================================================
-- VEHICLE STATUS ENUM
-- ============================================================================
CREATE TYPE vehicle_status AS ENUM (
  'available',
  'reserved',
  'rented',
  'maintenance',
  'inactive'
);

-- ============================================================================
-- VEHICLE CATEGORIES TABLE
-- ============================================================================
CREATE TABLE vehicle_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicle_categories_slug ON vehicle_categories(slug);
CREATE INDEX idx_vehicle_categories_display_order ON vehicle_categories(display_order);

-- Seed the 9 vehicle categories (Requirement 5.2)
INSERT INTO vehicle_categories (name, slug, description, display_order) VALUES
  ('Economy', 'economy', 'Affordable and fuel-efficient vehicles for budget-conscious customers', 1),
  ('Executive Sedan', 'executive-sedan', 'Comfortable business sedans for professional travel', 2),
  ('Business Class', 'business-class', 'Premium business vehicles with advanced features', 3),
  ('Luxury Sedan', 'luxury-sedan', 'High-end luxury sedans with premium amenities', 4),
  ('Premium SUV', 'premium-suv', 'Spacious SUVs for families and group travel', 5),
  ('Executive SUV', 'executive-suv', 'Luxury SUVs for business and VIP transportation', 6),
  ('Luxury SUV', 'luxury-suv', 'Top-tier luxury SUVs with ultimate comfort', 7),
  ('Premium Van', 'premium-van', 'Premium vans for large groups and events', 8),
  ('Special Occasion', 'special-occasion', 'Specialty vehicles for weddings, events, and celebrations', 9)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- VEHICLE SLUGS TABLE (historical + current slugs for redirects)
-- ============================================================================
CREATE TABLE vehicle_slugs (
  slug TEXT PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicle_slugs_vehicle_id ON vehicle_slugs(vehicle_id);
CREATE INDEX idx_vehicle_slugs_is_current ON vehicle_slugs(is_current) WHERE is_current = TRUE;

-- ============================================================================
-- ADD COLUMNS TO VEHICLES TABLE
-- ============================================================================

-- Add category_id (foreign key to vehicle_categories)
ALTER TABLE vehicles 
ADD COLUMN category_id UUID REFERENCES vehicle_categories(id);

-- Add status enum
ALTER TABLE vehicles 
ADD COLUMN status vehicle_status NOT NULL DEFAULT 'available';

-- Add luggage capacity
ALTER TABLE vehicles 
ADD COLUMN luggage_capacity INTEGER CHECK (luggage_capacity IS NULL OR luggage_capacity >= 0);

-- Add fuel type
ALTER TABLE vehicles 
ADD COLUMN fuel_type TEXT CHECK (fuel_type IS NULL OR fuel_type IN ('petrol', 'diesel', 'electric', 'hybrid'));

-- Add air conditioning
ALTER TABLE vehicles 
ADD COLUMN air_conditioning BOOLEAN DEFAULT TRUE;

-- Add features (JSON array of feature strings)
ALTER TABLE vehicles 
ADD COLUMN features JSONB DEFAULT '[]'::jsonb;

-- Add chauffeur availability
ALTER TABLE vehicles 
ADD COLUMN chauffeur_available BOOLEAN DEFAULT TRUE;

-- Add self-drive availability
ALTER TABLE vehicles 
ADD COLUMN self_drive_available BOOLEAN DEFAULT TRUE;

-- Add buffer minutes (preparation time before pickup and after return)
ALTER TABLE vehicles 
ADD COLUMN buffer_minutes INTEGER CHECK (buffer_minutes IS NULL OR buffer_minutes >= 0);

-- Add current_slug (references vehicle_slugs for the current slug)
ALTER TABLE vehicles 
ADD COLUMN current_slug TEXT REFERENCES vehicle_slugs(slug);

-- Create index on status for quick filtering
CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_vehicles_category_id ON vehicles(category_id);

-- ============================================================================
-- MAP EXISTING TYPES TO CATEGORIES (Requirement 5.4)
-- ============================================================================

-- Map each existing vehicle type to a category
UPDATE vehicles v
SET category_id = vc.id
FROM vehicle_categories vc
WHERE 
  (v.type = 'sedan' AND vc.name = 'Executive Sedan')
  OR (v.type = 'suv' AND vc.name = 'Premium SUV')
  OR (v.type = 'limousine' AND vc.name = 'Special Occasion')
  OR (v.type = 'luxury' AND vc.name = 'Luxury Sedan');

-- ============================================================================
-- BACKFILL STATUS FROM is_available (Requirement 5.5)
-- ============================================================================

-- When is_available = TRUE, status = 'available'
-- When is_available = FALSE, status = 'inactive'
UPDATE vehicles
SET status = CASE 
  WHEN is_available = TRUE THEN 'available'::vehicle_status
  ELSE 'inactive'::vehicle_status
END;

-- ============================================================================
-- RLS POLICIES FOR NEW TABLES
-- ============================================================================

ALTER TABLE vehicle_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_slugs ENABLE ROW LEVEL SECURITY;

-- Everyone can view vehicle categories
CREATE POLICY "Anyone can view vehicle categories"
  ON vehicle_categories FOR SELECT
  USING (TRUE);

-- Staff can manage vehicle categories
CREATE POLICY "Staff can manage vehicle categories"
  ON vehicle_categories FOR ALL
  USING (auth_has_permission('categories.manage'::text));

-- Everyone can view current vehicle slugs
CREATE POLICY "Anyone can view vehicle slugs"
  ON vehicle_slugs FOR SELECT
  USING (TRUE);

-- Staff can manage vehicle slugs
CREATE POLICY "Staff can manage vehicle slugs"
  ON vehicle_slugs FOR ALL
  USING (auth_has_permission('vehicles.manage'::text));

-- Update vehicles RLS to use new status column
-- Drop old policies that reference is_available
DROP POLICY IF EXISTS "Anyone can view available vehicles" ON vehicles;
DROP POLICY IF EXISTS "Admins can view all vehicles" ON vehicles;

-- New policy: Everyone can view non-inactive vehicles (Requirement 5.14)
CREATE POLICY "Anyone can view active vehicles"
  ON vehicles FOR SELECT
  USING (status != 'inactive'::vehicle_status);

-- Staff can view all vehicles
CREATE POLICY "Staff can view all vehicles"
  ON vehicles FOR SELECT
  USING (auth_has_permission('vehicles.view'::text));

-- Staff can insert vehicles
CREATE POLICY "Staff can insert vehicles"
  ON vehicles FOR INSERT
  WITH CHECK (auth_has_permission('vehicles.create'::text));

-- Staff can update vehicles
CREATE POLICY "Staff can update vehicles"
  ON vehicles FOR UPDATE
  USING (auth_has_permission('vehicles.update'::text));

-- Staff can delete vehicles
CREATE POLICY "Staff can delete vehicles"
  ON vehicles FOR DELETE
  USING (auth_has_permission('vehicles.delete'::text));

-- ============================================================================
-- UPDATE TRIGGER FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION update_vehicle_categories_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_vehicle_categories_updated_at
  BEFORE UPDATE ON vehicle_categories
  FOR EACH ROW EXECUTE FUNCTION update_vehicle_categories_updated_at();

COMMIT;