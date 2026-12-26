-- Hilton-Rides RLS Hardening Migration
-- Rewrites every policy from 001-004 to use the SECURITY DEFINER helpers
-- (auth_has_permission / auth_is_staff) instead of querying profiles.role,
-- blocks privilege escalation through user sessions, and guards booking
-- price/status/payment columns.
-- Requirements: 3.1, 3.2, 3.3, 3.4, 3.5
--
-- Notes:
--  * Service-role connections bypass RLS. Privileged writes (booking creation,
--    price/payment/status changes by the system, loyalty changes, role grants
--    that need Super_Administrator rules) must go through the service-role client.
--  * Fully idempotent: every policy/trigger is dropped (IF EXISTS) before being created.
--  * No policy here queries profiles, so there is no RLS recursion on profiles.

-- ============================================================================
-- 1. HELPER FUNCTIONS
-- ============================================================================

-- Pin search_path on the existing SECURITY DEFINER helpers from 004.
ALTER FUNCTION auth_has_permission(TEXT) SET search_path = public, pg_temp;
ALTER FUNCTION auth_is_staff() SET search_path = public, pg_temp;
ALTER FUNCTION auth_effective_permissions() SET search_path = public, pg_temp;
ALTER FUNCTION auth_user_roles() SET search_path = public, pg_temp;
ALTER FUNCTION assign_customer_role_on_signup() SET search_path = public, pg_temp;

-- Does the current user hold the named role? (reads user_roles/roles only)
CREATE OR REPLACE FUNCTION auth_has_role(role_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND r.name = role_name
  );
$$;

-- True when the user's only staff roles are Driver and/or Chauffeur
-- (Requirement 2.7: these users must not get general booking read access).
CREATE OR REPLACE FUNCTION auth_is_assigned_only()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid() AND r.name IN ('Driver', 'Chauffeur')
    )
    AND NOT EXISTS (
      SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name NOT IN ('Driver', 'Chauffeur', 'Customer')
    );
$$;

-- The loyalty tier trigger updates profiles; run it as the function owner so it
-- keeps working under the profile column guard below.
ALTER FUNCTION update_loyalty_tier() SECURITY DEFINER;
ALTER FUNCTION update_loyalty_tier() SET search_path = public, pg_temp;

-- 004 seeded roles.manage for Content_Editor (only finance/payments/refunds/invoices
-- were excluded). roles.manage is restricted to Super_Administrator.
DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id
  AND rp.permission_id = p.id
  AND p.name = 'roles.manage'
  AND r.name NOT IN ('Super_Administrator');

-- ============================================================================
-- 2. ENABLE RLS ON EVERY TABLE
-- ============================================================================

ALTER TABLE profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_images       ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_videos       ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers              ENABLE ROW LEVEL SECURITY;
ALTER TABLE seasonal_pricing     ENABLE ROW LEVEL SECURITY;
ALTER TABLE partners             ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_extras       ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews              ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records  ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_locations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets      ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhooks             ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE error_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles                ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions     ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles           ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. PROFILES
-- ============================================================================

DROP POLICY IF EXISTS "Customers can view own profile" ON profiles;
DROP POLICY IF EXISTS "Customers can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
DROP POLICY IF EXISTS "profiles_select_staff" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
DROP POLICY IF EXISTS "profiles_update_staff" ON profiles;

CREATE POLICY "profiles_select_own" ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles_select_staff" ON profiles FOR SELECT
  USING (auth_has_permission('customers.read'));

CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_staff" ON profiles FOR UPDATE
  USING (auth_has_permission('customers.update'))
  WITH CHECK (auth_has_permission('customers.update'));

-- Column guard: user sessions (authenticated/anon) can never change role,
-- loyalty_points or loyalty_tier, not even staff. Those go through the
-- service-role client or SECURITY DEFINER triggers (current_user is then the
-- function owner, not authenticated/anon).
CREATE OR REPLACE FUNCTION guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role IS DISTINCT FROM 'customer'
       OR NEW.loyalty_points IS DISTINCT FROM 0
       OR NEW.loyalty_tier IS DISTINCT FROM 'bronze' THEN
      RAISE EXCEPTION 'profiles: role and loyalty fields cannot be set from a user session'
        USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.loyalty_points IS DISTINCT FROM OLD.loyalty_points
       OR NEW.loyalty_tier IS DISTINCT FROM OLD.loyalty_tier THEN
      RAISE EXCEPTION 'profiles: role, loyalty_points and loyalty_tier cannot be changed from a user session'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_privileged_columns ON profiles;
