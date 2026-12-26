# Vehicle Image Storage Utility

This utility handles uploading, retrieving, and deleting vehicle images in Supabase Storage.

**Requirements**: 4.11, 12.4

## Features

- ✅ Upload single or multiple vehicle images
- ✅ Automatic file validation (type and size)
- ✅ Image optimization support (placeholder for production implementation)
- ✅ Display order management for multiple images
- ✅ Delete single or multiple images
- ✅ Public URL generation
- ✅ Automatic bucket creation

## Setup

### 1. Run the Migration

Apply the storage bucket migration:

```bash
npx supabase migration up
```

Or manually create the bucket in Supabase Dashboard:

- Go to Storage
- Create bucket named `vehicle-images`
- Set as public
- Set file size limit to 5MB
- Set allowed MIME types: `image/jpeg`, `image/jpg`, `image/png`, `image/webp`

### 2. Configure Storage Policies

The migration includes RLS policies for:

- Public read access
- Authenticated users can upload
- Admins can delete and update

## Usage

### Upload Single Image

```typescript
import { uploadVehicleImage } from "@/lib/utils/storage";

const file = // File from input
const result = await uploadVehicleImage("vehicle-id-123", file);

if ("error" in result) {
  console.error("Upload failed:", result.error);
} else {
  console.log("Image uploaded:", result.url);
  // Save result.url to database
}
```

### Upload Multiple Images

```typescript
import { uploadVehicleImages } from "@/lib/utils/storage";

const files = // File[] from input
const results = await uploadVehicleImages("vehicle-id-123", files);

results.forEach((result, index) => {
  if ("error" in result) {
    console.error(`Image ${index} failed:`, result.error);
  } else {
    console.log(`Image ${index} uploaded:`, result.url);
    // Save to database with display_order = index
  }
});
```

### Delete Image

```typescript
import { deleteVehicleImage } from "@/lib/utils/storage";

const imagePath = "vehicle-123/123456-image.jpg"; // From database
const result = await deleteVehicleImage(imagePath);

if (result.success) {
  console.log("Image deleted successfully");
} else {
  console.error("Delete failed:", result.error);
}
```

### Delete Multiple Images

```typescript
import { deleteVehicleImages } from "@/lib/utils/storage";

const imagePaths = [
  "vehicle-123/123456-image1.jpg",
  "vehicle-123/123457-image2.jpg",
];

const result = await deleteVehicleImages(imagePaths);

if (result.success) {
  console.log("Images deleted successfully");
} else {
  console.error("Delete failed:", result.error);
}
```

### Get Public URL

```typescript
import { getVehicleImageUrl } from "@/lib/utils/storage";

const imagePath = "vehicle-123/123456-image.jpg";
const url = await getVehicleImageUrl(imagePath);

console.log("Public URL:", url);
```

## Integration with Vehicle Server Actions

Example usage in `lib/actions/vehicles.ts`:

```typescript
import { uploadVehicleImages, deleteVehicleImages } from "@/lib/utils/storage";

export async function createVehicle(data: VehicleInput, images: File[]) {
  // 1. Create vehicle record
  const vehicle = await supabase
    .from("vehicles")
    .insert(data)
    .select()
    .single();

  // 2. Upload images
  const uploadResults = await uploadVehicleImages(vehicle.id, images);

  // 3. Save image records to database
  const imageRecords = uploadResults
    .filter((result) => "url" in result)
    .map((result, index) => ({
      vehicle_id: vehicle.id,
      image_url: result.url,
      display_order: index,
      is_primary: index === 0,
    }));

  await supabase.from("vehicle_images").insert(imageRecords);

  return vehicle;
}

export async function deleteVehicle(vehicleId: string) {
  // 1. Get all image paths
  const { data: images } = await supabase
    .from("vehicle_images")
    .select("image_url")
    .eq("vehicle_id", vehicleId);

  // 2. Extract paths from URLs
  const imagePaths =
    images?.map((img) => {
      const url = new URL(img.image_url);
      return url.pathname.split("/").slice(-2).join("/"); // Extract path
    }) || [];

  // 3. Delete from storage
  if (imagePaths.length > 0) {
    await deleteVehicleImages(imagePaths);
  }

  // 4. Delete vehicle (cascade will delete image records)
  await supabase.from("vehicles").delete().eq("id", vehicleId);
}
```

## File Validation

### Allowed File Types

- `image/jpeg`
- `image/jpg`
- `image/png`
- `image/webp`

### File Size Limit

- Maximum: 5MB per file

### Validation Errors

- "Invalid file type. Allowed types: ..."
- "File size exceeds 5MB limit"

## Image Optimization

The utility includes a placeholder `optimizeImage()` function. For production, implement:

1. **Resize images** to max dimensions (e.g., 1920x1080)
2. **Compress quality** (e.g., 85%)
3. **Convert to WebP** for better compression

Recommended libraries:

- Server-side: `sharp` (Node.js)
- Client-side: `browser-image-compression`

Example with sharp:

```typescript
import sharp from "sharp";

async function optimizeImage(file: File): Promise<Buffer> {
  const buffer = await file.arrayBuffer();

  return sharp(Buffer.from(buffer))
    .resize(1920, 1080, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}
```

## Storage Structure

Images are stored with the following path structure:

```
vehicle-images/
  └── {vehicleId}/
      ├── {timestamp}-{sanitized-filename}.jpg
      ├── {timestamp}-{sanitized-filename}.jpg
      └── ...
```

Example:

```
vehicle-images/
  └── 550e8400-e29b-41d4-a716-446655440000/
      ├── 1704067200000-mercedes-s-class-front.jpg
      ├── 1704067201000-mercedes-s-class-interior.jpg
      └── 1704067202000-mercedes-s-class-rear.jpg
```

## Error Handling

All functions return either a success result or an error object:

```typescript
// Success
{ url: string, path: string }

// Error
{ error: string }

// Delete success
{ success: true }

// Delete error
{ success: false, error: string }
```

Always check for errors before proceeding:

```typescript
const result = await uploadVehicleImage(vehicleId, file);

if ("error" in result) {
  // Handle error
  toast.error(result.error);
  return;
}

// Use result.url
```

## Testing

Unit tests are provided in `storage.test.ts`. To run tests:

```bash
npm test lib/utils/storage.test.ts
```

## Security

- **RLS Policies**: Storage bucket has Row Level Security policies
- **Public Read**: Anyone can view images (required for public vehicle listings)
- **Authenticated Upload**: Only authenticated users can upload
- **Admin Delete**: Only admins can delete images
- **File Validation**: Type and size validation prevents malicious uploads
- **Path Sanitization**: Filenames are sanitized to prevent path traversal

## Performance Considerations

1. **Parallel Uploads**: `uploadVehicleImages()` uploads files in parallel
2. **Caching**: Public URLs include cache control headers (1 hour)
3. **CDN**: Supabase Storage uses CDN for fast delivery
4. **Optimization**: Implement image optimization to reduce file sizes

## Future Enhancements

- [ ] Implement actual image optimization with sharp
- [ ] Add image cropping/resizing options
- [ ] Support for image metadata (EXIF data)
- [ ] Thumbnail generation
- [ ] Progress tracking for large uploads
- [ ] Retry logic for failed uploads
- [ ] Image format conversion (auto WebP)
