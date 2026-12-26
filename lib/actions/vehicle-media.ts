/**
 * Vehicle Media Server Actions
 *
 * Server-side actions for vehicle media (images and videos) upload and management.
 * Requirements: 10.3, 10.4, 10.5, 10.6, 10.8, 10.9
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import type {
  VehicleImageInsert,
  VehicleVideoInsert,
} from "@/types/database.types";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

// Constants for validation
const IMAGE_MAX_SIZE = 5 * 1024 * 1024; // 5MB
const VIDEO_MAX_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

/**
 * Validates file type and size
 */
function validateFile(
  file: File,
  allowedTypes: string[],
  maxSize: number,
): string | null {
  if (!allowedTypes.includes(file.type)) {
    return `Invalid file type. Allowed types: ${allowedTypes.join(", ")}`;
  }

  if (file.size > maxSize) {
    return `File size exceeds ${maxSize / 1024 / 1024}MB limit`;
  }

  return null;
}

/**
 * Generates a unique file path for storage
 */
function generateFilePath(
  vehicleId: string,
  fileName: string,
  _bucketType: "images" | "videos",
): string {
  const timestamp = Date.now();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  return `${vehicleId}/${timestamp}-${sanitizedFileName}`;
}

/**
 * Requires the ehicles.manage_images permission (server-side guard).
 */
async function checkMediaAccess(actionName: string): Promise<ActionResult> {
  const guard = await guardPermission("vehicles.manage_images", actionName);
  return guard.ok ? { success: true } : { success: false, error: guard.error };
}

/**
 * Upload Vehicle Media Action
 * Uploads images and videos for a vehicle
 * Requirements: 10.3, 10.4, 10.5, 10.6, 10.8, 10.9
 */
export async function uploadVehicleMedia(
  vehicleId: string,
  formData: FormData,
): Promise<
  ActionResult<{
    images: { id: string; url: string }[];
    videos: { id: string; url: string }[];
  }>