CREATE TRIGGER guard_profile_privileged_columns
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION guard_profile_privileged_columns();

-- ============================================================================
-- 4. ROLES, PERMISSIONS, USER_ROLES
-- ============================================================================

DROP POLICY IF EXISTS "Anyone can read permissions" ON permissions;
DROP POLICY IF EXISTS "Anyone can read roles" ON roles;
DROP POLICY IF EXISTS "Anyone can read role_permissions" ON role_permissions;
DROP POLICY IF EXISTS "Users can read own roles" ON user_roles;
DROP POLICY IF EXISTS "Service role can manage user_roles" ON user_roles;
DROP POLICY IF EXISTS "permissions_select_authenticated" ON permissions;
DROP POLICY IF EXISTS "roles_select_authenticated" ON roles;
DROP POLICY IF EXISTS "role_permissions_select_authenticated" ON role_permissions;
DROP POLICY IF EXISTS "user_roles_select_own" ON user_roles;
DROP POLICY IF EXISTS "user_roles_select_managers" ON user_roles;
DROP POLICY IF EXISTS "user_roles_insert_managers" ON user_roles;
DROP POLICY IF EXISTS "user_roles_update_managers" ON user_roles;
DROP POLICY IF EXISTS "user_roles_delete_managers" ON user_roles;

-- Catalogue tables are read-only to sessions; writes only via service role.
CREATE POLICY "permissions_select_authenticated" ON permissions FOR SELECT
  TO authenticated USING (TRUE);
CREATE POLICY "roles_select_authenticated" ON roles FOR SELECT
  TO authenticated USING (TRUE);
CREATE POLICY "role_permissions_select_authenticated" ON role_permissions FOR SELECT
  TO authenticated USING (TRUE);

CREATE POLICY "user_roles_select_own" ON user_roles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "user_roles_select_managers" ON user_roles FOR SELECT
  USING (auth_has_permission('roles.manage'));

-- Req 3.2: a session can never change its own roles. Granting Super_Administrator
-- additionally requires the actor to be a Super_Administrator.
CREATE POLICY "user_roles_insert_managers" ON user_roles FOR INSERT
  WITH CHECK (
    auth_has_permission('roles.manage')
    AND user_id <> auth.uid()
    AND (
      auth_has_role('Super_Administrator')
      OR NOT EXISTS (
        SELECT 1 FROM roles r WHERE r.id = role_id AND r.name = 'Super_Administrator'
      )
    )
  );

CREATE POLICY "user_roles_update_managers" ON user_roles FOR UPDATE
  USING (
    auth_has_permission('roles.manage')
    AND user_id <> auth.uid()
    AND (
      auth_has_role('Super_Administrator')
      OR NOT EXISTS (
        SELECT 1 FROM roles r WHERE r.id = role_id AND r.name = 'Super_Administrator'
      )
    )
  )
  WITH CHECK (
    auth_has_permission('roles.manage')
    AND user_id <> auth.uid()
    AND (
      auth_has_role('Super_Administrator')
      OR NOT EXISTS (
        SELECT 1 FROM roles r WHERE r.id = role_id AND r.name = 'Super_Administrator'
      )
    )
  );

CREATE POLICY "user_roles_delete_managers" ON user_roles FOR DELETE
  USING (
    auth_has_permission('roles.manage')
    AND user_id <> auth.uid()
    AND (
      auth_has_role('Super_Administrator')
      OR NOT EXISTS (
        SELECT 1 FROM roles r WHERE r.id = role_id AND r.name = 'Super_Administrator'
      )
    )
  );

-- ============================================================================
-- 5. VEHICLES, IMAGES, VIDEOS
-- ============================================================================

DROP POLICY IF EXISTS "Anyone can view available vehicles" ON vehicles;
DROP POLICY IF EXISTS "Admins can view all vehicles" ON vehicles;
DROP POLICY IF EXISTS "Admins can insert vehicles" ON vehicles;
DROP POLICY IF EXISTS "Admins can update vehicles" ON vehicles;
DROP POLICY IF EXISTS "Admins can delete vehicles" ON vehicles;
DROP POLICY IF EXISTS "vehicles_select_public" ON vehicles;
DROP POLICY IF EXISTS "vehicles_select_staff" ON vehicles;
DROP POLICY IF EXISTS "vehicles_insert_staff" ON vehicles;
DROP POLICY IF EXISTS "vehicles_update_staff" ON vehicles;
DROP POLICY IF EXISTS "vehicles_delete_staff" ON vehicles;

