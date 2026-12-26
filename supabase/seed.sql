-- ============================================================================
-- Hilton-Rides Seed Data
-- Comprehensive demo content for development and testing
-- Requirements: 55.1, 2.1, 4.1
-- ============================================================================

-- This seed script is idempotent - it can be run multiple times safely
-- It will delete existing seed data and recreate it

BEGIN;

-- ============================================================================
-- CLEANUP: Remove existing seed data (in reverse dependency order)
-- ============================================================================

-- audit_logs is append-only (migration 006); seed rows are not cleaned up.
DELETE FROM gps_locations WHERE booking_id IN (
  SELECT id FROM bookings WHERE customer_id IN (
    SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
  )
);
DELETE FROM loyalty_transactions WHERE customer_id IN (
  SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
);
DELETE FROM reviews WHERE customer_id IN (
  SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
);
DELETE FROM booking_extras WHERE booking_id IN (
  SELECT id FROM bookings WHERE customer_id IN (
    SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
  )
);
DELETE FROM bookings WHERE customer_id IN (
  SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
);
DELETE FROM maintenance_records;
-- The sample catalogue (is_sample, sample_key) belongs to migration 020, not
-- to this seed, so it is kept. vehicle_images rows cascade with their vehicle.
DELETE FROM vehicles WHERE NOT is_sample;
DELETE FROM drivers;
DELETE FROM seasonal_pricing;
DELETE FROM partners;
DELETE FROM support_tickets WHERE customer_id IN (
  SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
);
DELETE FROM profiles WHERE email LIKE '%@hiltonrides-demo.com';
-- Demo auth users (user_roles rows cascade from auth.users)
DELETE FROM auth.identities WHERE user_id IN (
  SELECT id FROM auth.users WHERE email LIKE '%@hiltonrides-demo.com'
);
DELETE FROM auth.users WHERE email LIKE '%@hiltonrides-demo.com';

-- ============================================================================
-- DEMO AUTH USERS (auth.users + auth.identities)
-- Password for all demo users: Demo123!@#
-- profiles.id references auth.users(id), so these must exist first.
-- Inserting here fires migration 004's on_auth_user_created trigger, which
-- grants every user the Customer role (fixed up for the admin below).
-- ============================================================================

INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
SELECT
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Demo123!@#', extensions.gen_salt('bf')), NOW(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name),
  NOW(), NOW(), '', '', '', ''
FROM (VALUES
  ('00000000-0000-0000-0000-000000000001'::uuid, 'admin@hiltonrides-demo.com', 'Admin User'),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'john.doe@hiltonrides-demo.com', 'John Doe'),
  ('00000000-0000-0000-0000-000000000003'::uuid, 'jane.smith@hiltonrides-demo.com', 'Jane Smith'),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'michael.johnson@hiltonrides-demo.com', 'Michael Johnson'),
  ('00000000-0000-0000-0000-000000000005'::uuid, 'sarah.williams@hiltonrides-demo.com', 'Sarah Williams'),
  ('00000000-0000-0000-0000-000000000006'::uuid, 'david.brown@hiltonrides-demo.com', 'David Brown')
) AS u(id, email, full_name)
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (
  id, provider_id, user_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
)
SELECT
  gen_random_uuid(), au.id::text, au.id,
  jsonb_build_object('sub', au.id::text, 'email', au.email, 'email_verified', true),
  'email', NOW(), NOW(), NOW()
FROM auth.users au
WHERE au.email LIKE '%@hiltonrides-demo.com'
  AND NOT EXISTS (
    SELECT 1 FROM auth.identities i WHERE i.user_id = au.id AND i.provider = 'email'
  );

-- ============================================================================
-- SAMPLE USERS (Profiles)
-- ids match the auth.users rows created above
-- ============================================================================

-- Admin User
INSERT INTO profiles (id, email, phone, full_name, role, loyalty_points, loyalty_tier, preferences)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'admin@hiltonrides-demo.com', '+2348012345001', 'Admin User', 'admin', 0, 'bronze', '{"notifications": {"email": true, "sms": true}}')
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email, phone = EXCLUDED.phone, full_name = EXCLUDED.full_name,
  role = EXCLUDED.role, loyalty_points = EXCLUDED.loyalty_points,
  loyalty_tier = EXCLUDED.loyalty_tier, preferences = EXCLUDED.preferences;

