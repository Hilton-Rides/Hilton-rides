-- Hilton-Rides Access Control Migration
-- Creates permissions, roles, role_permissions, and user_roles tables
-- Implements SECURITY DEFINER functions for permission checking
-- Requirements: 1.1, 1.2, 1.4, 1.5, 1.6, 1.7, 2.6, 3.5

-- ============================================================================
-- PERMISSIONS TABLE
-- ============================================================================
CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL CHECK (name ~ '^[a-z]+\.[a-z_]+$'), -- format: resource.action
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_permissions_name ON permissions(name);

-- ============================================================================
-- ROLES TABLE
-- ============================================================================
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL CHECK (name ~ '^[A-Za-z_]+$'),
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE, -- system roles cannot be deleted
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_roles_name ON roles(name);

-- ============================================================================
-- ROLE_PERMISSIONS JUNCTION TABLE
-- ============================================================================
CREATE TABLE role_permissions (
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX idx_role_permissions_permission_id ON role_permissions(permission_id);

-- ============================================================================
-- USER_ROLES JUNCTION TABLE
-- ============================================================================
CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, role_id)
);

CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);

-- ============================================================================
-- SEED ROLES
-- ============================================================================
INSERT INTO roles (name, description, is_system) VALUES
  ('Customer', 'Default role for all users', TRUE),
  ('Super_Administrator', 'Full system access with all permissions', TRUE),
  ('Administrator', 'Administrative access to manage platform', TRUE),
  ('Fleet_Manager', 'Manage vehicles and fleet operations', TRUE),
  ('Booking_Manager', 'Manage bookings and reservations', TRUE),
  ('Finance_Manager', 'Handle finance, payments, and invoices', TRUE),
  ('Customer_Support', 'Support customers and manage tickets', TRUE),
  ('Driver', 'Driver access to assigned bookings', TRUE),
  ('Chauffeur', 'Premium chauffeur service access', TRUE),
  ('Corporate_Account_Manager', 'Manage corporate accounts', TRUE),
  ('Content_Editor', 'Manage content and marketing materials', TRUE)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- SEED PERMISSIONS
-- ============================================================================
INSERT INTO permissions (name, description) VALUES
  -- Booking permissions
  ('bookings.create', 'Create new bookings'),
  ('bookings.read', 'View bookings'),
  ('bookings.update', 'Update booking details'),
  ('bookings.delete', 'Delete bookings'),
  ('bookings.approve', 'Approve pending bookings'),
  ('bookings.cancel', 'Cancel bookings'),
  ('bookings.assign', 'Assign driver/vehicle to booking'),
  
  -- Vehicle permissions
  ('vehicles.create', 'Create new vehicles'),
  ('vehicles.read', 'View vehicles'),
  ('vehicles.update', 'Update vehicle details'),
  ('vehicles.delete', 'Delete vehicles'),
  ('vehicles.manage_images', 'Manage vehicle images'),
  
  -- Customer permissions
  ('customers.create', 'Create customer accounts'),
  ('customers.read', 'View customer profiles'),
  ('customers.update', 'Update customer details'),
  ('customers.delete', 'Delete customer accounts'),
  
  -- Driver permissions
  ('drivers.create', 'Create driver records'),
  ('drivers.read', 'View driver information'),
  ('drivers.update', 'Update driver details'),
  ('drivers.delete', 'Delete driver records'),
  
  -- Partner permissions
  ('partners.create', 'Create partner accounts'),
  ('partners.read', 'View partner information'),
  ('partners.update', 'Update partner details'),
  ('partners.delete', 'Delete partner accounts'),
  
  -- Review permissions
  ('reviews.create', 'Create reviews'),
  ('reviews.read', 'View reviews'),
  ('reviews.update', 'Update reviews'),
  ('reviews.delete', 'Delete reviews'),
  
  -- Analytics and Reports
  ('analytics.view', 'View analytics dashboards'),
  ('reports.generate', 'Generate reports'),
  ('reports.export', 'Export report data'),
  
  -- Settings
  ('settings.manage', 'Manage system settings'),
  
  -- Pricing and Promotions
  ('pricing.manage', 'Manage pricing rules'),
  ('promotions.manage', 'Manage discount codes and promotions'),
  
  -- Roles management
  ('roles.manage', 'Assign and revoke roles'),
  
  -- Audit
  ('audit.view', 'View audit logs'),
  
  -- Finance and Payments
  ('finance.view', 'View financial data'),
  ('finance.manage', 'Manage financial settings'),
  ('payments.view', 'View payment records'),
  ('payments.process', 'Process payments'),
  ('refunds.view', 'View refund records'),
  ('refunds.create', 'Create refund requests'),
  
  -- Invoices
  ('invoices.view', 'View invoices'),
  ('invoices.create', 'Create invoices'),
  ('invoices.send', 'Send invoices to customers'),
  
  -- Support
  ('support.manage', 'Manage support tickets'),
  ('support.respond', 'Respond to support tickets'),
  
  -- Maintenance
  ('maintenance.manage', 'Manage vehicle maintenance'),
  ('maintenance.create', 'Create maintenance records'),
  ('maintenance.read', 'View maintenance records'),
  
  -- Content
  ('content.manage', 'Manage website content'),
  ('content.blog', 'Manage blog posts'),
  ('content.media', 'Manage media files')
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- SEED ROLE_PERMISSIONS
-- ============================================================================