CREATE POLICY "vehicles_select_public" ON vehicles FOR SELECT
  USING (is_available = TRUE);
CREATE POLICY "vehicles_select_staff" ON vehicles FOR SELECT
  USING (auth_has_permission('vehicles.read'));
CREATE POLICY "vehicles_insert_staff" ON vehicles FOR INSERT
  WITH CHECK (auth_has_permission('vehicles.create'));
CREATE POLICY "vehicles_update_staff" ON vehicles FOR UPDATE
  USING (auth_has_permission('vehicles.update'))
  WITH CHECK (auth_has_permission('vehicles.update'));
CREATE POLICY "vehicles_delete_staff" ON vehicles FOR DELETE
  USING (auth_has_permission('vehicles.delete'));

DROP POLICY IF EXISTS "Anyone can view vehicle images" ON vehicle_images;
DROP POLICY IF EXISTS "Admins can manage vehicle images" ON vehicle_images;
DROP POLICY IF EXISTS "vehicle_images_select_public" ON vehicle_images;
DROP POLICY IF EXISTS "vehicle_images_manage_staff" ON vehicle_images;

CREATE POLICY "vehicle_images_select_public" ON vehicle_images FOR SELECT
  USING (TRUE);
CREATE POLICY "vehicle_images_manage_staff" ON vehicle_images FOR ALL
  USING (auth_has_permission('vehicles.manage_images'))
  WITH CHECK (auth_has_permission('vehicles.manage_images'));

DROP POLICY IF EXISTS "Anyone can view vehicle videos" ON vehicle_videos;
DROP POLICY IF EXISTS "Admins can manage vehicle videos" ON vehicle_videos;
DROP POLICY IF EXISTS "vehicle_videos_select_public" ON vehicle_videos;
DROP POLICY IF EXISTS "vehicle_videos_manage_staff" ON vehicle_videos;

CREATE POLICY "vehicle_videos_select_public" ON vehicle_videos FOR SELECT
  USING (TRUE);
CREATE POLICY "vehicle_videos_manage_staff" ON vehicle_videos FOR ALL
  USING (auth_has_permission('vehicles.manage_images'))
  WITH CHECK (auth_has_permission('vehicles.manage_images'));

-- ============================================================================
-- 6. BOOKINGS AND BOOKING_EXTRAS
-- ============================================================================

DROP POLICY IF EXISTS "Customers can view own bookings" ON bookings;
DROP POLICY IF EXISTS "Customers can create bookings" ON bookings;
DROP POLICY IF EXISTS "Customers can update own pending bookings" ON bookings;
DROP POLICY IF EXISTS "Admins can view all bookings" ON bookings;
DROP POLICY IF EXISTS "Admins can update all bookings" ON bookings;
DROP POLICY IF EXISTS "bookings_select_own" ON bookings;
DROP POLICY IF EXISTS "bookings_select_staff" ON bookings;
DROP POLICY IF EXISTS "bookings_insert_staff" ON bookings;
DROP POLICY IF EXISTS "bookings_update_staff" ON bookings;
DROP POLICY IF EXISTS "bookings_delete_staff" ON bookings;

-- Customers can only read their own bookings. Creation, price, status and
-- payment changes by customers are server-side (service role) only (Req 3.4).
CREATE POLICY "bookings_select_own" ON bookings FOR SELECT
  USING (customer_id = auth.uid());

CREATE POLICY "bookings_select_staff" ON bookings FOR SELECT
  USING (auth_has_permission('bookings.read') AND NOT auth_is_assigned_only());

CREATE POLICY "bookings_insert_staff" ON bookings FOR INSERT
  WITH CHECK (auth_has_permission('bookings.create'));

CREATE POLICY "bookings_update_staff" ON bookings FOR UPDATE
  USING (auth_has_permission('bookings.update') AND NOT auth_is_assigned_only())
  WITH CHECK (auth_has_permission('bookings.update'));

CREATE POLICY "bookings_delete_staff" ON bookings FOR DELETE
  USING (auth_has_permission('bookings.delete'));

