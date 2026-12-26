# Hilton-Rides Image Assets Guide

This guide provides comprehensive instructions for adding and managing image assets for the Hilton-Rides luxury car rental platform.

## Directory Structure

```
public/images/
├── vehicles/          # Vehicle photos (48 images required)
├── hero/             # Homepage hero section images/videos
├── brands/           # Brand logos and partner logos
└── IMAGE_ASSETS_GUIDE.md
```

## Quick Start

### Option 1: Use Placeholder Service (Development)

For rapid development, use placeholder images:

```typescript
// Example: Using placeholder.com
const vehicleImage = `https://via.placeholder.com/1920x1080/000000/D4AF37?text=Mercedes+S-Class`;
```

### Option 2: Use Stock Photos (Recommended for Demo)

1. **Unsplash** (Free, high-quality)
   - Search for luxury car brands
   - Download high-resolution images
   - Rename according to naming convention

2. **Pexels** (Free, commercial use)
   - Similar to Unsplash
   - Good selection of luxury vehicles

3. **Pixabay** (Free)
   - Decent selection
   - May require more searching

### Option 3: AI-Generated Images (Modern Approach)

Use AI tools to generate luxury vehicle images:

```
Midjourney prompt example:
"Professional photography of a black Mercedes-Benz S-Class 2024,
luxury sedan, front 3/4 view, studio lighting, elegant background,
cinematic, high-end automotive photography, 8k --ar 16:9"
```

### Option 4: Official Sources (Production)

For production deployment:

1. Contact vehicle manufacturers for press kit images
2. Hire professional automotive photographer
3. License images from Getty Images or similar

## Image Optimization Workflow

### 1. Download/Create Images

Ensure images meet minimum specifications:

- Resolution: 1920x1080px minimum
- Format: JPG or WebP
- Quality: High (professional photography)

### 2. Optimize Images

Use one of these tools:

**Command Line (Sharp - Recommended)**

```bash
npm install -g sharp-cli
sharp -i input.jpg -o output.jpg --quality 85 --resize 1920,1080
```

**Online Tools**

- TinyPNG: https://tinypng.com/
- Squoosh: https://squoosh.app/

**Desktop Apps**

- ImageOptim (Mac)
- FileOptimizer (Windows)

### 3. Rename and Organize

Follow the naming convention from the seed script:

- `mercedes-s-class-1.jpg`
- `bmw-7-series-1.jpg`
- etc.

### 4. Add to Project

Place optimized images in the appropriate directory:

```bash
cp optimized-images/* public/images/vehicles/
```

## Vehicle Images Checklist

Use this checklist to track image completion:

### Mercedes-Benz S-Class S500

- [ ] mercedes-s-class-1.jpg (primary)
- [ ] mercedes-s-class-2.jpg
- [ ] mercedes-s-class-3.jpg
- [ ] mercedes-s-class-4.jpg

### BMW 7 Series 750i

- [ ] bmw-7-series-1.jpg (primary)
- [ ] bmw-7-series-2.jpg
- [ ] bmw-7-series-3.jpg

### Range Rover Autobiography

- [ ] range-rover-1.jpg (primary)
- [ ] range-rover-2.jpg
- [ ] range-rover-3.jpg
- [ ] range-rover-4.jpg

### Audi A8 L

- [ ] audi-a8-1.jpg (primary)
- [ ] audi-a8-2.jpg

### Lexus LS 500

- [ ] lexus-ls-1.jpg (primary)
- [ ] lexus-ls-2.jpg
- [ ] lexus-ls-3.jpg

### Cadillac Escalade ESV

- [ ] cadillac-escalade-1.jpg (primary)
- [ ] cadillac-escalade-2.jpg
- [ ] cadillac-escalade-3.jpg

### Mercedes-Maybach GLS 600

- [ ] maybach-gls-1.jpg (primary)
- [ ] maybach-gls-2.jpg
- [ ] maybach-gls-3.jpg
- [ ] maybach-gls-4.jpg

### Lincoln Continental Limousine

- [ ] lincoln-limo-1.jpg (primary)
- [ ] lincoln-limo-2.jpg

### Genesis G90

- [ ] genesis-g90-1.jpg (primary)
- [ ] genesis-g90-2.jpg

### Jaguar XJ Portfolio

- [ ] jaguar-xj-1.jpg (primary)
- [ ] jaguar-xj-2.jpg

### Porsche Panamera 4S

- [ ] porsche-panamera-1.jpg (primary)
- [ ] porsche-panamera-2.jpg
- [ ] porsche-panamera-3.jpg

### Bentley Flying Spur

- [ ] bentley-flying-spur-1.jpg (primary)
- [ ] bentley-flying-spur-2.jpg
- [ ] bentley-flying-spur-3.jpg
- [ ] bentley-flying-spur-4.jpg

## Hero Section Images

### Required

- [ ] hero-bg-1.jpg - Main hero background
- [ ] hero-bg-2.jpg - Alternative hero background
- [ ] hero-bg-3.jpg - Third option

### Optional

- [ ] hero-video.mp4 - Cinematic video (30-60 seconds)
- [ ] why-choose-us-bg.jpg
- [ ] how-it-works-bg.jpg
- [ ] testimonials-bg.jpg

## Brand Assets

### Essential

- [ ] hilton-rides-logo.svg - Main logo
- [ ] hilton-rides-logo-white.svg - White version
- [ ] hilton-rides-icon.svg - Icon only

### Payment Providers

- [ ] paystack-logo.svg
- [ ] flutterwave-logo.svg

## Next.js Image Optimization

The platform uses Next.js Image component which automatically:

- Optimizes images on-demand
- Serves WebP format when supported
- Implements lazy loading
- Provides responsive images

Example usage:

```tsx
import Image from "next/image";

<Image
  src="/images/vehicles/mercedes-s-class-1.jpg"
  alt="Mercedes-Benz S-Class"
  width={1920}
  height={1080}
  priority={false}
  className="object-cover"
/>;
```

## Fallback Strategy

If images are not available, the application should:

1. Display a placeholder with vehicle name
2. Use a generic luxury car silhouette
3. Show brand logo as fallback

Implement in components:

```tsx
<Image
  src={vehicleImage}
  alt={vehicleName}
  onError={(e) => {
    e.currentTarget.src = "/images/placeholder-vehicle.jpg";
  }}
/>
```

## Performance Tips

1. **Use appropriate formats**
   - JPG for photos
   - PNG for logos with transparency
   - SVG for icons and simple graphics
   - WebP for modern browsers (Next.js handles this)

2. **Optimize file sizes**
   - Target: Under 500KB per vehicle image
   - Target: Under 100KB per logo
   - Target: Under 10MB for hero video

3. **Implement lazy loading**
   - Next.js Image component handles this automatically
   - Only hero images should use `priority={true}`

4. **Use CDN**
   - Vercel automatically serves images via CDN
   - Consider Cloudinary for advanced transformations

## Legal Considerations

⚠️ **Important**: Ensure you have proper rights to use all images

- **Stock photos**: Check license (commercial use allowed?)
- **Manufacturer images**: Obtain permission or use press kit
- **AI-generated**: Verify ownership rights
- **Professional photos**: Ensure proper licensing agreement

## Testing

After adding images, test:

1. All vehicle detail pages load correctly
2. Image galleries work smoothly
3. Mobile responsive images display properly
4. Loading performance is acceptable
5. Fallbacks work when images are missing

## Maintenance

Regular tasks:

- Review and update vehicle images quarterly
- Replace outdated vehicle models
- Optimize new images before adding
- Remove unused images to save storage
- Update hero images seasonally

## Support

For questions or issues with image assets:

1. Check this guide first
2. Review Next.js Image documentation
3. Consult the development team
4. Check browser console for image loading errors

---

**Last Updated**: December 2024
**Version**: 1.0