-- Super_Administrator gets ALL permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Super_Administrator'),
  id
FROM permissions
ON CONFLICT DO NOTHING;

-- Administrator gets all permissions except roles.manage (which is restricted)
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Administrator'),
  id
FROM permissions
WHERE name != 'roles.manage'
ON CONFLICT DO NOTHING;

-- Fleet_Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Fleet_Manager'),
  id
FROM permissions
WHERE name IN (
  'vehicles.create', 'vehicles.read', 'vehicles.update', 'vehicles.delete', 'vehicles.manage_images',
  'drivers.create', 'drivers.read', 'drivers.update', 'drivers.delete',
  'maintenance.manage', 'maintenance.create', 'maintenance.read',
  'bookings.read', 'analytics.view', 'reports.generate', 'reports.export'
)
ON CONFLICT DO NOTHING;

-- Booking_Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Booking_Manager'),
  id
FROM permissions
WHERE name IN (
  'bookings.create', 'bookings.read', 'bookings.update', 'bookings.delete',
  'bookings.approve', 'bookings.cancel', 'bookings.assign',
  'customers.read', 'customers.update',
  'drivers.read',
  'vehicles.read',
  'analytics.view', 'reports.generate', 'reports.export'
)
ON CONFLICT DO NOTHING;

-- Finance_Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Finance_Manager'),
  id
FROM permissions
WHERE name IN (
  'finance.view', 'finance.manage',
  'payments.view', 'payments.process',
  'refunds.view', 'refunds.create',
  'invoices.view', 'invoices.create', 'invoices.send',
  'bookings.read', 'bookings.update',
  'customers.read',
  'analytics.view', 'reports.generate', 'reports.export',
  'pricing.manage', 'promotions.manage'
)
ON CONFLICT DO NOTHING;

-- Customer_Support permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Customer_Support'),
  id
FROM permissions
WHERE name IN (
  'bookings.create', 'bookings.read', 'bookings.update', 'bookings.cancel',
  'customers.read', 'customers.update',
  'drivers.read',
  'vehicles.read',
  'support.manage', 'support.respond',
  'reviews.read'
)
ON CONFLICT DO NOTHING;

-- Driver permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Driver'),
  id
FROM permissions
WHERE name IN (
  'bookings.read', 'bookings.update',
  'customers.read'
)
ON CONFLICT DO NOTHING;

-- Chauffeur permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Chauffeur'),
  id
FROM permissions
WHERE name IN (
  'bookings.read', 'bookings.update',
  'customers.read'
)
ON CONFLICT DO NOTHING;

-- Corporate_Account_Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Corporate_Account_Manager'),
  id
FROM permissions
WHERE name IN (
  'bookings.create', 'bookings.read', 'bookings.update', 'bookings.cancel',
  'bookings.approve',
  'customers.create', 'customers.read', 'customers.update',
  'vehicles.read',
  'analytics.view', 'reports.generate', 'reports.export',
  'support.manage', 'support.respond'
)
ON CONFLICT DO NOTHING;

-- Content_Editor permissions (excludes finance, payments, refunds, invoices)
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
  (SELECT id FROM roles WHERE name = 'Content_Editor'),
  id
FROM permissions
WHERE 
  name NOT LIKE 'finance.%'
  AND name NOT LIKE 'payments.%'
  AND name NOT LIKE 'refunds.%'
  AND name NOT LIKE 'invoices.%'
ON CONFLICT DO NOTHING;

-- Customer role gets NO permissions by default (can only access their own data via RLS)

-- ============================================================================
-- SECURITY DEFINER FUNCTIONS
-- ============================================================================