-- Column guard for user sessions (RLS cannot restrict columns).
-- Price and payment columns need finance.manage; status needs a booking
-- permission; inserts need bookings.create plus finance.manage. Everything is
-- compared through to_jsonb so columns added by later migrations that are
-- listed below are covered automatically (absent keys compare as equal).
CREATE OR REPLACE FUNCTION guard_booking_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  guarded_keys TEXT[] := ARRAY[
    'base_price', 'extras_price', 'seasonal_multiplier', 'loyalty_discount',
    'total_amount', 'guest_info', 'payment_plan', 'outstanding_amount',
    'discount_code_id'
  ];
  k TEXT;
  old_j JSONB;
  new_j JSONB;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT (auth_has_permission('bookings.create') AND auth_has_permission('finance.manage')) THEN
      RAISE EXCEPTION 'bookings: price, status and payment fields cannot be set from a user session'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  old_j := to_jsonb(OLD);
  new_j := to_jsonb(NEW);

  FOREACH k IN ARRAY guarded_keys LOOP
    IF (new_j -> k) IS DISTINCT FROM (old_j -> k)
       AND NOT auth_has_permission('finance.manage') THEN
      RAISE EXCEPTION 'bookings: % cannot be changed from this user session', k
        USING ERRCODE = '42501';
    END IF;
  END LOOP;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (
       auth_has_permission('bookings.update')
       OR auth_has_permission('bookings.approve')
       OR auth_has_permission('bookings.cancel')
     ) THEN
    RAISE EXCEPTION 'bookings: status cannot be changed from this user session'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_booking_privileged_columns ON bookings;
CREATE TRIGGER guard_booking_privileged_columns
  BEFORE INSERT OR UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION guard_booking_privileged_columns();

DROP POLICY IF EXISTS "Customers can view own booking extras" ON booking_extras;
DROP POLICY IF EXISTS "Customers can insert own booking extras" ON booking_extras;
DROP POLICY IF EXISTS "Admins can manage all booking extras" ON booking_extras;
DROP POLICY IF EXISTS "booking_extras_select_own" ON booking_extras;
DROP POLICY IF EXISTS "booking_extras_select_staff" ON booking_extras;
DROP POLICY IF EXISTS "booking_extras_manage_staff" ON booking_extras;

-- Extras carry prices, so customers get read access only.
CREATE POLICY "booking_extras_select_own" ON booking_extras FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = booking_extras.booking_id AND b.customer_id = auth.uid()
    )
  );

CREATE POLICY "booking_extras_select_staff" ON booking_extras FOR SELECT
  USING (auth_has_permission('bookings.read') AND NOT auth_is_assigned_only());

CREATE POLICY "booking_extras_manage_staff" ON booking_extras FOR ALL
  USING (auth_has_permission('bookings.update') AND auth_has_permission('finance.manage'))
  WITH CHECK (auth_has_permission('bookings.update') AND auth_has_permission('finance.manage'));

-- ============================================================================
-- 7. REVIEWS
-- ============================================================================

DROP POLICY IF EXISTS "Anyone can view reviews" ON reviews;
DROP POLICY IF EXISTS "Customers can create reviews for own bookings" ON reviews;
DROP POLICY IF EXISTS "Customers can update own reviews" ON reviews;
DROP POLICY IF EXISTS "Admins can delete reviews" ON reviews;
DROP POLICY IF EXISTS "reviews_select_public" ON reviews;
DROP POLICY IF EXISTS "reviews_insert_own" ON reviews;
DROP POLICY IF EXISTS "reviews_update_own" ON reviews;
DROP POLICY IF EXISTS "reviews_delete_staff" ON reviews;

CREATE POLICY "reviews_select_public" ON reviews FOR SELECT
  USING (TRUE);

-- bookings is read through its own RLS (customer sees own rows) so no profiles lookup occurs.
CREATE POLICY "reviews_insert_own" ON reviews FOR INSERT
  WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = booking_id
        AND b.customer_id = auth.uid()
        AND b.vehicle_id = reviews.vehicle_id
        AND b.status = 'completed'
    )
  );

CREATE POLICY "reviews_update_own" ON reviews FOR UPDATE
  USING (customer_id = auth.uid())
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "reviews_delete_staff" ON reviews FOR DELETE
  USING (auth_has_permission('reviews.delete'));

-- ============================================================================
-- 8. LOYALTY TRANSACTIONS (read-only to sessions)
-- ============================================================================

