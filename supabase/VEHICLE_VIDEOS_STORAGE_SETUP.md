# Vehicle Videos Storage Bucket Setup

## Overview

This document describes the setup and configuration of the `vehicle-videos` storage bucket in Supabase for storing vehicle video files.

## Requirements

- **Requirement 10.4**: Video file type validation (MP4, WebM, MOV)
- **Requirement 10.6**: Video file size validation (50MB max)
- **Requirement 10.12**: Database schema for vehicle videos

## Storage Bucket Configuration

### Bucket Details

- **Bucket ID**: `vehicle-videos`
- **Bucket Name**: `vehicle-videos`
- **Public Access**: `true` (allows public read access to video URLs)
- **Max File Size**: `52428800` bytes (50MB)
- **Allowed MIME Types**:
  - `video/mp4` (MP4 format)
  - `video/webm` (WebM format)
  - `video/quicktime` (MOV format)

### File Naming Convention

Videos are stored using the following path pattern:

```
{vehicleId}/{timestamp}-{filename}.{ext}
```

Example:

```
550e8400-e29b-41d4-a716-446655440000/1704067200000-exterior-tour.mp4
550e8400-e29b-41d4-a716-446655440000/1704067201000-interior-view.webm
```

## Storage Policies

### 1. Public Read Access

- **Policy Name**: "Public read access for vehicle videos"
- **Operation**: SELECT
- **Access**: Anyone can read/view videos
- **Purpose**: Allows customers to view vehicle videos on the website

### 2. Authenticated Upload

- **Policy Name**: "Authenticated users can upload vehicle videos"
- **Operation**: INSERT
- **Access**: Any authenticated user
- **Purpose**: Allows admins to upload videos through the admin panel

### 3. Admin Delete

- **Policy Name**: "Admins can delete vehicle videos"
- **Operation**: DELETE
- **Access**: Users with `role = 'admin'` in profiles table
- **Purpose**: Allows admins to remove videos from storage

### 4. Admin Update

- **Policy Name**: "Admins can update vehicle videos"
- **Operation**: UPDATE
- **Access**: Users with `role = 'admin'` in profiles table
- **Purpose**: Allows admins to update video metadata

## Database Integration

### vehicle_videos Table

The `vehicle_videos` table stores metadata about uploaded videos:

| Column          | Type        | Description                                    |
| --------------- | ----------- | ---------------------------------------------- |
| `id`            | UUID        | Primary key                                    |
| `vehicle_id`    | UUID        | Foreign key to vehicles table (CASCADE delete) |
| `video_url`     | TEXT        | Full URL to video in storage bucket            |
| `thumbnail_url` | TEXT        | Optional URL to video thumbnail image          |
| `display_order` | INTEGER     | Order for displaying videos in gallery         |
| `created_at`    | TIMESTAMPTZ | Timestamp of video upload                      |

### Indexes

- `idx_vehicle_videos_vehicle_id`: Index on `vehicle_id` for fast lookups
- `idx_vehicle_videos_display_order`: Composite index on `(vehicle_id, display_order)` for ordered queries

## Setup Instructions

### Automatic Setup (via Migration)

The storage bucket and policies are automatically created when running the migration:

```bash
# Apply the migration
supabase db push

# Or if using Supabase CLI locally
supabase migration up
```

The migration file `003_vehicle_videos_table.sql` includes:

1. Table creation
2. Index creation
3. RLS policies for the table
4. Storage bucket creation
5. Storage policies

### Manual Setup (if needed)

If you need to create the bucket manually in the Supabase Dashboard:

1. Navigate to **Storage** in the Supabase Dashboard
2. Click **New bucket**
3. Configure:
   - Name: `vehicle-videos`
   - Public bucket: ✓ (checked)
   - File size limit: `50 MB`
   - Allowed MIME types: `video/mp4, video/webm, video/quicktime`