-- RBAC (migration 004): admin gets Administrator only, not the default Customer role
INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT '00000000-0000-0000-0000-000000000001', r.id, NULL
FROM roles r WHERE r.name = 'Administrator'
ON CONFLICT DO NOTHING;

DELETE FROM user_roles
WHERE user_id = '00000000-0000-0000-0000-000000000001'
  AND role_id = (SELECT id FROM roles WHERE name = 'Customer');

-- Customer Users with varying loyalty tiers
INSERT INTO profiles (id, email, phone, full_name, role, loyalty_points, loyalty_tier, preferences)
VALUES 
  ('00000000-0000-0000-0000-000000000002', 'john.doe@hiltonrides-demo.com', '+2348012345002', 'John Doe', 'customer', 12500, 'platinum', '{"notifications": {"email": true, "sms": true}}'),
  ('00000000-0000-0000-0000-000000000003', 'jane.smith@hiltonrides-demo.com', '+2348012345003', 'Jane Smith', 'customer', 6800, 'gold', '{"notifications": {"email": true, "sms": false}}'),
  ('00000000-0000-0000-0000-000000000004', 'michael.johnson@hiltonrides-demo.com', '+2348012345004', 'Michael Johnson', 'customer', 3200, 'silver', '{"notifications": {"email": true, "sms": true}}'),
  ('00000000-0000-0000-0000-000000000005', 'sarah.williams@hiltonrides-demo.com', '+2348012345005', 'Sarah Williams', 'customer', 1500, 'bronze', '{"notifications": {"email": false, "sms": true}}'),
  ('00000000-0000-0000-0000-000000000006', 'david.brown@hiltonrides-demo.com', '+2348012345006', 'David Brown', 'customer', 800, 'bronze', '{"notifications": {"email": true, "sms": true}}')
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email, phone = EXCLUDED.phone, full_name = EXCLUDED.full_name,
  role = EXCLUDED.role, loyalty_points = EXCLUDED.loyalty_points,
  loyalty_tier = EXCLUDED.loyalty_tier, preferences = EXCLUDED.preferences;

-- RBAC: ensure the Customer role for demo customers (normally added by migration 004 triggers)
INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT p.id, r.id, NULL
FROM profiles p CROSS JOIN roles r
WHERE p.role = 'customer' AND p.email LIKE '%@hiltonrides-demo.com' AND r.name = 'Customer'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- SAMPLE DRIVERS
-- ============================================================================

INSERT INTO drivers (id, full_name, phone, license_number, status, availability)
VALUES 
  ('10000000-0000-0000-0000-000000000001', 'Emmanuel Okafor', '+2348091234501', 'ABJ-DRV-001-2024', 'available', '{"monday": true, "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": true, "sunday": false}'),
  ('10000000-0000-0000-0000-000000000002', 'Chioma Adeyemi', '+2348091234502', 'ABJ-DRV-002-2024', 'available', '{"monday": true, "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false}'),
  ('10000000-0000-0000-0000-000000000003', 'Ibrahim Musa', '+2348091234503', 'ABJ-DRV-003-2024', 'assigned', '{"monday": true, "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": true, "sunday": true}'),
  ('10000000-0000-0000-0000-000000000004', 'Grace Nwosu', '+2348091234504', 'ABJ-DRV-004-2024', 'available', '{"monday": false, "tuesday": false, "wednesday": true, "thursday": true, "friday": true, "saturday": true, "sunday": true}'),
  ('10000000-0000-0000-0000-000000000005', 'Ahmed Bello', '+2348091234505', 'ABJ-DRV-005-2024', 'off_duty', '{"monday": true, "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false}');

-- ============================================================================
-- SAMPLE VEHICLES (Luxury Fleet)
-- ============================================================================