DROP POLICY IF EXISTS "Customers can view own loyalty transactions" ON loyalty_transactions;
DROP POLICY IF EXISTS "Admins can view all loyalty transactions" ON loyalty_transactions;
DROP POLICY IF EXISTS "loyalty_transactions_select_own" ON loyalty_transactions;
DROP POLICY IF EXISTS "loyalty_transactions_select_staff" ON loyalty_transactions;

CREATE POLICY "loyalty_transactions_select_own" ON loyalty_transactions FOR SELECT
  USING (customer_id = auth.uid());
CREATE POLICY "loyalty_transactions_select_staff" ON loyalty_transactions FOR SELECT
  USING (auth_has_permission('customers.read'));

-- ============================================================================
-- 9. SUPPORT TICKETS
-- ============================================================================

DROP POLICY IF EXISTS "Customers can view own tickets" ON support_tickets;
DROP POLICY IF EXISTS "Customers can create tickets" ON support_tickets;
DROP POLICY IF EXISTS "Admins can view all tickets" ON support_tickets;
DROP POLICY IF EXISTS "Admins can update all tickets" ON support_tickets;
DROP POLICY IF EXISTS "support_tickets_select_own" ON support_tickets;
DROP POLICY IF EXISTS "support_tickets_insert_own" ON support_tickets;
DROP POLICY IF EXISTS "support_tickets_select_staff" ON support_tickets;
DROP POLICY IF EXISTS "support_tickets_update_staff" ON support_tickets;

CREATE POLICY "support_tickets_select_own" ON support_tickets FOR SELECT
  USING (customer_id = auth.uid());

-- Customers cannot seed internal notes or pre-set a non-open status.
CREATE POLICY "support_tickets_insert_own" ON support_tickets FOR INSERT
  WITH CHECK (
    customer_id = auth.uid()
    AND status = 'open'
    AND (internal_notes IS NULL OR internal_notes = '[]'::jsonb)
  );

CREATE POLICY "support_tickets_select_staff" ON support_tickets FOR SELECT
  USING (auth_has_permission('support.manage') OR auth_has_permission('support.respond'));

CREATE POLICY "support_tickets_update_staff" ON support_tickets FOR UPDATE
  USING (auth_has_permission('support.manage') OR auth_has_permission('support.respond'))
  WITH CHECK (auth_has_permission('support.manage') OR auth_has_permission('support.respond'));

-- ============================================================================
-- 10. GPS LOCATIONS
-- ============================================================================

DROP POLICY IF EXISTS "Customers can view GPS for own bookings" ON gps_locations;
DROP POLICY IF EXISTS "Admins can view all GPS locations" ON gps_locations;
DROP POLICY IF EXISTS "gps_locations_select_own" ON gps_locations;
DROP POLICY IF EXISTS "gps_locations_select_staff" ON gps_locations;

CREATE POLICY "gps_locations_select_own" ON gps_locations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = gps_locations.booking_id AND b.customer_id = auth.uid()
    )
  );
CREATE POLICY "gps_locations_select_staff" ON gps_locations FOR SELECT
  USING (auth_has_permission('bookings.read') AND NOT auth_is_assigned_only());

-- ============================================================================
-- 11. STAFF-ONLY OPERATIONAL TABLES
-- ============================================================================

DROP POLICY IF EXISTS "Admins full access to seasonal_pricing" ON seasonal_pricing;
DROP POLICY IF EXISTS "seasonal_pricing_manage_staff" ON seasonal_pricing;
CREATE POLICY "seasonal_pricing_manage_staff" ON seasonal_pricing FOR ALL
  USING (auth_has_permission('pricing.manage'))
  WITH CHECK (auth_has_permission('pricing.manage'));

DROP POLICY IF EXISTS "Admins full access to drivers" ON drivers;
DROP POLICY IF EXISTS "drivers_select_staff" ON drivers;
DROP POLICY IF EXISTS "drivers_insert_staff" ON drivers;
DROP POLICY IF EXISTS "drivers_update_staff" ON drivers;
DROP POLICY IF EXISTS "drivers_delete_staff" ON drivers;
CREATE POLICY "drivers_select_staff" ON drivers FOR SELECT
  USING (auth_has_permission('drivers.read'));
CREATE POLICY "drivers_insert_staff" ON drivers FOR INSERT
  WITH CHECK (auth_has_permission('drivers.create'));
CREATE POLICY "drivers_update_staff" ON drivers FOR UPDATE
  USING (auth_has_permission('drivers.update'))
  WITH CHECK (auth_has_permission('drivers.update'));