4. Click **Create bucket**
5. Navigate to **Policies** tab
6. Add the four policies as defined in the migration file

## Usage in Application

### Uploading Videos

```typescript
import { createClient } from "@/lib/supabase/client";

async function uploadVehicleVideo(
  vehicleId: string,
  videoFile: File,
): Promise<string> {
  const supabase = createClient();

  // Generate unique filename
  const timestamp = Date.now();
  const filename = `${timestamp}-${videoFile.name}`;
  const filePath = `${vehicleId}/${filename}`;

  // Upload to storage
  const { data, error } = await supabase.storage
    .from("vehicle-videos")
    .upload(filePath, videoFile, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) throw error;

  // Get public URL
  const {
    data: { publicUrl },
  } = supabase.storage.from("vehicle-videos").getPublicUrl(filePath);

  return publicUrl;
}
```

### Retrieving Videos

```typescript
async function getVehicleVideos(vehicleId: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("vehicle_videos")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("display_order", { ascending: true });

  if (error) throw error;
  return data;
}
```

### Deleting Videos

```typescript
async function deleteVehicleVideo(videoId: string, videoUrl: string) {
  const supabase = createClient();

  // Extract path from URL
  const url = new URL(videoUrl);
  const pathParts = url.pathname.split("/vehicle-videos/");
  const filePath = pathParts[1];

  // Delete from storage
  const { error: storageError } = await supabase.storage
    .from("vehicle-videos")
    .remove([filePath]);

  if (storageError) throw storageError;

  // Delete from database
  const { error: dbError } = await supabase
    .from("vehicle_videos")
    .delete()
    .eq("id", videoId);

  if (dbError) throw dbError;
}
```

## CORS Configuration

The storage bucket is configured with public access, which automatically handles CORS for video playback in browsers. No additional CORS configuration is needed.

## Performance Considerations

### Video Optimization

Before uploading, consider:

- **Compression**: Use H.264 codec for MP4 files for best compatibility
- **Resolution**: Limit to 1080p (1920x1080) for web playback
- **Bitrate**: Target 5-8 Mbps for good quality at reasonable file size
- **Duration**: Keep videos under 2 minutes for better user experience

### Thumbnail Generation

Generate thumbnails for videos to improve gallery performance:

- Extract frame at 1-2 seconds into video
- Save as JPEG at 640x360 resolution
- Upload to `vehicle-images` bucket
- Store URL in `thumbnail_url` column

### CDN Caching

Supabase Storage uses a CDN with the following cache headers:

- `Cache-Control: public, max-age=3600` (1 hour)
- Videos are cached at edge locations for faster delivery

## Security Considerations

### File Validation

Always validate files on the server side:

1. Check MIME type matches allowed types
2. Verify file size is under 50MB limit
3. Scan for malicious content if possible
4. Validate file extension matches MIME type

### Access Control

- Public read access allows anyone to view videos via URL
- Only authenticated admins can upload/delete videos
- RLS policies enforce admin role requirement
- Storage policies mirror database RLS policies

## Troubleshooting

### Upload Fails

**Error**: "File size exceeds limit"

- **Solution**: Compress video or reduce resolution to stay under 50MB

**Error**: "Invalid MIME type"

- **Solution**: Ensure video is in MP4, WebM, or MOV format

### Videos Not Playing

**Issue**: Video URL returns 404

- **Solution**: Check that file was uploaded successfully and URL is correct

**Issue**: Video loads slowly

- **Solution**: Compress video or reduce bitrate

### Permission Denied

**Error**: "new row violates row-level security policy"

- **Solution**: Ensure user has admin role in profiles table

## Monitoring

Monitor storage usage in Supabase Dashboard:

- Navigate to **Storage** → **vehicle-videos**
- View total storage used
- Check number of files
- Review recent uploads

Set up alerts for:

- Storage approaching quota limits
- Unusual upload patterns
- Failed upload attempts