-- Function to check if current user has a specific permission
-- Uses SECURITY DEFINER to avoid recursion on profiles table
CREATE OR REPLACE FUNCTION auth_has_permission(permission_name TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  has_perm BOOLEAN := FALSE;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  -- If no authenticated user, return false
  IF current_user_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check if user has the permission through any of their roles
  SELECT EXISTS (
    SELECT 1
    FROM user_roles ur
    JOIN role_permissions rp ON rp.role_id = ur.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = current_user_id
      AND p.name = permission_name
  ) INTO has_perm;
  
  RETURN has_perm;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if current user is a staff member (has any role other than Customer)
-- Uses SECURITY DEFINER to avoid recursion on profiles table
CREATE OR REPLACE FUNCTION auth_is_staff()
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  is_staff BOOLEAN := FALSE;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  -- If no authenticated user, return false
  IF current_user_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check if user has any role other than Customer
  SELECT EXISTS (
    SELECT 1
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = current_user_id
      AND r.name != 'Customer'
  ) INTO is_staff;
  
  RETURN is_staff;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get current user's effective permissions
CREATE OR REPLACE FUNCTION auth_effective_permissions()
RETURNS TABLE(permission_name TEXT) AS $$
DECLARE
  current_user_id UUID;
BEGIN
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT DISTINCT p.name
  FROM user_roles ur
  JOIN role_permissions rp ON rp.role_id = ur.role_id
  JOIN permissions p ON p.id = rp.permission_id
  WHERE ur.user_id = current_user_id
  ORDER BY p.name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get current user's roles
CREATE OR REPLACE FUNCTION auth_user_roles()
RETURNS TABLE(role_name TEXT) AS $$
DECLARE
  current_user_id UUID;
BEGIN
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT DISTINCT r.name
  FROM user_roles ur
  JOIN roles r ON r.id = ur.role_id
  WHERE ur.user_id = current_user_id
  ORDER BY r.name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- BACKFILL EXISTING USERS
-- ============================================================================

-- Insert Administrator role for every profile with role = 'admin'
INSERT INTO user_roles (user_id, role_id, assigned_at, assigned_by)
SELECT 
  p.id,
  (SELECT id FROM roles WHERE name = 'Administrator'),
  NOW(),
  NULL -- System-assigned, no assigned_by
FROM profiles p
WHERE p.role = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur 
    JOIN roles r ON r.id = ur.role_id 
    WHERE ur.user_id = p.id AND r.name = 'Administrator'
  )
ON CONFLICT DO NOTHING;

-- Insert Customer role for every other profile (non-admin)
INSERT INTO user_roles (user_id, role_id, assigned_at, assigned_by)
SELECT 
  p.id,
  (SELECT id FROM roles WHERE name = 'Customer'),
  NOW(),
  NULL -- System-assigned, no assigned_by
FROM profiles p
WHERE p.role = 'customer'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur 
    JOIN roles r ON r.id = ur.role_id 
    WHERE ur.user_id = p.id AND r.name = 'Customer'
  )
ON CONFLICT DO NOTHING;

-- ============================================================================
-- TRIGGER FOR NEW PROFILE CREATION
-- ============================================================================

-- Function to assign Customer role on new profile creation
CREATE OR REPLACE FUNCTION assign_customer_role_on_signup()
RETURNS TRIGGER AS $$
DECLARE
  customer_role_id UUID;
BEGIN
  -- Get the Customer role ID
  SELECT id INTO customer_role_id FROM roles WHERE name = 'Customer';
  
  -- Insert the Customer role for the new user
  INSERT INTO user_roles (user_id, role_id, assigned_at, assigned_by)
  VALUES (NEW.id, customer_role_id, NOW(), NEW.id) -- Self-assigned initially
  ON CONFLICT DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to assign Customer role when a new user is created in auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION assign_customer_role_on_signup();

-- Also trigger on profile creation for handles/updates
CREATE TRIGGER on_profile_created
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION assign_customer_role_on_signup();

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON NEW TABLES
-- ============================================================================

ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- RLS Policies for permissions table
CREATE POLICY "Anyone can read permissions"
  ON permissions FOR SELECT
  USING (TRUE);

-- RLS Policies for roles table
CREATE POLICY "Anyone can read roles"
  ON roles FOR SELECT
  USING (TRUE);

-- RLS Policies for role_permissions table
CREATE POLICY "Anyone can read role_permissions"
  ON role_permissions FOR SELECT
  USING (TRUE);

-- RLS Policies for user_roles table
-- Users can see their own roles
CREATE POLICY "Users can read own roles"
  ON user_roles FOR SELECT
  USING (user_id = auth.uid());

-- Service role can manage all user_roles
CREATE POLICY "Service role can manage user_roles"
  ON user_roles FOR ALL
  USING (
    (SELECT count(*) FROM auth.users WHERE id = auth.uid() AND raw_user_meta_data->>'is_service_role' = 'true') > 0
  );

-- ============================================================================
-- ADD FK CONSTRAINT FOR PROFILES BACKFILL TRACKING
-- ============================================================================

-- Add a column to track if a profile has been migrated to the new role system
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS roles_migrated BOOLEAN NOT NULL DEFAULT FALSE;

-- Mark existing profiles as migrated
UPDATE profiles SET roles_migrated = TRUE WHERE roles_migrated = FALSE;