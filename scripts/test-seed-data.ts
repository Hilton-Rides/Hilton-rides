/**
 * Test Seed Data Script
 *
 * This script tests that the seed data was loaded correctly and all features
 * work with the sample data. Run after executing the seed.sql script.
 *
 * Usage: npx tsx scripts/test-seed-data.ts
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("❌ Missing Supabase environment variables");
  console.error(
    "Required: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY",
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  data?: any;
}

const results: TestResult[] = [];

async function runTest(
  name: string,
  testFn: () => Promise<{ passed: boolean; message: string; data?: any }>,
) {
  console.log(`\n🧪 Testing: ${name}`);
  try {
    const result = await testFn();
    results.push({ name, ...result });
    console.log(result.passed ? "✅ PASSED" : "❌ FAILED", result.message);
    if (result.data) {
      console.log("   Data:", JSON.stringify(result.data, null, 2));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    results.push({ name, passed: false, message });
    console.log("❌ ERROR:", message);
  }
}

async function testProfiles() {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .like("email", "%@hiltonrides-demo.com");

  if (error) throw error;

  return {
    passed: data.length === 6,
    message: `Found ${data.length} demo profiles (expected 6)`,
    data: data.map((p) => ({
      email: p.email,
      role: p.role,
      tier: p.loyalty_tier,
    })),
  };
}

async function testVehicles() {
  const { data, error } = await supabase.from("vehicles").select("*");

  if (error) throw error;

  return {
    passed: data.length === 12,
    message: `Found ${data.length} vehicles (expected 12)`,
    data: data.map((v) => ({ brand: v.brand, model: v.model, type: v.type })),
  };
}

async function testVehicleImages() {
  const { data, error } = await supabase.from("vehicle_images").select("*");

  if (error) throw error;

  return {
    passed: data.length === 48,
    message: `Found ${data.length} vehicle images (expected 48)`,
  };
}

async function testDrivers() {
  const { data, error } = await supabase.from("drivers").select("*");

  if (error) throw error;

  return {
    passed: data.length === 5,
    message: `Found ${data.length} drivers (expected 5)`,
    data: data.map((d) => ({ name: d.full_name, status: d.status })),
  };
}

async function testBookings() {
  const { data, error } = await supabase.from("bookings").select("*");

  if (error) throw error;

  const statusCounts = data.reduce(
    (acc, b) => {
      acc[b.status] = (acc[b.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return {
    passed: data.length === 8,
    message: `Found ${data.length} bookings (expected 8)`,
    data: statusCounts,
  };
}

async function testBookingExtras() {
  const { data, error } = await supabase.from("booking_extras").select("*");

  if (error) throw error;

  return {
    passed: data.length === 12,
    message: `Found ${data.length} booking extras (expected 12)`,
  };
}

async function testReviews() {
  const { data, error } = await supabase.from("reviews").select("*");

  if (error) throw error;

  const avgRating = data.reduce((sum, r) => sum + r.rating, 0) / data.length;

  return {
    passed: data.length === 3,
    message: `Found ${data.length} reviews (expected 3), avg rating: ${avgRating.toFixed(1)}`,
  };
}

async function testLoyaltyTransactions() {
  const { data, error } = await supabase
    .from("loyalty_transactions")
    .select("*");

  if (error) throw error;

  return {
    passed: data.length === 14,
    message: `Found ${data.length} loyalty transactions (expected 14)`,
  };
}

async function testSeasonalPricing() {
  const { data, error } = await supabase.from("seasonal_pricing").select("*");

  if (error) throw error;

  return {
    passed: data.length === 5,
    message: `Found ${data.length} seasonal pricing periods (expected 5)`,
    data: data.map((sp) => ({ name: sp.name, multiplier: sp.multiplier })),
  };
}

async function testPartners() {
  const { data, error } = await supabase.from("partners").select("*");

  if (error) throw error;

  return {
    passed: data.length === 4,
    message: `Found ${data.length} partners (expected 4)`,
  };
}

async function testGPSLocations() {
  const { data, error } = await supabase
    .from("gps_locations")
    .select("*")
    .order("recorded_at", { ascending: false })
    .limit(1);

  if (error) throw error;

  return {
    passed: data.length > 0,
    message: `Found GPS tracking data, latest: ${data[0]?.recorded_at}`,
    data: data[0] ? { lat: data[0].latitude, lng: data[0].longitude } : null,
  };
}

async function testMaintenanceRecords() {
  const { data, error } = await supabase
    .from("maintenance_records")
    .select("*");

  if (error) throw error;

  return {
    passed: data.length === 4,
    message: `Found ${data.length} maintenance records (expected 4)`,
  };
}

async function testSupportTickets() {
  const { data, error } = await supabase.from("support_tickets").select("*");

  if (error) throw error;

  return {
    passed: data.length === 4,
    message: `Found ${data.length} support tickets (expected 4)`,
  };
}

async function testActivityLogs() {
  const { data, error } = await supabase.from("audit_logs").select("*");

  if (error) throw error;

  return {
    passed: data.length === 5,
    message: `Found ${data.length} activity log entries (expected 5)`,
  };
}

async function testBookingReferenceGeneration() {
  // Test that booking references follow the pattern HR-YYYYMMDD-XXXXXX
  const { data, error } = await supabase
    .from("bookings")
    .select("reference_number")
    .limit(1);

  if (error) throw error;

  const pattern = /^HR-\d{8}-[A-Z0-9]{6}$/;
  const isValid = data.every((b) => pattern.test(b.reference_number));

  return {
    passed: isValid,
    message: isValid
      ? "Booking reference format is correct"
      : "Booking reference format is invalid",
    data: data[0],
  };
}

async function testLoyaltyTierCalculation() {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, loyalty_points, loyalty_tier")
    .eq("role", "customer")
    .order("loyalty_points", { ascending: false });

  if (error) throw error;

  // Verify tier logic: platinum >= 10000, gold >= 5000, silver >= 2000, bronze < 2000
  const correctTiers = data.every((p) => {
    if (p.loyalty_points >= 10000) return p.loyalty_tier === "platinum";
    if (p.loyalty_points >= 5000) return p.loyalty_tier === "gold";
    if (p.loyalty_points >= 2000) return p.loyalty_tier === "silver";
    return p.loyalty_tier === "bronze";
  });

  return {
    passed: correctTiers,
    message: correctTiers
      ? "Loyalty tier calculations are correct"
      : "Loyalty tier calculations have errors",
    data: data,
  };
}

async function testDoubleBookingPrevention() {
  // Try to create an overlapping booking (should fail)
  const { data: existingBooking } = await supabase
    .from("bookings")
    .select("vehicle_id, start_date, end_date")
    .eq("status", "confirmed")
    .limit(1)
    .single();

  if (!existingBooking) {
    return {
      passed: true,
      message: "No confirmed bookings to test overlap with",
    };
  }

  const { error } = await supabase.from("bookings").insert({
    reference_number: "TEST-OVERLAP",
    customer_id: "00000000-0000-0000-0000-000000000002",
    vehicle_id: existingBooking.vehicle_id,
    start_date: existingBooking.start_date,
    end_date: existingBooking.end_date,
    base_price: 100000,
    total_amount: 100000,
    status: "confirmed",
  });

  // Should fail due to EXCLUDE constraint
  return {
    passed: error !== null,
    message: error
      ? "Double booking prevention working (constraint blocked overlap)"
      : "WARNING: Double booking was allowed (constraint may not be working)",
  };
}

async function main() {
  console.log("🚀 Starting Seed Data Tests for Hilton-Rides\n");
  console.log("=".repeat(60));

  // Run all tests
  await runTest("Profiles", testProfiles);
  await runTest("Vehicles", testVehicles);
  await runTest("Vehicle Images", testVehicleImages);
  await runTest("Drivers", testDrivers);
  await runTest("Bookings", testBookings);
  await runTest("Booking Extras", testBookingExtras);
  await runTest("Reviews", testReviews);
  await runTest("Loyalty Transactions", testLoyaltyTransactions);
  await runTest("Seasonal Pricing", testSeasonalPricing);
  await runTest("Partners", testPartners);
  await runTest("GPS Locations", testGPSLocations);
  await runTest("Maintenance Records", testMaintenanceRecords);
  await runTest("Support Tickets", testSupportTickets);
  await runTest("Activity Logs", testActivityLogs);
  await runTest("Booking Reference Generation", testBookingReferenceGeneration);
  await runTest("Loyalty Tier Calculation", testLoyaltyTierCalculation);
  await runTest("Double Booking Prevention", testDoubleBookingPrevention);

  // Summary
  console.log("\n" + "=".repeat(60));
  console.log("\n📊 TEST SUMMARY\n");

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const total = results.length;

  console.log(`Total Tests: ${total}`);
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);

  if (failed > 0) {
    console.log("\n❌ Failed Tests:");
    results
      .filter((r) => !r.passed)
      .forEach((r) => {
        console.log(`   - ${r.name}: ${r.message}`);
      });
  }

  console.log("\n" + "=".repeat(60));

  if (failed === 0) {
    console.log("\n🎉 All tests passed! Seed data is ready for use.\n");
    process.exit(0);
  } else {
    console.log("\n⚠️  Some tests failed. Please review the seed data.\n");
    process.exit(1);
  }
}

main().catch(console.error);
