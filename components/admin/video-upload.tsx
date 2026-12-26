"use client";

/**
 * Video Upload Component
 * Drag-and-drop video upload with preview and progress indicators
 * Requirements: 10.7, 10.9, 10.11
 */

import { useState, useCallback, useRef } from "react";
import { X, Upload, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { VehicleVideo } from "@/types/database.types";

interface VideoUploadProps {
  vehicleId?: string;
  existingVideos?: VehicleVideo[];
  onVideosChange: (files: File[]) => void;
  onVideoDelete?: (videoId: string) => void;
  maxFiles?: number;
}

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

interface VideoPreview {
  file: File;
  url: string;
}

export function VideoUpload({
  vehicleId: _vehicleId,
  existingVideos = [],
  onVideosChange,
  onVideoDelete,
  maxFiles = 5,
}: VideoUploadProps) {
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<VideoPreview[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Validate file
  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `Invalid file type. Allowed: MP4, WebM, MOV`;
    }
    if (file.size > MAX_FILE_SIZE) {
      return `File size exceeds 50MB limit`;
    }
    return null;
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Handle file selection
  const handleFileSelect = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;

      const fileArray = Array.from(files);
      const totalVideos =
        existingVideos.length + newFiles.length + fileArray.length;

      if (totalVideos > maxFiles) {
        toast.error(`Maximum ${maxFiles} videos allowed per vehicle`);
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
      const newPreviews: VideoPreview[] = validFiles.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      }));

      setPreviews((prev) => [...prev, ...newPreviews]);
      const updatedFiles = [...newFiles, ...validFiles];
      setNewFiles(updatedFiles);
      onVideosChange(updatedFiles);
    },
    [existingVideos.length, newFiles, maxFiles, onVideosChange],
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

  // Remove new video preview
  const removeNewVideo = (index: number) => {
    // Revoke object URL to free memory
    URL.revokeObjectURL(previews[index].url);

    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));

    const updatedFiles = newFiles.filter((_, i) => i !== index);
    onVideosChange(updatedFiles);
  };

  // Delete existing video
  const deleteExistingVideo = (videoId: string) => {
    if (onVideoDelete) {
      onVideoDelete(videoId);
    }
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
          aria-label="Upload vehicle videos"
        />

        <div className="flex flex-col items-center gap-3">
          <Upload className="h-12 w-12 text-accent-gold" />
          <div>
            <p className="text-lg font-semibold text-text-primary">
              Drop videos here or click to browse
            </p>
            <p className="mt-1 text-sm text-text-muted">
              MP4, WebM, MOV • Max 50MB per video • Up to {maxFiles} videos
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

      {/* Existing videos */}
      {existingVideos.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold text-text-primary">
            Existing Videos ({existingVideos.length})
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {existingVideos.map((video, index) => (
              <div
                key={video.id}
                className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-surface"
              >
                {/* Video thumbnail or placeholder */}
                {video.thumbnail_url ? (
                  <img
                    src={video.thumbnail_url}
                    alt={`Video ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-surface-muted">
                    <Play className="h-12 w-12 text-accent-gold" />
                  </div>
                )}

                {/* Play icon overlay */}
                <div className="absolute inset-0 flex items-center justify-center bg-surface-inverse/40">
                  <div className="rounded-full bg-accent-gold p-3">
                    <Play className="h-6 w-6 text-accent-gold-foreground" />
                  </div>
                </div>

                {/* Delete button */}
                {onVideoDelete && (
                  <button
                    type="button"
                    onClick={() => deleteExistingVideo(video.id)}
                    className="absolute right-2 top-2 rounded-full bg-destructive p-2 text-destructive-foreground opacity-0 transition-opacity hover:bg-destructive/90 group-hover:opacity-100"
                    title="Delete video"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                {/* Video info */}
                <div className="absolute bottom-0 left-0 right-0 bg-surface-inverse/70 p-2 text-xs text-text-on-inverse">
                  Video {index + 1}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New video previews */}
      {previews.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold text-text-primary">
            New Videos ({previews.length})
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {previews.map((preview, index) => (
              <div
                key={index}
                className="group relative overflow-hidden rounded-lg border border-border bg-surface"
              >
                {/* Video preview */}
                <div className="relative aspect-video">
                  <video
                    src={preview.url}
                    className="h-full w-full object-cover"
                    preload="metadata"
                  />

                  {/* Play icon overlay */}
                  <div className="absolute inset-0 flex items-center justify-center bg-surface-inverse/40">
                    <div className="rounded-full bg-accent-gold p-3">
                      <Play className="h-6 w-6 text-accent-gold-foreground" />
                    </div>
                  </div>

                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={() => removeNewVideo(index)}
                    className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 text-destructive-foreground opacity-0 transition-opacity hover:bg-destructive/90 group-hover:opacity-100"
                    title="Remove video"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>

                {/* File info */}
                <div className="bg-surface-muted p-3">
                  <p className="truncate text-sm text-text-primary">
                    {preview.file.name}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {formatFileSize(preview.file.size)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload info */}
      <p className="text-xs text-text-muted">
        Total: {existingVideos.length + newFiles.length} / {maxFiles} videos
      </p>
    </div>
  );
}