> {
  try {
    // Check permission
    const accessCheck = await checkMediaAccess("uploadVehicleMedia");
    if (!accessCheck.success) {
      return {
        success: false,
        error: accessCheck.error,
      };
    }

    const supabase = await createClient();

    // Verify vehicle exists
    const { data: vehicle, error: vehicleError } = await supabase
      .from("vehicles")
      .select("id")
      .eq("id", vehicleId)
      .single();

    if (vehicleError || !vehicle) {
      return {
        success: false,
        error: "Vehicle not found",
      };
    }

    const uploadedImages: { id: string; url: string }[] = [];
    const uploadedVideos: { id: string; url: string }[] = [];

    // Process images
    const imageFiles = formData.getAll("images") as File[];
    for (const file of imageFiles) {
      if (file.size === 0) continue; // Skip empty files

      // Validate image
      const validationError = validateFile(
        file,
        ALLOWED_IMAGE_TYPES,
        IMAGE_MAX_SIZE,
      );
      if (validationError) {
        return {
          success: false,
          error: `Image validation failed: ${validationError}`,
        };
      }

      // Generate file path
      const filePath = generateFilePath(vehicleId, file.name, "images");

      // Upload to storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("vehicle-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        return {
          success: false,
          error: `Failed to upload image: ${uploadError.message}`,
        };
      }

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("vehicle-images").getPublicUrl(uploadData.path);

      // Get current max display order
      const { data: existingImages } = await supabase
        .from("vehicle_images")
        .select("display_order")
        .eq("vehicle_id", vehicleId)
        .order("display_order", { ascending: false })
        .limit(1);

      const nextOrder =
        existingImages && existingImages.length > 0
          ? (existingImages[0] as any).display_order + 1
          : 0;

      // Check if this should be primary (first image)
      const { data: imageCount } = await supabase
        .from("vehicle_images")
        .select("id", { count: "exact" })
        .eq("vehicle_id", vehicleId);

      const isPrimary = !imageCount || imageCount.length === 0;

      // Save image record to database
      const imageRecord: VehicleImageInsert = {
        vehicle_id: vehicleId,
        image_url: publicUrl,
        display_order: nextOrder,
        is_primary: isPrimary,
      };

      const { data: savedImage, error: dbError } = await supabase
        .from("vehicle_images")
        // @ts-expect-error - Supabase generated types issue
        .insert(imageRecord)
        .select()
        .single();

      if (dbError) {
        return {
          success: false,
          error: `Failed to save image record: ${dbError.message}`,
        };
      }

      uploadedImages.push({
        id: (savedImage as any).id,
        url: publicUrl,
      });
    }

    // Process videos
    const videoFiles = formData.getAll("videos") as File[];
    for (const file of videoFiles) {
      if (file.size === 0) continue; // Skip empty files

      // Validate video
      const validationError = validateFile(
        file,
        ALLOWED_VIDEO_TYPES,
        VIDEO_MAX_SIZE,
      );
      if (validationError) {
        return {
          success: false,
          error: `Video validation failed: ${validationError}`,
        };
      }

      // Generate file path
      const filePath = generateFilePath(vehicleId, file.name, "videos");

      // Upload to storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("vehicle-videos")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        return {
          success: false,
          error: `Failed to upload video: ${uploadError.message}`,
        };
      }

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("vehicle-videos").getPublicUrl(uploadData.path);

      // Get current max display order
      const { data: existingVideos } = await supabase
        .from("vehicle_videos")
        .select("display_order")
        .eq("vehicle_id", vehicleId)
        .order("display_order", { ascending: false })
        .limit(1);

      const nextOrder =
        existingVideos && existingVideos.length > 0
          ? (existingVideos[0] as any).display_order + 1
          : 0;

      // Save video record to database
      const videoRecord: VehicleVideoInsert = {
        vehicle_id: vehicleId,
        video_url: publicUrl,
        display_order: nextOrder,
      };

      const { data: savedVideo, error: dbError } = await supabase
        .from("vehicle_videos")
        // @ts-expect-error - Supabase generated types issue
        .insert(videoRecord)
        .select()
        .single();

      if (dbError) {
        return {
          success: false,
          error: `Failed to save video record: ${dbError.message}`,
        };
      }

      uploadedVideos.push({
        id: (savedVideo as any).id,
        url: publicUrl,
      });
    }

    // Revalidate paths
    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${vehicleId}`);

    return {
      success: true,
      data: {
        images: uploadedImages,
        videos: uploadedVideos,
      },
    };
  } catch (error) {
    console.error("Upload vehicle media error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to upload media",
    };
  }
}

/**
 * Update Vehicle Image Order Action
 * Updates the display order of vehicle images (drag-and-drop reordering)
 * Requirements: 10.8
 */
export async function updateVehicleImageOrder(
  vehicleId: string,
  imageOrders: { id: string; display_order: number }[],
): Promise<ActionResult> {
  try {
    // Check permission
    const accessCheck = await checkMediaAccess("updateVehicleImageOrder");
    if (!accessCheck.success) {
      return accessCheck;
    }

    const supabase = await createClient();

    // Update each image's display order
    for (const { id, display_order } of imageOrders) {
      const { error } = await supabase
        .from("vehicle_images")
        // @ts-expect-error - Supabase generated types issue
        .update({ display_order })
        .eq("id", id)
        .eq("vehicle_id", vehicleId); // Ensure image belongs to this vehicle

      if (error) {
        return {
          success: false,
          error: `Failed to update image order: ${error.message}`,
        };
      }
    }

    // Revalidate paths
    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${vehicleId}`);

    return {
      success: true,
    };
  } catch (error) {
    console.error("Update image order error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update image order",
    };
  }
}

/**
 * Set Primary Vehicle Image Action
 * Sets one image as the primary/featured image for a vehicle
 * Requirements: 10.8
 */