INSERT INTO vehicles (id, brand, model, year, type, passengers, transmission, price_per_day, description, specifications, is_featured, is_available)
VALUES 
  -- Featured Luxury Vehicles
  (
    '20000000-0000-0000-0000-000000000001',
    'Mercedes-Benz',
    'S-Class S500',
    2024,
    'luxury',
    5,
    'automatic',
    85000.00,
    'Experience ultimate luxury with the Mercedes-Benz S-Class. This flagship sedan combines cutting-edge technology, supreme comfort, and elegant design. Perfect for business executives and special occasions.',
    '{"engine": "3.0L Inline-6 Turbo", "horsepower": "429 hp", "features": ["Massage Seats", "Burmester Sound System", "Ambient Lighting", "Panoramic Sunroof", "Advanced Driver Assistance"], "color": "Obsidian Black", "interior": "Nappa Leather"}'::jsonb,
    true,
    true
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    'BMW',
    '7 Series 750i',
    2024,
    'luxury',
    5,
    'automatic',
    80000.00,
    'The BMW 7 Series delivers unparalleled driving dynamics with luxurious comfort. Featuring innovative technology and sophisticated design, it''s the perfect choice for discerning travelers.',
    '{"engine": "4.4L V8 Twin-Turbo", "horsepower": "523 hp", "features": ["Executive Lounge Seating", "Bowers & Wilkins Audio", "Gesture Control", "Laser Headlights", "Sky Lounge Panoramic Roof"], "color": "Tanzanite Blue", "interior": "Merino Leather"}'::jsonb,
    true,
    true
  ),
  (
    '20000000-0000-0000-0000-000000000003',
    'Range Rover',
    'Autobiography',
    2024,
    'suv',
    7,
    'automatic',
    95000.00,
    'The Range Rover Autobiography represents the pinnacle of luxury SUVs. With commanding presence and refined elegance, it offers exceptional comfort for both city and countryside journeys.',
    '{"engine": "5.0L V8 Supercharged", "horsepower": "518 hp", "features": ["Four-Zone Climate Control", "Meridian Signature Sound", "Adaptive Cruise Control", "Terrain Response 2", "Sliding Panoramic Roof"], "color": "Santorini Black", "interior": "Windsor Leather"}'::jsonb,
    true,
    true
  ),
  -- Premium Sedans
  (
    '20000000-0000-0000-0000-000000000004',
    'Audi',
    'A8 L',
    2023,
    'luxury',
    5,
    'automatic',
    75000.00,
    'The Audi A8 L combines progressive design with advanced technology. Its spacious interior and smooth ride make it ideal for executive travel and special events.',
    '{"engine": "3.0L V6 TFSI", "horsepower": "335 hp", "features": ["Matrix LED Headlights", "Bang & Olufsen 3D Sound", "Audi Virtual Cockpit", "Massage Seats", "Predictive Suspension"], "color": "Mythos Black", "interior": "Valcona Leather"}'::jsonb,
    false,
    true
  ),
  (
    '20000000-0000-0000-0000-000000000005',
    'Lexus',
    'LS 500',
    2023,
    'luxury',
    5,
    'automatic',
    70000.00,
    'The Lexus LS 500 offers Japanese craftsmanship at its finest. Known for reliability and comfort, it provides a serene driving experience with attention to every detail.',
    '{"engine": "3.5L V6 Twin-Turbo", "horsepower": "416 hp", "features": ["Kiriko Glass Trim", "Mark Levinson Audio", "Climate Concierge", "Shiatsu Massage Seats", "Head-Up Display"], "color": "Sonic Silver", "interior": "Semi-Aniline Leather"}'::jsonb,
    false,
    true
  ),
  -- Luxury SUVs
  (
    '20000000-0000-0000-0000-000000000006',
    'Cadillac',
    'Escalade ESV',
    2024,
    'suv',
    8,
    'automatic',
    90000.00,
    'The Cadillac Escalade ESV is the ultimate luxury SUV for large groups. With three rows of spacious seating and cutting-edge technology, it''s perfect for family trips or corporate events.',
    '{"engine": "6.2L V8", "horsepower": "420 hp", "features": ["38-inch Curved OLED Display", "AKG Studio Audio", "Super Cruise", "Power-Folding Third Row", "Magnetic Ride Control"], "color": "Black Raven", "interior": "Jet Black Leather"}'::jsonb,
    false,
    true
  ),
  (
    '20000000-0000-0000-0000-000000000007',
    'Mercedes-Benz',
    'GLS 600 Maybach',
    2024,
    'suv',
    7,
    'automatic',
    120000.00,
    'The Mercedes-Maybach GLS 600 redefines luxury SUV standards. With Maybach''s signature elegance and SUV versatility, it offers an unmatched premium experience.',
    '{"engine": "4.0L V8 Biturbo", "horsepower": "550 hp", "features": ["Executive Rear Seats", "Burmester High-End 3D Surround Sound", "MBUX Infotainment", "E-Active Body Control", "Refrigerator Compartment"], "color": "Obsidian Black", "interior": "Nappa Leather with Maybach Trim"}'::jsonb,
    true,
    true
  ),
  -- Limousines
  (
    '20000000-0000-0000-0000-000000000008',
    'Lincoln',
    'Continental Limousine',
    2023,
    'limousine',
    10,
    'automatic',
    150000.00,
    'The Lincoln Continental Limousine is designed for grand entrances and special celebrations. With extended wheelbase and luxurious amenities, it''s perfect for weddings and VIP events.',
    '{"engine": "3.0L V6 Twin-Turbo", "horsepower": "400 hp", "features": ["Bar Service Area", "Fiber Optic Lighting", "Premium Sound System", "Privacy Partition", "Champagne Cooler"], "color": "Diamond Black", "interior": "Premium Leather with Wood Accents"}'::jsonb,
    false,
    true
  ),
  -- Executive Sedans
  (
    '20000000-0000-0000-0000-000000000009',
    'Genesis',
    'G90',
    2023,
    'sedan',
    5,
    'automatic',
    65000.00,
    'The Genesis G90 offers exceptional value in the luxury sedan segment. With refined styling and advanced features, it provides a premium experience at an accessible price point.',
    '{"engine": "3.5L V6 Twin-Turbo", "horsepower": "375 hp", "features": ["Ergo Motion Seats", "Lexicon Audio", "Highway Driving Assist", "Smart Posture Care", "Nappa Leather"], "color": "Uyuni White", "interior": "Nappa Leather"}'::jsonb,
    false,
    true
  ),
  (
    '20000000-0000-0000-0000-000000000010',
    'Jaguar',
    'XJ Portfolio',
    2023,
    'sedan',
    5,
    'automatic',
    72000.00,
    'The Jaguar XJ Portfolio combines British elegance with modern performance. Its distinctive design and refined interior make it a standout choice for luxury travel.',
    '{"engine": "3.0L V6 Supercharged", "horsepower": "340 hp", "features": ["Meridian Surround Sound", "Adaptive Dynamics", "Soft-Close Doors", "Mood Lighting", "Rear Executive Seating"], "color": "Santorini Black", "interior": "Windsor Leather"}'::jsonb,
    false,
    true
  ),
  -- Additional Premium Options
  (
    '20000000-0000-0000-0000-000000000011',
    'Porsche',
    'Panamera 4S',
    2024,
    'sedan',
    4,
    'automatic',
    88000.00,
    'The Porsche Panamera 4S delivers sports car performance in a luxury sedan package. Perfect for those who demand both excitement and comfort in their travels.',
    '{"engine": "2.9L V6 Twin-Turbo", "horsepower": "443 hp", "features": ["Sport Chrono Package", "Bose Surround Sound", "Adaptive Air Suspension", "Porsche Communication Management", "14-Way Power Seats"], "color": "Jet Black Metallic", "interior": "Black/Bordeaux Leather"}'::jsonb,
    false,
    true
  ),
  (
    '20000000-0000-0000-0000-000000000012',
    'Bentley',
    'Flying Spur',
    2024,
    'luxury',
    5,
    'automatic',
    180000.00,
    'The Bentley Flying Spur represents the pinnacle of British luxury. Handcrafted with meticulous attention to detail, it offers an unrivaled combination of performance and opulence.',
    '{"engine": "6.0L W12 Twin-Turbo", "horsepower": "626 hp", "features": ["Naim for Bentley Audio", "Rotating Display", "Mood Lighting", "Ventilated Massage Seats", "Diamond-Quilted Leather"], "color": "Onyx Black", "interior": "Beluga with Hotspur Accents"}'::jsonb,
    true,
    true
  );

