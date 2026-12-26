"use client";

/**
 * Vehicle Form Modal Component
 * Requirements: 12.3, 12.4, 12.5, 10.1, 10.2, 10.13, 10.15
 */

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createVehicle, updateVehicle } from "@/lib/actions/vehicles";
import {
  uploadVehicleMedia,
  deleteVehicleMedia,
  updateVehicleImageOrder,
  setPrimaryVehicleImage,
} from "@/lib/actions/vehicle-media";
import {
  VehicleSchema,
  type VehicleInput,
} from "@/lib/validations/vehicle.schema";
import type {
  Vehicle,
  VehicleImage,
  VehicleVideo,
} from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ImageUpload } from "./image-upload";
import { VideoUpload } from "./video-upload";
import { ConfirmSampleVehicleForm } from "./confirm-sample-vehicle-form";

interface VehicleFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `is_sample` comes from migration 020 (not yet in the generated types). */
  vehicle: (Vehicle & { is_sample?: boolean }) | null;
  onSuccess: () => void;
  /** Caller holds `vehicles.update`: show the sample confirmation form. */
  canConfirmSample?: boolean;
}

export function VehicleFormModal({
  open,
  onOpenChange,
  vehicle,
  onSuccess,
  canConfirmSample = false,
}: VehicleFormModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [videoFiles, setVideoFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<VehicleImage[]>([]);
  const [existingVideos, setExistingVideos] = useState<VehicleVideo[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VehicleInput>({
    resolver: zodResolver(VehicleSchema),
  });

  // Load existing vehicle data
  useEffect(() => {
    if (vehicle) {
      reset({
        brand: vehicle.brand,
        model: vehicle.model,
        year: vehicle.year,
        type: vehicle.type,
        passengers: vehicle.passengers,
        transmission: vehicle.transmission,
        price_per_day: vehicle.price_per_day,
        description: vehicle.description || "",
        specifications: vehicle.specifications as any,
        is_featured: vehicle.is_featured,
        is_available: vehicle.is_available,
      });

      // Fetch existing images and videos
      fetchExistingMedia(vehicle.id);
    } else {
      reset({
        brand: "",
        model: "",
        year: new Date().getFullYear(),
        type: "sedan",
        passengers: 4,
        transmission: "automatic",
        price_per_day: 0,
        description: "",
        specifications: {},
        is_featured: false,
        is_available: true,
      });
      setExistingImages([]);
      setExistingVideos([]);
    }
  }, [vehicle, reset]);

  // Fetch existing images and videos for edit mode
  const fetchExistingMedia = async (vehicleId: string) => {
    const supabase = createClient();

    // Fetch images
    const { data: images, error: imagesError } = await supabase
      .from("vehicle_images")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("display_order");

    if (!imagesError && images) {
      setExistingImages(images as VehicleImage[]);
    }

    // Fetch videos
    const { data: videos, error: videosError } = await supabase
      .from("vehicle_videos")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("display_order");

    if (!videosError && videos) {
      setExistingVideos(videos as VehicleVideo[]);
    }
  };

  // Handle image delete
  const handleImageDelete = async (imageId: string) => {
    if (!vehicle) return;

    const result = await deleteVehicleMedia(vehicle.id, [imageId], []);
    if (result.success) {
      toast.success("Image deleted successfully");
      fetchExistingMedia(vehicle.id);
    } else {
      toast.error(result.error || "Failed to delete image");
    }
  };

  // Handle video delete
  const handleVideoDelete = async (videoId: string) => {
    if (!vehicle) return;

    const result = await deleteVehicleMedia(vehicle.id, [], [videoId]);
    if (result.success) {
      toast.success("Video deleted successfully");
      fetchExistingMedia(vehicle.id);
    } else {
      toast.error(result.error || "Failed to delete video");
    }
  };

  // Handle image reorder
  const handleImageReorder = async (
    imageOrders: { id: string; display_order: number }[],
  ) => {
    if (!vehicle) return;

    const result = await updateVehicleImageOrder(vehicle.id, imageOrders);
    if (result.success) {
      toast.success("Image order updated");
      fetchExistingMedia(vehicle.id);
    } else {
      toast.error(result.error || "Failed to update image order");
    }
  };

  // Handle set primary image
  const handleSetPrimary = async (imageId: string) => {
    if (!vehicle) return;

    const result = await setPrimaryVehicleImage(vehicle.id, imageId);
    if (result.success) {
      toast.success("Primary image updated");
      fetchExistingMedia(vehicle.id);
    } else {
      toast.error(result.error || "Failed to set primary image");
    }
  };

  // Handle form submission
  const onSubmit = async (data: VehicleInput) => {
    setSubmitting(true);

    try {
      let vehicleId: string;

      if (vehicle) {
        // Update existing vehicle
        const result = await updateVehicle(vehicle.id, data);
        if (!result.success) {
          toast.error(result.error || "Failed to update vehicle");
          setSubmitting(false);
          return;
        }
        vehicleId = vehicle.id;
      } else {
        // Create new vehicle
        const result = await createVehicle(data);
        if (!result.success || !result.data) {
          toast.error(result.error || "Failed to create vehicle");
          setSubmitting(false);
          return;
        }
        vehicleId = result.data.vehicleId;
      }

      // Upload media if any
      if (imageFiles.length > 0 || videoFiles.length > 0) {
        const formData = new FormData();

        // Add images
        imageFiles.forEach((file) => {
          formData.append("images", file);
        });

        // Add videos
        videoFiles.forEach((file) => {
          formData.append("videos", file);
        });

        const uploadResult = await uploadVehicleMedia(vehicleId, formData);

        if (!uploadResult.success) {
          toast.error(uploadResult.error || "Failed to upload media");
          setSubmitting(false);
          return;
        }

        toast.success(
          `Uploaded ${uploadResult.data?.images.length || 0} image(s) and ${uploadResult.data?.videos.length || 0} video(s)`,
        );
      }

      toast.success(
        vehicle
          ? "Vehicle updated successfully"
          : "Vehicle created successfully",
      );

      // Reset form
      setImageFiles([]);
      setVideoFiles([]);
      setExistingImages([]);
      setExistingVideos([]);

      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Form submission error:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-border bg-surface-raised">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-text-primary">
            {vehicle ? "Edit Vehicle" : "Add New Vehicle"}
          </DialogTitle>
        </DialogHeader>

        {vehicle?.is_sample && canConfirmSample && (
          <ConfirmSampleVehicleForm
            vehicleId={vehicle.id}
            vehicleName={`${vehicle.brand} ${vehicle.model}`}
            onConfirmed={() => {
              onSuccess();
              onOpenChange(false);
            }}
          />
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Brand */}
          <div>
            <Label htmlFor="brand" className="text-text-primary">
              Brand
            </Label>
            <Input
              id="brand"
              {...register("brand")}
              placeholder="e.g., Mercedes-Benz"
              className="border-input bg-surface text-text-primary"
            />
            {errors.brand && (
              <p className="mt-1 text-sm text-destructive">
                {errors.brand.message}
              </p>
            )}
          </div>

          {/* Model */}
          <div>
            <Label htmlFor="model" className="text-text-primary">
              Model
            </Label>
            <Input
              id="model"
              {...register("model")}
              placeholder="e.g., S-Class"
              className="border-input bg-surface text-text-primary"
            />
            {errors.model && (
              <p className="mt-1 text-sm text-destructive">
                {errors.model.message}
              </p>
            )}
          </div>

          {/* Year */}
          <div>
            <Label htmlFor="year" className="text-text-primary">
              Year
            </Label>
            <Input
              id="year"
              type="number"
              {...register("year", { valueAsNumber: true })}
              placeholder="2024"
              className="border-input bg-surface text-text-primary"
            />
            {errors.year && (
              <p className="mt-1 text-sm text-destructive">{errors.year.message}</p>
            )}
          </div>

          {/* Type */}
          <div>
            <Label htmlFor="type" className="text-text-primary">
              Type
            </Label>
            <select
              id="type"
              {...register("type")}
              className="w-full rounded-md border border-input bg-surface px-3 py-2 text-text-primary"
            >
              <option value="sedan">Sedan</option>
              <option value="suv">SUV</option>
              <option value="limousine">Limousine</option>
              <option value="luxury">Luxury</option>
            </select>
            {errors.type && (
              <p className="mt-1 text-sm text-destructive">{errors.type.message}</p>
            )}
          </div>

          {/* Passengers */}
          <div>
            <Label htmlFor="passengers" className="text-text-primary">
              Passengers
            </Label>
            <Input
              id="passengers"
              type="number"
              {...register("passengers", { valueAsNumber: true })}
              placeholder="4"
              className="border-input bg-surface text-text-primary"
            />
            {errors.passengers && (
              <p className="mt-1 text-sm text-destructive">
                {errors.passengers.message}
              </p>
            )}
          </div>

          {/* Transmission */}
          <div>
            <Label htmlFor="transmission" className="text-text-primary">
              Transmission
            </Label>
            <select
              id="transmission"
              {...register("transmission")}
              className="w-full rounded-md border border-input bg-surface px-3 py-2 text-text-primary"
            >
              <option value="automatic">Automatic</option>
              <option value="manual">Manual</option>
            </select>
            {errors.transmission && (
              <p className="mt-1 text-sm text-destructive">
                {errors.transmission.message}
              </p>
            )}
          </div>

          {/* Price per Day */}
          <div>
            <Label htmlFor="price_per_day" className="text-text-primary">
              Price per Day (₦)
            </Label>
            <Input
              id="price_per_day"
              type="number"
              step="0.01"
              {...register("price_per_day", { valueAsNumber: true })}
              placeholder="50000"
              className="border-input bg-surface text-text-primary"
            />
            {errors.price_per_day && (
              <p className="mt-1 text-sm text-destructive">
                {errors.price_per_day.message}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <Label htmlFor="description" className="text-text-primary">
              Description
            </Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder="Describe the vehicle features and amenities..."
              rows={4}
              className="border-input bg-surface text-text-primary"
            />
            {errors.description && (
              <p className="mt-1 text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          {/* Image Upload */}
          <div>
            <Label className="text-text-primary">Vehicle Images</Label>
            <ImageUpload
              vehicleId={vehicle?.id}
              existingImages={existingImages}
              onImagesChange={setImageFiles}
              onImageDelete={vehicle ? handleImageDelete : undefined}
              onImageReorder={vehicle ? handleImageReorder : undefined}
              onSetPrimary={vehicle ? handleSetPrimary : undefined}
              maxFiles={10}
            />
          </div>

          {/* Video Upload */}
          <div>
            <Label className="text-text-primary">Vehicle Videos</Label>
            <VideoUpload
              vehicleId={vehicle?.id}
              existingVideos={existingVideos}
              onVideosChange={setVideoFiles}
              onVideoDelete={vehicle ? handleVideoDelete : undefined}
              maxFiles={5}
            />
          </div>

          {/* Checkboxes */}
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <input
                id="is_featured"
                type="checkbox"
                {...register("is_featured")}
                className="h-4 w-4 rounded border-input"
              />
              <Label
                htmlFor="is_featured"
                className="cursor-pointer text-text-primary"
              >
                Featured Vehicle
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="is_available"
                type="checkbox"
                {...register("is_available")}
                className="h-4 w-4 rounded border-input"
              />
              <Label
                htmlFor="is_available"
                className="cursor-pointer text-text-primary"
              >
                Available for Booking
              </Label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border text-text-primary"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
            >
              {submitting ? "Saving..." : vehicle ? "Update" : "Create"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
