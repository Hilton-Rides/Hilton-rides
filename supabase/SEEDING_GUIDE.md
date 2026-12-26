# Hilton-Rides Database Seeding Guide

This guide explains how to seed the Hilton-Rides database with comprehensive demo data for development and testing.

## Overview

The seed script (`seed.sql`) creates:

- **6 Users**: 1 admin + 5 customers with varying loyalty tiers
- **12 Luxury Vehicles**: Mix of sedans, SUVs, and limousines
- **48 Vehicle Images**: Placeholder references for vehicle photos
- **5 Drivers**: Professional chauffeurs with availability schedules
- **8 Bookings**: Past, active, upcoming, pending, and cancelled
- **12 Booking Extras**: Child seats, insurance, WiFi, etc.
- **3 Reviews**: Customer feedback with ratings
- **14 Loyalty Transactions**: Points earned and redeemed
- **5 Seasonal Pricing Periods**: Holiday and peak season rates
- **4 Partners**: Business partners and referral sources
- **4 GPS Locations**: Real-time tracking data for active booking
- **4 Maintenance Records**: Vehicle service schedules
- **4 Support Tickets**: Customer support inquiries
- **5 Activity Logs**: Admin action history

## Prerequisites

1. **Supabase Project**: Active Supabase project with database
2. **Migrations Applied**: Run all migrations first
3. **Environment Variables**: Configured `.env.local` file

## Method 1: Using Supabase Dashboard (Recommended for Development)

### Step 1: Access SQL Editor

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor** in the left sidebar
3. Click **New Query**

### Step 2: Run Seed Script

1. Open `supabase/seed.sql` in your code editor
2. Copy the entire contents
3. Paste into the Supabase SQL Editor
4. Click **Run** or press `Ctrl/Cmd + Enter`

### Step 3: Verify Success

Check the output panel for:

- `COMMIT` message (indicates successful transaction)
- No error messages
- Row count confirmations

## Method 2: Using Supabase CLI (Recommended for CI/CD)

### Step 1: Install Supabase CLI

```bash
npm install -g supabase
```

### Step 2: Link to Project

```bash
supabase link --project-ref your-project-ref
```

### Step 3: Run Seed Script

```bash
supabase db reset --db-url "postgresql://postgres:[password]@[host]:5432/postgres"
```

Or directly execute the seed file:

```bash
psql "postgresql://postgres:[password]@[host]:5432/postgres" -f supabase/seed.sql
```

## Method 3: Using Node.js Script

### Step 1: Install Dependencies

```bash
npm install @supabase/supabase-js tsx
```

### Step 2: Create Seed Runner Script

Create `scripts/run-seed.ts`:

```typescript
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { join } from "path";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function runSeed() {
  const seedSQL = readFileSync(
    join(__dirname, "../supabase/seed.sql"),
    "utf-8",
  );

  const { error } = await supabase.rpc("exec_sql", { sql: seedSQL });

  if (error) {
    console.error("❌ Seed failed:", error);
    process.exit(1);
  }

  console.log("✅ Seed completed successfully");
}

runSeed();
```

### Step 3: Run Script

```bash
npx tsx scripts/run-seed.ts
```

## Testing Seed Data

After seeding, verify the data was loaded correctly:

### Option 1: Run Test Script

```bash
npx tsx scripts/test-seed-data.ts
```

This will:

- Check all tables have expected row counts
- Verify data integrity
- Test database constraints
- Validate business logic

### Option 2: Manual Verification

Run these queries in Supabase SQL Editor:

```sql
-- Check profiles
SELECT role, COUNT(*) FROM profiles
WHERE email LIKE '%@hiltonrides-demo.com'
GROUP BY role;

-- Check vehicles
SELECT type, COUNT(*) FROM vehicles GROUP BY type;

-- Check bookings by status
SELECT status, COUNT(*) FROM bookings GROUP BY status;

-- Check loyalty tiers
SELECT loyalty_tier, COUNT(*) FROM profiles
WHERE role = 'customer'
GROUP BY loyalty_tier;

-- Verify GPS tracking
SELECT COUNT(*) FROM gps_locations;

-- Check reviews
SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews
FROM reviews;
```

## Demo User Credentials

All demo users have the same password: `Demo123!@#`

### Admin User

- **Email**: admin@hiltonrides-demo.com
- **Phone**: +2348012345001
- **Role**: Admin

