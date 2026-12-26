# Vehicle Images

This directory is intended for vehicle images uploaded through the admin panel.

## Current Implementation

Since actual vehicle images are not yet uploaded, the application uses high-quality fallback images from Unsplash based on:

1. **Brand-specific images**: Each major luxury brand has a dedicated fallback image
2. **Type-specific images**: Fallback images for luxury, sedan, SUV, limousine, and sports vehicles
3. **Default fallback**: A generic luxury car image for any unmatched vehicles

## Image Utility

The `lib/utils/vehicle-images.ts` utility provides:

- `getVehicleImageUrl(vehicle, imageUrl?)`: Returns the appropriate image URL with fallback
- `getVehicleGalleryImages(vehicle, imageUrls?)`: Returns gallery images with fallbacks
- `isPlaceholderImage(url)`: Checks if an image is a placeholder

## Supported Brands

The following brands have dedicated fallback images:

- Mercedes-Benz
- BMW
- Range Rover
- Audi
- Lexus
- Cadillac
- Lincoln
- Genesis
- Jaguar
- Porsche
- Bentley
- Rolls-Royce

## Future Implementation

When implementing actual image uploads:

1. Images should be stored in this directory or in cloud storage (e.g., Supabase Storage)
2. Update the `vehicle_images` table with actual image URLs
3. The fallback system will automatically use real images when available
4. The utility functions will continue to work seamlessly

## Image Requirements

For best results, vehicle images should be:

- Format: JPG or WebP
- Dimensions: Minimum 1200x800px (3:2 aspect ratio)
- File size: Under 500KB (optimized)
- Quality: High resolution, professional photography
- Content: Clear view of the vehicle, good lighting, clean background