export async function setPrimaryVehicleImage(
  vehicleId: string,
  imageId: string,
): Promise<ActionResult> {
  try {
    // Check permission
    const accessCheck = await checkMediaAccess("setPrimaryVehicleImage");
    if (!accessCheck.success) {
      return accessCheck;
    }

    const supabase = await createClient();

    // Set all images for this vehicle to non-primary
    const { error: resetError } = await supabase
      .from("vehicle_images")
      // @ts-expect-error - Supabase generated types issue
      .update({ is_primary: false })
      .eq("vehicle_id", vehicleId);

    if (resetError) {
      return {
        success: false,
        error: `Failed to reset primary images: ${resetError.message}`,
      };
    }

    // Set the specified image as primary
    const { error: setPrimaryError } = await supabase
      .from("vehicle_images")
      // @ts-expect-error - Supabase generated types issue
      .update({ is_primary: true })
      .eq("id", imageId)
      .eq("vehicle_id", vehicleId);

    if (setPrimaryError) {
      return {
        success: false,
        error: `Failed to set primary image: ${setPrimaryError.message}`,
      };
    }

    // Revalidate paths
    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${vehicleId}`);

    return {
      success: true,
    };
  } catch (error) {
    console.error("Set primary image error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to set primary image",
    };
  }
}

/**
 * Delete Vehicle Media Action
 * Deletes images and videos from storage and database
 * Requirements: 10.9
 */
export async function deleteVehicleMedia(
  vehicleId: string,
  imageIds: string[],
  videoIds: string[],
): Promise<ActionResult> {
  try {
    // Check permission
    const accessCheck = await checkMediaAccess("deleteVehicleMedia");
    if (!accessCheck.success) {
      return accessCheck;
    }

    const supabase = await createClient();

    // Delete images
    if (imageIds.length > 0) {
      // Fetch image URLs to extract storage paths
      const { data: images, error: fetchError } = await supabase
        .from("vehicle_images")
        .select("image_url")
        .in("id", imageIds)
        .eq("vehicle_id", vehicleId);

      if (fetchError) {
        return {
          success: false,
          error: `Failed to fetch images: ${fetchError.message}`,
        };
      }

      if (images && images.length > 0) {
        // Extract storage paths from URLs
        const imagePaths = images
          .map((img: any) => {
            const url = img.image_url;
            const match = url.match(/vehicle-images\/(.+)$/);
            return match ? match[1] : "";
          })
          .filter(Boolean);

        // Delete from storage
        if (imagePaths.length > 0) {
          const { error: storageError } = await supabase.storage
            .from("vehicle-images")
            .remove(imagePaths);

          if (storageError) {
            console.error("Storage delete error:", storageError);
            // Continue even if storage delete fails
          }
        }

        // Delete from database
        const { error: dbError } = await supabase
          .from("vehicle_images")
          .delete()
          .in("id", imageIds)
          .eq("vehicle_id", vehicleId);

        if (dbError) {
          return {
            success: false,
            error: `Failed to delete image records: ${dbError.message}`,
          };
        }
      }
    }

    // Delete videos
    if (videoIds.length > 0) {
      // Fetch video URLs to extract storage paths
      const { data: videos, error: fetchError } = await supabase
        .from("vehicle_videos")
        .select("video_url")
        .in("id", videoIds)
        .eq("vehicle_id", vehicleId);

      if (fetchError) {
        return {
          success: false,
          error: `Failed to fetch videos: ${fetchError.message}`,
        };
      }

      if (videos && videos.length > 0) {
        // Extract storage paths from URLs
        const videoPaths = videos
          .map((vid: any) => {
            const url = vid.video_url;
            const match = url.match(/vehicle-videos\/(.+)$/);
            return match ? match[1] : "";
          })
          .filter(Boolean);

        // Delete from storage
        if (videoPaths.length > 0) {
          const { error: storageError } = await supabase.storage
            .from("vehicle-videos")
            .remove(videoPaths);

          if (storageError) {
            console.error("Storage delete error:", storageError);
            // Continue even if storage delete fails
          }
        }

        // Delete from database
        const { error: dbError } = await supabase
          .from("vehicle_videos")
          .delete()
          .in("id", videoIds)
          .eq("vehicle_id", vehicleId);

        if (dbError) {
          return {
            success: false,
            error: `Failed to delete video records: ${dbError.message}`,
          };
        }
      }
    }

    // Revalidate paths
    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${vehicleId}`);

    return {
      success: true,
    };
  } catch (error) {
    console.error("Delete vehicle media error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete media",
    };
  }
}