### Customer Users

1. **John Doe** (Platinum Tier)
   - Email: john.doe@hiltonrides-demo.com
   - Phone: +2348012345002
   - Points: 12,500

2. **Jane Smith** (Gold Tier)
   - Email: jane.smith@hiltonrides-demo.com
   - Phone: +2348012345003
   - Points: 6,800

3. **Michael Johnson** (Silver Tier)
   - Email: michael.johnson@hiltonrides-demo.com
   - Phone: +2348012345004
   - Points: 3,200

4. **Sarah Williams** (Bronze Tier)
   - Email: sarah.williams@hiltonrides-demo.com
   - Phone: +2348012345005
   - Points: 1,500

5. **David Brown** (Bronze Tier)
   - Email: david.brown@hiltonrides-demo.com
   - Phone: +2348012345006
   - Points: 800

## Important Notes

### Idempotency

The seed script is **idempotent** - it can be run multiple times safely:

- Deletes existing demo data before inserting
- Only affects records with `@hiltonrides-demo.com` emails
- Production data is not affected

### Authentication Setup

⚠️ **Important**: The seed script only creates profile records. For full authentication:

1. **Create Auth Users** in Supabase Dashboard:
   - Go to Authentication > Users
   - Click "Add User"
   - Use the emails and password from above
   - Ensure the UUID matches the profile ID

2. **Or Use Sign-Up Flow**:
   - Users can register through the app
   - Profile will be created automatically
   - Link to existing seed data by matching email

### Image Assets

The seed script references vehicle images that need to be added separately:

- See `public/images/IMAGE_ASSETS_GUIDE.md` for details
- Images are in `/images/vehicles/` directory
- 48 images total (4 per vehicle on average)

### GPS Coordinates

Sample GPS locations use Abuja, Nigeria coordinates:

- Latitude: 9.0579
- Longitude: 7.4951
- Near Transcorp Hilton Hotel Abuja

### Currency

All prices are in Nigerian Naira (NGN):

- Vehicle prices: ₦65,000 - ₦180,000 per day
- Booking totals include base price, extras, seasonal multiplier, and loyalty discounts

## Troubleshooting

### Error: "relation does not exist"

**Solution**: Run migrations first

```bash
supabase db reset
```

### Error: "duplicate key value violates unique constraint"

**Solution**: The seed script should handle this, but if it persists:

```sql
-- Manually clean up demo data
DELETE FROM profiles WHERE email LIKE '%@hiltonrides-demo.com';
```

### Error: "permission denied"

**Solution**: Use service role key, not anon key

```bash
# Check your .env.local
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### Error: "foreign key constraint violation"

**Solution**: Ensure migrations are applied in order

```bash
# Check migration status
supabase migration list
```

## Resetting Seed Data

To completely reset and re-seed:

```sql
-- Run this in Supabase SQL Editor
BEGIN;

-- Delete all demo data
DELETE FROM activity_logs WHERE admin_id IN (
  SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
);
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
DELETE FROM vehicle_images;
DELETE FROM vehicles;
DELETE FROM drivers;
DELETE FROM seasonal_pricing;
DELETE FROM partners;
DELETE FROM support_tickets WHERE customer_id IN (
  SELECT id FROM profiles WHERE email LIKE '%@hiltonrides-demo.com'
);
DELETE FROM profiles WHERE email LIKE '%@hiltonrides-demo.com';

COMMIT;
```

Then run the seed script again.

## Production Considerations

⚠️ **Never run seed script in production!**

For production:

1. Create real admin users manually
2. Add actual vehicles with professional photos
3. Configure real payment providers
4. Set up proper SMS/email services
5. Use real GPS tracking devices
6. Implement proper backup strategy

## Next Steps

After seeding:

1. ✅ Verify all data loaded correctly
2. ✅ Add vehicle images to `public/images/vehicles/`
3. ✅ Test authentication with demo users
4. ✅ Test booking flow end-to-end
5. ✅ Verify real-time features work
6. ✅ Test admin panel functionality
7. ✅ Check GPS tracking display
8. ✅ Validate loyalty points calculation

## Support

For issues with seeding:

1. Check this guide first
2. Review error messages carefully
3. Verify migrations are applied
4. Check Supabase dashboard logs
5. Consult the development team

---

**Last Updated**: December 2024
**Version**: 1.0
