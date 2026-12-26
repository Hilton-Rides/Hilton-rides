/**
 * Supabase Storage Utilities
 *
 * Handles vehicle image uploads to Supabase Storage with optimization.
 * Requirements: 4.11, 12.4
 */

import { createClient } from "@/lib/supabase/server";

const VEHICLE_IMAGES_BUCKET = "vehicle-images";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

export interface UploadImageResult {
  url: string;
  path: string;
}

export interface UploadError {
  error: string;
}

/**
 * Validates image file before upload
 */
function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return `Invalid file type. Allowed types: ${ALLOWED_MIME_TYPES.join(", ")}`;
  }

  if (file.size > MAX_FILE_SIZE) {
    return `File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`;
  }

  return null;
}

/**
 * Generates a unique file path for vehicle images
 */
function generateFilePath(vehicleId: string, fileName: string): string {
  const timestamp = Date.now();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  return `${vehicleId}/${timestamp}-${sanitizedFileName}`;
}

/**
 * Optimizes image before upload by resizing and compressing
 * This is a basic implementation - for production, consider using a library like sharp
 */
async function optimizeImage(file: File): Promise<File> {
  // For now, return the original file
  // In production, implement image optimization using canvas or sharp
  // This could include:
  // - Resizing to max dimensions (e.g., 1920x1080)
  // - Compressing quality (e.g., 85%)
  // - Converting to WebP format
  return file;
}

/**
 * Uploads a single vehicle image to Supabase Storage
 *
 * @param vehicleId - The vehicle ID to associate the image with
 * @param file - The image file to upload
 * @returns Upload result with URL and path, or error
 */
export async function uploadVehicleImage(
  vehicleId: string,
  file: File,
): Promise<UploadImageResult | UploadError> {
  try {
    // Validate file
    const validationError = validateImageFile(file);
    if (validationError) {
      return { error: validationError };
    }

    // Optimize image
    const optimizedFile = await optimizeImage(file);

    // Generate unique file path
    const filePath = generateFilePath(vehicleId, file.name);

    // Get Supabase client
    const supabase = await createClient();

    // Upload to storage
    const { data, error } = await supabase.storage
      .from(VEHICLE_IMAGES_BUCKET)
      .upload(filePath, optimizedFile, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      console.error("Storage upload error:", error);
      return { error: error.message };
    }

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from(VEHICLE_IMAGES_BUCKET).getPublicUrl(data.path);

    return {
      url: publicUrl,
      path: data.path,
    };
  } catch (error) {
    console.error("Upload error:", error);
    return {
      error: error instanceof Error ? error.message : "Failed to upload image",
    };
  }
}

/**
 * Uploads multiple vehicle images with display order
 *
 * @param vehicleId - The vehicle ID to associate images with
 * @param files - Array of image files to upload
 * @returns Array of upload results
 */
export async function uploadVehicleImages(
  vehicleId: string,
  files: File[],
): Promise<(UploadImageResult | UploadError)[]> {
  const uploadPromises = files.map((file) =>
    uploadVehicleImage(vehicleId, file),
  );

  return Promise.all(uploadPromises);
}

/**
 * Deletes a vehicle image from Supabase Storage
 *
 * @param imagePath - The storage path of the image to delete
 * @returns Success status or error
 */
export async function deleteVehicleImage(
  imagePath: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.storage
      .from(VEHICLE_IMAGES_BUCKET)
      .remove([imagePath]);

    if (error) {
      console.error("Storage delete error:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error("Delete error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete image",
    };
  }
}

/**
 * Deletes multiple vehicle images from Supabase Storage
 *
 * @param imagePaths - Array of storage paths to delete
 * @returns Success status or error
 */
export async function deleteVehicleImages(
  imagePaths: string[],
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.storage
      .from(VEHICLE_IMAGES_BUCKET)
      .remove(imagePaths);

    if (error) {
      console.error("Storage delete error:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error("Delete error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete images",
    };
  }
}

/**
 * Gets the public URL for a vehicle image
 *
 * @param imagePath - The storage path of the image
 * @returns Public URL
 */
export async function getVehicleImageUrl(imagePath: string): Promise<string> {
  const supabase = await createClient();

  const {
    data: { publicUrl },
  } = supabase.storage.from(VEHICLE_IMAGES_BUCKET).getPublicUrl(imagePath);

  return publicUrl;
}

/**
 * Ensures the vehicle images storage bucket exists
 * This should be called during setup/initialization
 */
export async function ensureVehicleImagesBucket(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const supabase = await createClient();

    // Check if bucket exists
    const { data: buckets, error: listError } =
      await supabase.storage.listBuckets();

    if (listError) {
      console.error("Error listing buckets:", listError);
      return { success: false, error: listError.message };
    }

    const bucketExists = buckets?.some((b) => b.name === VEHICLE_IMAGES_BUCKET);

    if (!bucketExists) {
      // Create bucket if it doesn't exist
      const { error: createError } = await supabase.storage.createBucket(
        VEHICLE_IMAGES_BUCKET,
        {
          public: true,
          fileSizeLimit: MAX_FILE_SIZE,
          allowedMimeTypes: ALLOWED_MIME_TYPES,
        },
      );

      if (createError) {
        console.error("Error creating bucket:", createError);
        return { success: false, error: createError.message };
      }
    }

    return { success: true };
  } catch (error) {
    console.error("Bucket setup error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to setup bucket",
    };
  }
}