-- ============================================================================
-- VEHICLE IMAGES (Requirement 11.7; consistent with migrations 020 and 021)
-- The legacy /images/vehicles/*.jpg files never existed. As migration 020
-- does for a repaired database, the Mercedes-Benz S-Class and the Range Rover
-- receive the Wikimedia images (with view and attribution) of the matching
-- sample catalogue entry, which migration 021 has already rewritten to
-- standard thumbnails. The other demo vehicles have no matching catalogue
-- model and no image rows, so the UI shows the brand placeholder.
-- ============================================================================
INSERT INTO vehicle_images (vehicle_id, image_url, display_order, is_primary, image_view, attribution)
SELECT m.vehicle_id,
       si.image_url,
       si.display_order,
       si.is_primary,
       si.image_view,
       si.attribution
FROM (VALUES
  ('20000000-0000-0000-0000-000000000001'::uuid, 'mercedes-benz-s-class-w223-s350d'),
  ('20000000-0000-0000-0000-000000000003'::uuid, 'range-rover-l460-swb-p530')
) AS m(vehicle_id, sample_key)
JOIN vehicles s ON s.sample_key = m.sample_key AND s.is_sample
JOIN vehicle_images si ON si.vehicle_id = s.id
ON CONFLICT (vehicle_id, image_url) DO NOTHING;

-- ============================================================================
-- SEASONAL PRICING
-- ============================================================================

INSERT INTO seasonal_pricing (id, name, start_date, end_date, multiplier, is_active)
VALUES 
  ('30000000-0000-0000-0000-000000000001', 'Christmas & New Year Peak', '2024-12-20', '2025-01-05', 1.50, true),
  ('30000000-0000-0000-0000-000000000002', 'Easter Holiday', '2025-04-15', '2025-04-21', 1.30, true),
  ('30000000-0000-0000-0000-000000000003', 'Summer Peak Season', '2025-07-01', '2025-08-31', 1.25, true),
  ('30000000-0000-0000-0000-000000000004', 'Independence Day Weekend', '2025-09-30', '2025-10-02', 1.40, true),
  ('30000000-0000-0000-0000-000000000005', 'Weekend Premium', '2025-01-01', '2025-12-31', 1.15, false);

-- ============================================================================
-- PARTNERS
-- ============================================================================

INSERT INTO partners (id, name, contact_email, contact_phone, commission_rate, status)
VALUES 
  ('40000000-0000-0000-0000-000000000001', 'Transcorp Hilton Hotel Abuja', 'concierge@transcorphilton.com', '+2349012345678', 10.00, 'active'),
  ('40000000-0000-0000-0000-000000000002', 'Abuja Business Travel Services', 'info@abujatravel.com', '+2349012345679', 8.50, 'active'),
  ('40000000-0000-0000-0000-000000000003', 'Elite Corporate Solutions', 'contact@elitecorp.ng', '+2349012345680', 12.00, 'active'),
  ('40000000-0000-0000-0000-000000000004', 'Luxury Events Nigeria', 'events@luxuryng.com', '+2349012345681', 15.00, 'active');

-- ============================================================================
-- SAMPLE BOOKINGS (Past, Active, and Upcoming)
-- ============================================================================

INSERT INTO bookings (id, reference_number, customer_id, vehicle_id, driver_id, start_date, end_date, base_price, extras_price, seasonal_multiplier, loyalty_discount, total_amount, status, chauffeur_requested, guest_info, partner_id)
VALUES 
  -- Completed bookings (for reviews)
  (
    '50000000-0000-0000-0000-000000000001',
    'HR-20240115-ABC123',
    '00000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    '2024-01-15',
    '2024-01-18',
    255000.00,
    15000.00,
    1.00,
    5000.00,
    265000.00,
    'completed',
    true,
    '{"room_number": "1205", "flight_number": "BA075", "special_requests": "Airport pickup at 6 AM"}'::jsonb,
    '40000000-0000-0000-0000-000000000001'
  ),
  (
    '50000000-0000-0000-0000-000000000002',
    'HR-20240210-DEF456',
    '00000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000002',
    '2024-02-10',
    '2024-02-12',
    190000.00,
    8000.00,
    1.00,
    0.00,
    198000.00,
    'completed',
    true,
    '{"room_number": "805", "flight_number": "LH568", "special_requests": "Child seat required"}'::jsonb,
    '40000000-0000-0000-0000-000000000001'
  ),
  (
    '50000000-0000-0000-0000-000000000003',
    'HR-20240305-GHI789',
    '00000000-0000-0000-0000-000000000004',
    '20000000-0000-0000-0000-000000000002',
    null,
    '2024-03-05',
    '2024-03-07',
    160000.00,
    0.00,
    1.00,
    3000.00,
    157000.00,
    'completed',
    false,
    '{"room_number": "1502", "flight_number": "EK785", "special_requests": "None"}'::jsonb,
    null
  ),
  -- Active booking
  (
    '50000000-0000-0000-0000-000000000004',
    'HR-20241215-JKL012',
    '00000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000007',
    '10000000-0000-0000-0000-000000000003',
    CURRENT_DATE - INTERVAL '1 day',
    CURRENT_DATE + INTERVAL '2 days',
    360000.00,
    20000.00,
    1.50,
    7000.00,
    533000.00,
    'active',
    true,
    '{"room_number": "2105", "flight_number": "QR620", "special_requests": "VIP airport transfer"}'::jsonb,
    '40000000-0000-0000-0000-000000000003'
  ),
  -- Upcoming bookings
  (
    '50000000-0000-0000-0000-000000000005',
    'HR-20241220-MNO345',
    '00000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000012',
    null,
    CURRENT_DATE + INTERVAL '5 days',
    CURRENT_DATE + INTERVAL '8 days',
    540000.00,
    25000.00,
    1.50,
    10000.00,
    802500.00,
    'confirmed',
    true,
    '{"room_number": "1805", "flight_number": "AF878", "special_requests": "Champagne service"}'::jsonb,
    '40000000-0000-0000-0000-000000000004'
  ),
  (
    '50000000-0000-0000-0000-000000000006',
    'HR-20241225-PQR678',
    '00000000-0000-0000-0000-000000000005',
    '20000000-0000-0000-0000-000000000006',
    null,
    CURRENT_DATE + INTERVAL '10 days',
    CURRENT_DATE + INTERVAL '12 days',
    180000.00,
    12000.00,
    1.50,
    0.00,
    288000.00,
    'confirmed',
    false,
    '{"room_number": "905", "flight_number": "KL592", "special_requests": "Family trip with 2 children"}'::jsonb,
    null
  ),
  -- Pending booking (payment not completed)
  (
    '50000000-0000-0000-0000-000000000007',
    'HR-20241218-STU901',
    '00000000-0000-0000-0000-000000000006',
    '20000000-0000-0000-0000-000000000004',
    null,
    CURRENT_DATE + INTERVAL '3 days',
    CURRENT_DATE + INTERVAL '5 days',
    150000.00,
    5000.00,
    1.00,
    0.00,
    155000.00,
    'pending',
    false,
    '{"room_number": "1105", "flight_number": "TK1830", "special_requests": "Business meeting transport"}'::jsonb,
    null
  ),
  -- Cancelled booking
  (
    '50000000-0000-0000-0000-000000000008',
    'HR-20240420-VWX234',
    '00000000-0000-0000-0000-000000000004',
    '20000000-0000-0000-0000-000000000005',
    null,
    '2024-04-20',
    '2024-04-23',
    210000.00,
    0.00,
    1.00,
    4000.00,
    206000.00,
    'cancelled',
    false,
    '{"room_number": "1405", "flight_number": "VS412", "special_requests": "Cancelled due to schedule change"}'::jsonb,
    null
  );

-- ============================================================================
-- BOOKING EXTRAS
-- ============================================================================

INSERT INTO booking_extras (booking_id, extra_type, quantity, price)
VALUES 
  ('50000000-0000-0000-0000-000000000001', 'insurance', 1, 10000.00),
  ('50000000-0000-0000-0000-000000000001', 'wifi', 1, 5000.00),
  ('50000000-0000-0000-0000-000000000002', 'child_seat', 1, 5000.00),
  ('50000000-0000-0000-0000-000000000002', 'gps', 1, 3000.00),
  ('50000000-0000-0000-0000-000000000004', 'insurance', 1, 15000.00),
  ('50000000-0000-0000-0000-000000000004', 'phone_charger', 1, 2000.00),
  ('50000000-0000-0000-0000-000000000004', 'wifi', 1, 3000.00),
  ('50000000-0000-0000-0000-000000000005', 'insurance', 1, 20000.00),
  ('50000000-0000-0000-0000-000000000005', 'wifi', 1, 5000.00),
  ('50000000-0000-0000-0000-000000000006', 'child_seat', 2, 10000.00),
  ('50000000-0000-0000-0000-000000000006', 'gps', 1, 2000.00),
  ('50000000-0000-0000-0000-000000000007', 'insurance', 1, 5000.00);

-- ============================================================================
-- REVIEWS
-- ============================================================================

INSERT INTO reviews (booking_id, customer_id, vehicle_id, rating, comment)
VALUES 
  (
    '50000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000001',
    5,
    'Absolutely exceptional service! The Mercedes S-Class was immaculate and the chauffeur was professional and punctual. Perfect for my business trip to Abuja. Highly recommend Hilton-Rides!'
  ),
  (
    '50000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000003',
    5,
    'The Range Rover was perfect for our family trip. Spacious, comfortable, and the driver was excellent with the kids. The booking process was seamless. Will definitely use again!'
  ),
  (
    '50000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000004',
    '20000000-0000-0000-0000-000000000002',
    4,
    'Great experience overall. The BMW 7 Series was luxurious and well-maintained. Only minor issue was a slight delay in pickup, but everything else was perfect. Good value for money.'
  );

-- ============================================================================
-- LOYALTY TRANSACTIONS
-- ============================================================================

INSERT INTO loyalty_transactions (customer_id, booking_id, points_change, transaction_type, description)
VALUES 
  -- John Doe (Platinum tier)
  ('00000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', 5300, 'earned', 'Points earned from booking HR-20240115-ABC123'),
  ('00000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', -5000, 'redeemed', 'Loyalty discount applied to booking'),
  ('00000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', 10660, 'earned', 'Points earned from booking HR-20241215-JKL012'),
  ('00000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', -7000, 'redeemed', 'Loyalty discount applied to booking'),
  ('00000000-0000-0000-0000-000000000002', null, 8540, 'earned', 'Bonus points for reaching Platinum tier'),
  
  -- Jane Smith (Gold tier)
  ('00000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000002', 3960, 'earned', 'Points earned from booking HR-20240210-DEF456'),
  ('00000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000005', 16050, 'earned', 'Points earned from booking HR-20241220-MNO345'),
  ('00000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000005', -10000, 'redeemed', 'Loyalty discount applied to booking'),
  ('00000000-0000-0000-0000-000000000003', null, -3210, 'adjusted', 'Points adjustment for cancelled booking'),
  
  -- Michael Johnson (Silver tier)
  ('00000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000003', 3140, 'earned', 'Points earned from booking HR-20240305-GHI789'),
  ('00000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000003', -3000, 'redeemed', 'Loyalty discount applied to booking'),
  ('00000000-0000-0000-0000-000000000004', null, 3060, 'earned', 'Welcome bonus points'),
  
  -- Sarah Williams (Bronze tier)
  ('00000000-0000-0000-0000-000000000005', null, 1500, 'earned', 'Welcome bonus points');

-- Update profile loyalty points to match transactions
UPDATE profiles SET loyalty_points = 12500 WHERE id = '00000000-0000-0000-0000-000000000002';
UPDATE profiles SET loyalty_points = 6800 WHERE id = '00000000-0000-0000-0000-000000000003';
UPDATE profiles SET loyalty_points = 3200 WHERE id = '00000000-0000-0000-0000-000000000004';
UPDATE profiles SET loyalty_points = 1500 WHERE id = '00000000-0000-0000-0000-000000000005';

-- ============================================================================
-- GPS LOCATIONS (for active booking)
-- ============================================================================

INSERT INTO gps_locations (vehicle_id, booking_id, latitude, longitude, recorded_at)
VALUES 
  -- Recent GPS tracking for active booking
  ('20000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000004', 9.0579, 7.4951, NOW() - INTERVAL '5 minutes'),
  ('20000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000004', 9.0582, 7.4955, NOW() - INTERVAL '3 minutes'),
  ('20000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000004', 9.0585, 7.4960, NOW() - INTERVAL '1 minute'),
  ('20000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000004', 9.0588, 7.4965, NOW());

-- ============================================================================
-- MAINTENANCE RECORDS
-- ============================================================================

INSERT INTO maintenance_records (vehicle_id, start_date, end_date, maintenance_type, notes, status)
VALUES 
  (
    '20000000-0000-0000-0000-000000000005',
    CURRENT_DATE + INTERVAL '15 days',
    CURRENT_DATE + INTERVAL '17 days',
    'Scheduled Service',
    'Regular 10,000 km service - oil change, filter replacement, brake inspection',
    'scheduled'
  ),
  (
    '20000000-0000-0000-0000-000000000009',
    CURRENT_DATE + INTERVAL '20 days',
    CURRENT_DATE + INTERVAL '21 days',
    'Tire Replacement',
    'Replace all four tires - scheduled tire rotation and alignment',
    'scheduled'
  ),
  (
    '20000000-0000-0000-0000-000000000011',
    '2024-11-15',
    '2024-11-17',
    'Major Service',
    'Annual comprehensive service completed - all systems checked',
    'completed'
  ),
  (
    '20000000-0000-0000-0000-000000000008',
    '2024-10-05',
    '2024-10-08',
    'Interior Detailing',
    'Deep cleaning and leather conditioning after wedding event',
    'completed'
  );

-- ============================================================================
-- SUPPORT TICKETS
-- ============================================================================

INSERT INTO support_tickets (customer_id, subject, description, status, priority, internal_notes)
VALUES 
  (
    '00000000-0000-0000-0000-000000000005',
    'Question about chauffeur service',
    'I would like to know if the chauffeur can wait during my business meetings. I have 3 meetings scheduled throughout the day.',
    'resolved',
    'medium',
    '[{"timestamp": "2024-12-10T10:30:00Z", "admin": "Admin User", "note": "Confirmed chauffeur can wait. Additional hourly rate applies."}]'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000006',
    'Booking modification request',
    'Need to extend my booking by one additional day. Is this possible?',
    'in_progress',
    'high',
    '[{"timestamp": "2024-12-14T14:20:00Z", "admin": "Admin User", "note": "Checking vehicle availability for extension."}]'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000004',
    'Receipt not received',
    'I completed my booking last month but haven''t received the receipt via email.',
    'resolved',
    'low',
    '[{"timestamp": "2024-11-20T09:15:00Z", "admin": "Admin User", "note": "Receipt resent to customer email."}]'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'Loyalty points inquiry',
    'When will I reach Gold tier? How many more points do I need?',
    'open',
    'low',
    '[]'::jsonb
  );

-- ============================================================================
-- ACTIVITY LOGS (Admin actions)
-- ============================================================================

INSERT INTO audit_logs (actor_id, action_type, resource_type, resource_id, changes)
VALUES 
  (
    '00000000-0000-0000-0000-000000000001',
    'create',
    'vehicle',
    '20000000-0000-0000-0000-000000000012',
    '{"action": "Added new vehicle", "vehicle": "Bentley Flying Spur"}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    'update',
    'booking',
    '50000000-0000-0000-0000-000000000004',
    '{"action": "Assigned driver", "driver": "Ibrahim Musa", "booking_ref": "HR-20241215-JKL012"}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    'approve',
    'booking',
    '50000000-0000-0000-0000-000000000005',
    '{"action": "Approved booking", "booking_ref": "HR-20241220-MNO345"}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    'update',
    'support_ticket',
    (SELECT id FROM support_tickets WHERE subject = 'Question about chauffeur service'),
    '{"action": "Resolved ticket", "resolution": "Provided chauffeur waiting policy information"}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    'create',
    'seasonal_pricing',
    '30000000-0000-0000-0000-000000000001',
    '{"action": "Created seasonal pricing", "period": "Christmas & New Year Peak", "multiplier": 1.5}'::jsonb
  );

COMMIT;

-- ============================================================================
-- SEED DATA SUMMARY
-- ============================================================================
-- 
-- This seed script creates:
-- - 1 Admin user and 5 Customer users with varying loyalty tiers
-- - 5 Professional drivers
-- - 12 Luxury vehicles (sedans, SUVs, limousines)
-- - Vehicle images for the S-Class and Range Rover, copied from the sample catalogue
-- - 5 Seasonal pricing periods
-- - 4 Partner organizations
-- - 8 Sample bookings (completed, active, upcoming, pending, cancelled)
-- - 12 Booking extras
-- - 3 Customer reviews
-- - 14 Loyalty transactions
-- - 4 GPS location records for active booking
-- - 4 Maintenance records
-- - 4 Support tickets
-- - 5 Admin activity log entries
--
-- IMPORTANT NOTES:
-- 1. All demo users have email addresses ending in @hiltonrides-demo.com
-- 2. Demo password for all users: Demo123!@#
-- 3. Vehicle images come from the sample catalogue (migrations 020/021); demo vehicles without a match use the placeholder
-- 4. GPS coordinates are for Abuja, Nigeria (Transcorp Hilton area)
-- 5. All monetary values are in Nigerian Naira (NGN)
-- 6. The script is idempotent - it cleans up existing demo data before inserting
--
-- ============================================================================
