/**
 * Storage Integration Example
 *
 * Example code showing how to integrate the storage utility
 * with vehicle Server Actions for image uploads.
 *
 * This file is for reference only - copy the patterns into
 * lib/actions/vehicles.ts when implementing image upload features.
 *
 * Requirements: 4.11, 12.4
 */

import { uploadVehicleImages, deleteVehicleImages } from "./storage";
import { createClient } from "@/lib/supabase/server";
import type { VehicleInput } from "@/lib/validations/vehicle.schema";

/**
 * Example: Create Vehicle with Images
 *
 * This shows how to create a vehicle and upload multiple images
 * with proper display order and primary image designation.
 */
export async function createVehicleWithImages(
  vehicleData: VehicleInput,
  imageFiles: File[],
) {
  const supabase = await createClient();

  try {
    // 1. Create vehicle record first
    const { data: vehicle, error: vehicleError } = await (supabase as any)
      .from("vehicles")
      .insert({
        brand: vehicleData.brand,
        model: vehicleData.model,
        year: vehicleData.year,
        type: vehicleData.type,
        passengers: vehicleData.passengers,
        transmission: vehicleData.transmission,
        price_per_day: vehicleData.price_per_day,
        description: vehicleData.description || null,
        specifications: vehicleData.specifications || {},
        is_featured: vehicleData.is_featured || false,
        is_available:
          vehicleData.is_available !== undefined
            ? vehicleData.is_available
            : true,
      })
      .select()
      .single();

    if (vehicleError || !vehicle) {
      throw new Error(vehicleError?.message || "Failed to create vehicle");
    }

    // 2. Upload images to Supabase Storage
    const uploadResults = await uploadVehicleImages(vehicle.id, imageFiles);

    // 3. Filter successful uploads and prepare database records
    const successfulUploads = uploadResults.filter(
      (result) => "url" in result,
    ) as Array<{ url: string; path: string }>;

    if (successfulUploads.length === 0) {
      // No images uploaded successfully - you may want to handle this
      console.warn("No images were uploaded successfully");
    }

    // 4. Create vehicle_images records with display order
    const imageRecords = successfulUploads.map((result, index) => ({
      vehicle_id: vehicle.id,
      image_url: result.url,
      display_order: index,
      is_primary: index === 0, // First image is primary
    }));

    if (imageRecords.length > 0) {
      const { error: imagesError } = await (supabase as any)
        .from("vehicle_images")
        .insert(imageRecords);

      if (imagesError) {
        console.error("Failed to save image records:", imagesError);
        // Images are uploaded but not linked - you may want to clean up
      }
    }

    return {
      success: true,
      data: {
        vehicle,
        uploadedImages: successfulUploads.length,
        failedImages: uploadResults.length - successfulUploads.length,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Example: Update Vehicle Images
 *
 * This shows how to add new images to an existing vehicle
 * while maintaining proper display order.
 */
export async function addVehicleImages(vehicleId: string, imageFiles: File[]) {
  const supabase = await createClient();

  try {
    // 1. Get current max display order
    const { data: existingImages } = await (supabase as any)
      .from("vehicle_images")
      .select("display_order")
      .eq("vehicle_id", vehicleId)
      .order("display_order", { ascending: false })
      .limit(1);

    const maxOrder = existingImages?.[0]?.display_order ?? -1;

    // 2. Upload new images
    const uploadResults = await uploadVehicleImages(vehicleId, imageFiles);

    // 3. Filter successful uploads
    const successfulUploads = uploadResults.filter(
      (result) => "url" in result,
    ) as Array<{ url: string; path: string }>;

    // 4. Create image records with incremented display order
    const imageRecords = successfulUploads.map((result, index) => ({
      vehicle_id: vehicleId,
      image_url: result.url,
      display_order: maxOrder + 1 + index,
      is_primary: false, // New images are not primary by default
    }));

    if (imageRecords.length > 0) {
      const { error: imagesError } = await (supabase as any)
        .from("vehicle_images")
        .insert(imageRecords);

      if (imagesError) {
        throw new Error(imagesError.message);
      }
    }

    return {
      success: true,
      data: {
        uploadedImages: successfulUploads.length,
        failedImages: uploadResults.length - successfulUploads.length,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Example: Delete Vehicle with Images
 *
 * This shows how to properly delete a vehicle and all its images
 * from both the database and storage.
 */
export async function deleteVehicleWithImages(vehicleId: string) {
  const supabase = await createClient();

  try {
    // 1. Get all image URLs for this vehicle
    const { data: images, error: fetchError } = await (supabase as any)
      .from("vehicle_images")
      .select("image_url")
      .eq("vehicle_id", vehicleId);

    if (fetchError) {
      throw new Error(fetchError.message);
    }

    // 2. Extract storage paths from URLs
    const imagePaths =
      images
        ?.map((img: any) => {
          try {
            const url = new URL(img.image_url);
            // Extract path after the bucket name
            // URL format: https://.../storage/v1/object/public/vehicle-images/{path}
            const pathParts = url.pathname.split("/vehicle-images/");
            return pathParts[1] || "";
          } catch {
            return "";
          }
        })
        .filter(Boolean) || [];

    // 3. Delete images from storage
    if (imagePaths.length > 0) {
      const deleteResult = await deleteVehicleImages(imagePaths);
      if (!deleteResult.success) {
        console.error("Failed to delete some images:", deleteResult.error);
        // Continue with vehicle deletion even if storage cleanup fails
      }
    }

    // 4. Delete vehicle record (cascade will delete vehicle_images records)
    const { error: deleteError } = await (supabase as any)
      .from("vehicles")
      .delete()
      .eq("id", vehicleId);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    return {
      success: true,
      data: {
        deletedImages: imagePaths.length,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Example: Delete Single Vehicle Image
 *
 * This shows how to delete a specific image from a vehicle.
 */
export async function deleteVehicleImage(imageId: string) {
  const supabase = await createClient();

  try {
    // 1. Get image details
    const { data: image, error: fetchError } = await (supabase as any)
      .from("vehicle_images")
      .select("image_url, vehicle_id")
      .eq("id", imageId)
      .single();

    if (fetchError || !image) {
      throw new Error("Image not found");
    }

    // 2. Extract storage path from URL
    const url = new URL(image.image_url);
    const pathParts = url.pathname.split("/vehicle-images/");
    const imagePath = pathParts[1];

    if (!imagePath) {
      throw new Error("Invalid image URL");
    }

    // 3. Delete from storage
    const { deleteVehicleImage: deleteFromStorage } = await import("./storage");
    const deleteResult = await deleteFromStorage(imagePath);

    if (!deleteResult.success) {
      console.error("Failed to delete from storage:", deleteResult.error);
      // Continue with database deletion
    }

    // 4. Delete database record
    const { error: deleteError } = await (supabase as any)
      .from("vehicle_images")
      .delete()
      .eq("id", imageId);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Example: Reorder Vehicle Images
 *
 * This shows how to update the display order of images.
 */
export async function reorderVehicleImages(
  vehicleId: string,
  imageOrder: Array<{ id: string; display_order: number }>,
) {
  const supabase = await createClient();

  try {
    // Update each image's display order
    const updatePromises = imageOrder.map(
      ({ id, display_order }) =>
        (supabase as any)
          .from("vehicle_images")
          .update({ display_order })
          .eq("id", id)
          .eq("vehicle_id", vehicleId), // Ensure image belongs to this vehicle
    );

    const results = await Promise.all(updatePromises);

    // Check for errors
    const errors = results.filter((r) => r.error);
    if (errors.length > 0) {
      throw new Error("Failed to update some images");
    }

    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Example: Set Primary Image
 *
 * This shows how to set a specific image as the primary image.
 */
export async function setPrimaryVehicleImage(
  vehicleId: string,
  imageId: string,
) {
  const supabase = await createClient();

  try {
    // 1. Unset all primary flags for this vehicle
    await (supabase as any)
      .from("vehicle_images")
      .update({ is_primary: false })
      .eq("vehicle_id", vehicleId);

    // 2. Set the specified image as primary
    const { error } = await (supabase as any)
      .from("vehicle_images")
      .update({ is_primary: true })
      .eq("id", imageId)
      .eq("vehicle_id", vehicleId);

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Example: Get Vehicle with Images
 *
 * This shows how to fetch a vehicle with all its images in display order.
 */
export async function getVehicleWithImages(vehicleId: string) {
  const supabase = await createClient();

  try {
    // Fetch vehicle with images
    const { data: vehicle, error: vehicleError } = await (supabase as any)
      .from("vehicles")
      .select(
        `
        *,
        vehicle_images (
          id,
          image_url,
          display_order,
          is_primary,
          created_at
        )
      `,
      )
      .eq("id", vehicleId)
      .single();

    if (vehicleError || !vehicle) {
      throw new Error("Vehicle not found");
    }

    // Sort images by display order
    const sortedImages = (vehicle.vehicle_images || []).sort(
      (a: any, b: any) => a.display_order - b.display_order,
    );

    return {
      success: true,
      data: {
        ...vehicle,
        vehicle_images: sortedImages,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
