/**
 * Setup Storage Bucket Script
 *
 * This script ensures the vehicle-images storage bucket exists
 * and is properly configured.
 *
 * Run with: npx tsx scripts/setup-storage.ts
 *
 * Requirements: 4.11, 12.4
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("❌ Missing environment variables:");
  console.error("   - NEXT_PUBLIC_SUPABASE_URL");
  console.error("   - SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const BUCKET_NAME = "vehicle-images";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

async function setupStorageBucket() {
  console.log("🚀 Setting up vehicle images storage bucket...\n");

  try {
    // Check if bucket exists
    console.log("📋 Checking existing buckets...");
    const { data: buckets, error: listError } =
      await supabase.storage.listBuckets();

    if (listError) {
      throw new Error(`Failed to list buckets: ${listError.message}`);
    }

    const bucketExists = buckets?.some((b) => b.name === BUCKET_NAME);

    if (bucketExists) {
      console.log(`✅ Bucket "${BUCKET_NAME}" already exists`);
    } else {
      // Create bucket
      console.log(`📦 Creating bucket "${BUCKET_NAME}"...`);
      const { error: createError } = await supabase.storage.createBucket(
        BUCKET_NAME,
        {
          public: true,
          fileSizeLimit: MAX_FILE_SIZE,
          allowedMimeTypes: ALLOWED_MIME_TYPES,
        },
      );

      if (createError) {
        throw new Error(`Failed to create bucket: ${createError.message}`);
      }

      console.log(`✅ Bucket "${BUCKET_NAME}" created successfully`);
    }

    // Display bucket configuration
    console.log("\n📊 Bucket Configuration:");
    console.log(`   Name: ${BUCKET_NAME}`);
    console.log(`   Public: Yes`);
    console.log(`   Max File Size: ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    console.log(`   Allowed Types: ${ALLOWED_MIME_TYPES.join(", ")}`);

    console.log("\n✨ Storage setup complete!");
    console.log("\n📝 Next Steps:");
    console.log("   1. Run the storage migration: npx supabase migration up");
    console.log("   2. Verify storage policies in Supabase Dashboard");
    console.log("   3. Test image upload using the storage utility");
  } catch (error) {
    console.error("\n❌ Setup failed:");
    console.error(
      `   ${error instanceof Error ? error.message : "Unknown error"}`,
    );
    process.exit(1);
  }
}

setupStorageBucket();
