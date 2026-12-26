# Vehicle Image Storage Implementation

**Task**: 5.3 - Implement vehicle image upload to Supabase Storage  
**Requirements**: 4.11, 12.4  
**Status**: ✅ Complete

## Overview

This implementation provides a complete solution for uploading, managing, and deleting vehicle images in Supabase Storage. The utility supports multiple image uploads with display order, file validation, and optimization hooks.

## Files Created

### 1. Core Utility

- **`lib/utils/storage.ts`** - Main storage utility with all upload/delete functions
  - `uploadVehicleImage()` - Upload single image
  - `uploadVehicleImages()` - Upload multiple images
  - `deleteVehicleImage()` - Delete single image
  - `deleteVehicleImages()` - Delete multiple images
  - `getVehicleImageUrl()` - Get public URL
  - `ensureVehicleImagesBucket()` - Bucket setup

### 2. Documentation

- **`lib/utils/storage.README.md`** - Complete usage guide with examples
- **`lib/utils/STORAGE_IMPLEMENTATION.md`** - This file

### 3. Integration Examples

- **`lib/utils/storage-integration-example.ts`** - Reference implementations showing:
  - Create vehicle with images
  - Add images to existing vehicle
  - Delete vehicle with images
  - Delete single image
  - Reorder images
  - Set primary image
  - Fetch vehicle with images

### 4. Database Migration

- **`supabase/migrations/002_vehicle_images_storage.sql`** - Creates bucket and RLS policies

### 5. Setup Script

- **`scripts/setup-storage.ts`** - Automated bucket setup script

### 6. Tests

- **`lib/utils/storage.test.ts`** - Unit tests (requires vitest setup)

## Features Implemented

### ✅ File Validation

- Type checking (JPEG, JPG, PNG, WebP)
- Size limit enforcement (5MB max)
- Descriptive error messages

### ✅ Storage Management

- Unique file path generation
- Organized folder structure by vehicle ID
- Filename sanitization
- Timestamp-based naming

### ✅ Multiple Image Support

- Parallel uploads for performance
- Display order tracking
- Primary image designation
- Batch operations

### ✅ Security

- RLS policies for storage bucket
- Public read access (for vehicle listings)
- Authenticated upload only
- Admin-only delete permissions

### ✅ Error Handling

- Comprehensive error messages
- Graceful failure handling
- Console logging for debugging
- Type-safe error returns

### ✅ Optimization Ready

- Placeholder for image optimization
- Documentation for production implementation
- Recommendations for sharp/browser-image-compression

## Storage Structure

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

## Database Schema

The implementation works with the existing `vehicle_images` table:

```sql
CREATE TABLE vehicle_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## Setup Instructions

### 1. Run Database Migration

```bash
npx supabase migration up
```

This creates the storage bucket and sets up RLS policies.

### 2. Verify Bucket Creation

Option A - Using the setup script:

```bash
npx tsx scripts/setup-storage.ts
```

Option B - Manual verification in Supabase Dashboard:

- Navigate to Storage
- Verify `vehicle-images` bucket exists
- Check bucket is public
- Verify policies are applied

### 3. Environment Variables

Ensure these are set in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key  # For setup script
```

## Usage Examples

### Basic Upload

```typescript
import { uploadVehicleImage } from "@/lib/utils/storage";

const file = // File from input
const result = await uploadVehicleImage("vehicle-id", file);

if ("error" in result) {
  console.error(result.error);
} else {
  // Save result.url to database
  await supabase.from("vehicle_images").insert({
    vehicle_id: "vehicle-id",
    image_url: result.url,
    display_order: 0,
    is_primary: true,
  });
}
```

### Multiple Images with Display Order

```typescript
import { uploadVehicleImages } from "@/lib/utils/storage";

const files = // File[] from input
const results = await uploadVehicleImages("vehicle-id", files);

const imageRecords = results
  .filter((r) => "url" in r)
  .map((r, index) => ({
    vehicle_id: "vehicle-id",
    image_url: r.url,
    display_order: index,
    is_primary: index === 0,
  }));

await supabase.from("vehicle_images").insert(imageRecords);
```

### Delete with Cleanup

```typescript
import { deleteVehicleImages } from "@/lib/utils/storage";

// Get image paths
const { data: images } = await supabase
  .from("vehicle_images")
  .select("image_url")
  .eq("vehicle_id", vehicleId);

// Extract paths and delete
const paths = images.map(extractPathFromUrl);
await deleteVehicleImages(paths);

// Delete vehicle (cascade deletes image records)
await supabase.from("vehicles").delete().eq("id", vehicleId);
```