CREATE POLICY "drivers_delete_staff" ON drivers FOR DELETE
  USING (auth_has_permission('drivers.delete'));

DROP POLICY IF EXISTS "Admins full access to maintenance_records" ON maintenance_records;
DROP POLICY IF EXISTS "maintenance_records_select_staff" ON maintenance_records;
DROP POLICY IF EXISTS "maintenance_records_manage_staff" ON maintenance_records;
CREATE POLICY "maintenance_records_select_staff" ON maintenance_records FOR SELECT
  USING (auth_has_permission('maintenance.read') OR auth_has_permission('maintenance.manage'));
CREATE POLICY "maintenance_records_manage_staff" ON maintenance_records FOR ALL
  USING (auth_has_permission('maintenance.manage'))
  WITH CHECK (auth_has_permission('maintenance.manage'));

DROP POLICY IF EXISTS "Admins full access to partners" ON partners;
DROP POLICY IF EXISTS "partners_select_staff" ON partners;
DROP POLICY IF EXISTS "partners_insert_staff" ON partners;
DROP POLICY IF EXISTS "partners_update_staff" ON partners;
DROP POLICY IF EXISTS "partners_delete_staff" ON partners;
CREATE POLICY "partners_select_staff" ON partners FOR SELECT
  USING (auth_has_permission('partners.read'));
CREATE POLICY "partners_insert_staff" ON partners FOR INSERT
  WITH CHECK (auth_has_permission('partners.create'));
CREATE POLICY "partners_update_staff" ON partners FOR UPDATE
  USING (auth_has_permission('partners.update'))
  WITH CHECK (auth_has_permission('partners.update'));
CREATE POLICY "partners_delete_staff" ON partners FOR DELETE
  USING (auth_has_permission('partners.delete'));

-- Provider webhook payloads are written by the service role only.
DROP POLICY IF EXISTS "Admins full access to webhooks" ON webhooks;
DROP POLICY IF EXISTS "webhooks_select_staff" ON webhooks;
CREATE POLICY "webhooks_select_staff" ON webhooks FOR SELECT
  USING (auth_has_permission('payments.view'));

-- ============================================================================
-- 12. ACTIVITY / AUDIT AND ERROR LOGS (append-only for sessions)
-- ============================================================================

DROP POLICY IF EXISTS "Admins full access to activity_logs" ON activity_logs;
DROP POLICY IF EXISTS "activity_logs_select_staff" ON activity_logs;
DROP POLICY IF EXISTS "activity_logs_insert_staff" ON activity_logs;
CREATE POLICY "activity_logs_select_staff" ON activity_logs FOR SELECT
  USING (auth_has_permission('audit.view'));
-- Staff may append their own entries; no UPDATE or DELETE policy exists.
CREATE POLICY "activity_logs_insert_staff" ON activity_logs FOR INSERT
  WITH CHECK (auth_is_staff() AND admin_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view all error logs" ON error_logs;
DROP POLICY IF EXISTS "error_logs_select_staff" ON error_logs;
CREATE POLICY "error_logs_select_staff" ON error_logs FOR SELECT
  TO authenticated
  USING (auth_has_permission('audit.view'));
-- "System can insert error logs" (TO service_role) from 002 is unchanged.

-- ============================================================================
-- 13. STORAGE POLICIES (vehicle images and videos)
-- ============================================================================

DROP POLICY IF EXISTS "Authenticated users can upload vehicle images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete vehicle images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update vehicle images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload vehicle videos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete vehicle videos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update vehicle videos" ON storage.objects;
DROP POLICY IF EXISTS "vehicle_media_insert_staff" ON storage.objects;
DROP POLICY IF EXISTS "vehicle_media_update_staff" ON storage.objects;
DROP POLICY IF EXISTS "vehicle_media_delete_staff" ON storage.objects;

CREATE POLICY "vehicle_media_insert_staff" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('vehicle-images', 'vehicle-videos')
    AND auth_has_permission('vehicles.manage_images')
  );

CREATE POLICY "vehicle_media_update_staff" ON storage.objects FOR UPDATE
  USING (
    bucket_id IN ('vehicle-images', 'vehicle-videos')
    AND auth_has_permission('vehicles.manage_images')
  );

CREATE POLICY "vehicle_media_delete_staff" ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('vehicle-images', 'vehicle-videos')
    AND auth_has_permission('vehicles.manage_images')
  );
