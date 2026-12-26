"use client";

/**
 * Image Upload Component
 * Drag-and-drop image upload with preview, reordering, and primary selection
 * Requirements: 10.7, 10.8, 10.10, 10.14
 */

import { useState, useCallback, useRef } from "react";
import Image from "next/image";
import { X, Upload, Star, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { VehicleImage } from "@/types/database.types";

interface ImageUploadProps {
  vehicleId?: string;
  existingImages?: VehicleImage[];
  onImagesChange: (files: File[]) => void;
  onImageDelete?: (imageId: string) => void;
  onImageReorder?: (
    imageOrders: { id: string; display_order: number }[],
  ) => void;
  onSetPrimary?: (imageId: string) => void;
  maxFiles?: number;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export function ImageUpload({
  vehicleId: _vehicleId,
  existingImages = [],
  onImagesChange,
  onImageDelete,
  onImageReorder,
  onSetPrimary,
  maxFiles = 10,
}: ImageUploadProps) {
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Validate file
  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `Invalid file type. Allowed: JPEG, PNG, WebP`;
    }
    if (file.size > MAX_FILE_SIZE) {
      return `File size exceeds 5MB limit`;
    }
    return null;
  };

  // Handle file selection
  const handleFileSelect = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;

      const fileArray = Array.from(files);
      const totalImages =
        existingImages.length + newFiles.length + fileArray.length;

      if (totalImages > maxFiles) {
        toast.error(`Maximum ${maxFiles} images allowed per vehicle`);
        return;
      }

      // Validate each file
      const validFiles: File[] = [];
      for (const file of fileArray) {
        const error = validateFile(file);
        if (error) {
          toast.error(`${file.name}: ${error}`);
          continue;
        }
        validFiles.push(file);
      }

      if (validFiles.length === 0) return;

      // Create previews
      const newPreviews: string[] = [];
      validFiles.forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          newPreviews.push(reader.result as string);
          if (newPreviews.length === validFiles.length) {
            setPreviews((prev) => [...prev, ...newPreviews]);
          }
        };
        reader.readAsDataURL(file);
      });

      const updatedFiles = [...newFiles, ...validFiles];
      setNewFiles(updatedFiles);
      onImagesChange(updatedFiles);
    },
    [existingImages.length, newFiles, maxFiles, onImagesChange],
  );

  // Handle drag and drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  // Handle file input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files);
  };

  // Remove new image preview
  const removeNewImage = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));

    const updatedFiles = newFiles.filter((_, i) => i !== index);
    onImagesChange(updatedFiles);
  };

  // Delete existing image
  const deleteExistingImage = (imageId: string) => {
    if (onImageDelete) {
      onImageDelete(imageId);
    }
  };

  // Set primary image
  const setPrimaryImage = (imageId: string) => {
    if (onSetPrimary) {
      onSetPrimary(imageId);
    }
  };

  // Drag and drop reordering for existing images
  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOverImage = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
  };

  const handleDropImage = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) return;

    const reorderedImages = [...existingImages];
    const [draggedImage] = reorderedImages.splice(draggedIndex, 1);
    reorderedImages.splice(dropIndex, 0, draggedImage);

    // Update display orders
    const imageOrders = reorderedImages.map((img, idx) => ({
      id: img.id,
      display_order: idx,
    }));

    if (onImageReorder) {
      onImageReorder(imageOrders);
    }

    setDraggedIndex(null);
  };

  return (
    <div className="space-y-4">
      {/* Drag and drop zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative rounded-lg border-2 border-dashed p-8 text-center transition-colors
          ${
            dragOver
              ? "border-accent-gold bg-accent-gold/10"
              : "border-border bg-surface"
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_TYPES.join(",")}
          multiple
          onChange={handleInputChange}
          className="hidden"
          aria-label="Upload vehicle images"
        />

        <div className="flex flex-col items-center gap-3">
          <Upload className="h-12 w-12 text-accent-gold" />
          <div>
            <p className="text-lg font-semibold text-text-primary">
              Drop images here or click to browse
            </p>
            <p className="mt-1 text-sm text-text-muted">
              JPEG, PNG, WebP • Max 5MB per image • Up to {maxFiles} images
            </p>
          </div>
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
          >
            Browse Files
          </Button>
        </div>
      </div>

      {/* Existing images */}
      {existingImages.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold text-text-primary">
            Existing Images ({existingImages.length})
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {existingImages.map((image, index) => (
              <div
                key={image.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragOver={(e) => handleDragOverImage(e, index)}
                onDrop={(e) => handleDropImage(e, index)}
                className="group relative aspect-video cursor-move overflow-hidden rounded-lg border border-border bg-surface"
              >
                <Image
                  src={image.image_url}
                  alt={`Vehicle image ${index + 1}`}
                  fill
                  className="object-cover"
                />

                {/* Primary badge */}
                {image.is_primary && (
                  <div className="absolute left-2 top-2 rounded bg-accent-gold px-2 py-1 text-xs font-semibold text-accent-gold-foreground">
                    Primary
                  </div>
                )}

                {/* Drag handle */}
                <div className="absolute left-2 top-2 opacity-0 transition-opacity group-hover:opacity-100">
                  <GripVertical className="h-5 w-5 text-text-on-inverse drop-shadow-lg" />
                </div>

                {/* Actions overlay */}
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-surface-inverse/60 opacity-0 transition-opacity group-hover:opacity-100">
                  {!image.is_primary && onSetPrimary && (
                    <button
                      type="button"
                      onClick={() => setPrimaryImage(image.id)}
                      className="rounded-full bg-accent-gold p-2 text-accent-gold-foreground hover:bg-accent-gold/90"
                      title="Set as primary"
                    >
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  {onImageDelete && (
                    <button
                      type="button"
                      onClick={() => deleteExistingImage(image.id)}
                      className="rounded-full bg-destructive p-2 text-destructive-foreground hover:bg-destructive/90"
                      title="Delete image"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New image previews */}
      {previews.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold text-text-primary">
            New Images ({previews.length})
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {previews.map((preview, index) => (
              <div
                key={index}
                className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-surface"
              >
                <Image
                  src={preview}
                  alt={`Preview ${index + 1}`}
                  fill
                  className="object-cover"
                />

                {/* Delete button */}
                <button
                  type="button"
                  onClick={() => removeNewImage(index)}
                  className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 text-destructive-foreground opacity-0 transition-opacity hover:bg-destructive/90 group-hover:opacity-100"
                  title="Remove image"
                >
                  <X className="h-3 w-3" />
                </button>

                {/* File info */}
                <div className="absolute bottom-0 left-0 right-0 bg-surface-inverse/70 p-2 text-xs text-text-on-inverse opacity-0 transition-opacity group-hover:opacity-100">
                  {newFiles[index]?.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload info */}
      <p className="text-xs text-text-muted">
        Total: {existingImages.length + newFiles.length} / {maxFiles} images
      </p>
    </div>
  );
}