## Integration with Vehicle Actions

The storage utility is designed to work seamlessly with the existing vehicle Server Actions in `lib/actions/vehicles.ts`. See `storage-integration-example.ts` for complete integration patterns.

### Key Integration Points

1. **Create Vehicle** - Upload images after vehicle creation
2. **Update Vehicle** - Add/remove images from existing vehicle
3. **Delete Vehicle** - Clean up storage before deletion
4. **Image Management** - Reorder, set primary, delete individual images

## Testing

Unit tests are provided in `storage.test.ts`. To run tests:

1. Install vitest (if not already installed):

```bash
npm install -D vitest @vitest/ui
```

2. Add test script to `package.json`:

```json
{
  "scripts": {
    "test": "vitest"
  }
}
```

3. Run tests:

```bash
npm test lib/utils/storage.test.ts
```

## Security Considerations

### RLS Policies Applied

1. **Public Read** - Anyone can view images (required for public listings)
2. **Authenticated Upload** - Only logged-in users can upload
3. **Admin Delete** - Only admins can delete images
4. **Admin Update** - Only admins can update image metadata

### File Validation

- Type whitelist prevents malicious file uploads
- Size limit prevents storage abuse
- Path sanitization prevents directory traversal
- Unique naming prevents overwrites

## Performance Optimization

### Current Implementation

- Parallel uploads for multiple files
- CDN delivery via Supabase Storage
- Cache control headers (1 hour)

### Future Enhancements

- [ ] Implement actual image optimization with sharp
- [ ] Add thumbnail generation
- [ ] Implement progressive image loading
- [ ] Add WebP conversion for better compression
- [ ] Implement upload progress tracking
- [ ] Add retry logic for failed uploads

## Production Recommendations

### Image Optimization

For production, implement actual image optimization:

```typescript
import sharp from "sharp";

async function optimizeImage(file: File): Promise<Buffer> {
  const buffer = await file.arrayBuffer();

  return sharp(Buffer.from(buffer))
    .resize(1920, 1080, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85 })
    .toBuffer();
}
```

### Monitoring

Consider adding:

- Upload success/failure metrics
- Storage usage tracking
- Error logging to monitoring service
- Performance metrics for upload times

### Backup Strategy

- Regular backups of storage bucket
- Retention policy for deleted images
- Disaster recovery plan

## Troubleshooting

### Bucket Not Found

- Run migration: `npx supabase migration up`
- Or run setup script: `npx tsx scripts/setup-storage.ts`

### Upload Fails

- Check file size (max 5MB)
- Verify file type (JPEG, PNG, WebP only)
- Ensure user is authenticated
- Check Supabase Storage quota

### Delete Fails

- Verify user has admin role
- Check RLS policies are applied
- Ensure image path is correct

### Images Not Displaying

- Verify bucket is public
- Check image URL format
- Ensure CORS is configured in Supabase

## Requirements Validation

### Requirement 4.11 ✅

> "THE Platform SHALL upload and retrieve vehicle images from Supabase Storage"

- ✅ Upload functionality implemented
- ✅ Retrieve via public URLs
- ✅ Storage bucket configured
- ✅ RLS policies applied

### Requirement 12.4 ✅

> "WHEN creating or updating a Vehicle, THE Platform SHALL allow multi-image upload to Supabase Storage"

- ✅ Multiple image upload support
- ✅ Display order tracking
- ✅ Primary image designation
- ✅ Integration examples provided

## Next Steps

To complete the vehicle image upload feature:

1. **Integrate with Vehicle Actions** (Task 5.4+)
   - Add image upload to `createVehicle()` action
   - Add image management to `updateVehicle()` action
   - Add cleanup to `deleteVehicle()` action

2. **Create Upload UI Components** (Future task)
   - File input with drag-and-drop
   - Image preview before upload
   - Progress indicators
   - Reorder interface

3. **Implement Image Gallery** (Future task)
   - Display images in vehicle details
   - Lightbox for full-size viewing
   - Thumbnail navigation

4. **Add Image Optimization** (Production)
   - Install sharp: `npm install sharp`
   - Implement resize and compression
   - Add WebP conversion

## Support

For questions or issues:

- Review `storage.README.md` for detailed usage
- Check `storage-integration-example.ts` for patterns
- Refer to Supabase Storage documentation
- Check RLS policies in Supabase Dashboard

---

**Implementation Date**: 2024  
**Developer**: Kiro AI  
**Status**: Ready for integration
