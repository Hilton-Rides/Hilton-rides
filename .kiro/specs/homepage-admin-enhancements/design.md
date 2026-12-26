# Design Document: Homepage and Admin Enhancements

## Overview

This design document specifies the technical implementation for comprehensive homepage and admin enhancements to the Hilton Rides luxury car rental webapp. The enhancements focus on improving visual design, user experience, responsiveness, and admin functionality across the application.

### Goals

- Implement dark mode as the default theme with luxury branding
- Enhance navigation with responsive hover-based dropdowns
- Create compact, functional UI components across the homepage
- Implement comprehensive admin vehicle media management
- Enhance vehicle details pages with rich media galleries
- Ensure WCAG AA accessibility compliance throughout
- Maintain responsive design across all device sizes

### Scope

This feature encompasses:

- Theme system configuration for dark mode default
- Navbar component enhancements with dropdown interactions
- Homepage component redesigns (hero carousel, quick booking, luxury components, CTA)
- Footer component mobile optimization
- Admin panel vehicle media upload and management
- Vehicle details page gallery and media display
- Typography and button effect enhancements
- Responsive design improvements

### Non-Goals

- Complete redesign of the booking wizard flow
- Changes to payment processing logic
- Modifications to the loyalty program system
- Backend API changes beyond vehicle media storage

## Architecture

### High-Level Architecture

The system follows a layered architecture:

```
┌─────────────────────────────────────────────────────────────┐
│                     Presentation Layer                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Homepage   │  │    Admin     │  │   Vehicle    │      │
│  │  Components  │  │    Panel     │  │   Details    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                      Component Layer                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │    Navbar    │  │    Footer    │  │    Theme     │      │
│  │   Dropdown   │  │   Compact    │  │   Provider   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                       Business Logic                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Vehicle    │  │    Media     │  │    Theme     │      │
│  │   Actions    │  │   Upload     │  │   Manager    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                        Data Layer                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Supabase   │  │   Storage    │  │  Local       │      │
│  │   Database   │  │    Bucket    │  │  Storage     │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### Technology Stack

- **Frontend Framework**: Next.js 14+ with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS with custom luxury theme
- **UI Components**: shadcn/ui with custom extensions
- **Animations**: Framer Motion
- **Carousels**: Swiper.js
- **Theme Management**: next-themes
- **Backend**: Supabase (PostgreSQL + Storage)
- **File Upload**: Supabase Storage with client-side optimization

### Component Hierarchy

```
app/
├── layout.tsx (ThemeProvider wrapper)
├── page.tsx (Homepage)
│   ├── HeroCarousel
│   ├── VehicleTypeCategoriesSection
│   ├── QuickBookingSection
│   ├── LuxuryComponentsSection
│   ├── TestimonialsSection
│   └── CTASection
├── (customer)/vehicles/[id]/
│   ├── page.tsx
│   └── vehicle-details-client.tsx
│       ├── ImageGallery (Swiper)
│       ├── VideoPlayer
│       ├── SpecificationsGrid
│       ├── AvailabilityCalendar
│       └── ReviewsSection
└── (admin)/admin/vehicles/
    └── page.tsx
        └── VehicleFormModal
            ├── BasicInfoFields
            ├── MediaUploadSection
            │   ├── ImageUploader
            │   ├── VideoUploader
            │   └── MediaPreviewGrid
            └── SpecificationsFields

components/
├── shared/
│   ├── navbar.tsx (Enhanced with dropdowns)
│   ├── footer.tsx (Compact mobile)
│   └── theme-toggle.tsx
└── admin/
    └── vehicle-form-modal.tsx (Enhanced with media)
```

## Components and Interfaces

### Theme System

#### ThemeProvider Configuration

```typescript
// app/layout.tsx
import { ThemeProvider } from 'next-themes'

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"  // Dark mode default
          enableSystem={false}  // Disable system preference
          storageKey="hilton-rides-theme"
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
```

#### Theme Colors

```typescript
// Tailwind config theme extension
const luxuryTheme = {
  colors: {
    "luxury-black": "#000000",
    "luxury-gold": "#d4af37",
    "luxury-cream": "#f5f0e1",
  },
};
```

### Enhanced Navbar Component

#### Interface

```typescript
interface NavLink {
  href: string;
  label: string;
  hasDropdown?: boolean;
  dropdownItems?: DropdownItem[];
}

interface DropdownItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

interface NavbarProps {
  // No props needed - uses pathname from usePathname()
}
```

#### Dropdown Behavior

- Desktop (≥1024px): Hover-triggered dropdowns with 200ms show delay, 300ms hide delay
- Mobile (<1024px): Click-triggered accordion-style dropdowns
- Keyboard navigation: Arrow keys for dropdown navigation, Escape to close
- Touch targets: Minimum 44x44px for all interactive elements

### Hero Carousel Component

#### Interface

```typescript
interface HeroCarouselProps {
  vehicles: Vehicle[];
  loading: boolean;
}

interface HeroSlide {
  vehicle: Vehicle;
  imageUrl: string;
  title: string;
  subtitle: string;
  features: string[];
  ctaLink: string;
}
```

#### Configuration

- Max height: 600px desktop, 400px mobile
- Auto-advance: 5 seconds
- Pause on hover: true
- Swipe gestures: enabled
- Navigation: Previous/Next buttons + pagination dots
- Image source: Admin-uploaded images with fallback to placeholder

### Quick Booking Section

#### Interface

```typescript
interface QuickBookingFormData {
  pickupDate: Date;
  returnDate: Date;
  vehicleType?: VehicleType;
}

interface QuickBookingSectionProps {
  onSearch: (data: QuickBookingFormData) => void;
}
```

#### Layout

- Desktop (≥768px): Single row with 3 fields + button
- Mobile (<768px): Stacked vertical layout
- Padding: 60px desktop, 40px mobile
- Card padding: 32px desktop, 24px mobile

### Luxury Components Section

#### Interface

```typescript
interface LuxuryComponent {
  icon: LucideIcon;
  title: string;
  description: string;
  features: string[];
}

interface LuxuryComponentsSectionProps {
  components: LuxuryComponent[];
}
```

#### Grid Layout

- Desktop: 3 columns
- Tablet: 2 columns
- Mobile: 1 column
- Card padding: 24px desktop, 20px mobile
- Gap: 16px between cards

### Vehicle Form Modal (Admin)

#### Interface

```typescript
interface VehicleFormData {
  brand: string;
  model: string;
  year: number;
  type: VehicleType;
  passengers: number;
  transmission: TransmissionType;
  price_per_day: number;
  description?: string;
  specifications?: Record<string, any>;
  is_featured: boolean;
  is_available: boolean;
  images: File[];
  videos: File[];
  primaryImageIndex: number;
}

interface VehicleFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle?: Vehicle | null;
  onSuccess: () => void;
}
```

### Vehicle Details Page

#### Interface

```typescript
interface VehicleDetailsClientProps {
  vehicleId: string;
}

interface VehicleGalleryProps {
  images: VehicleImage[];
  videos: VehicleVideo[];
  vehicleName: string;
}

interface VehicleVideo {
  id: string;
  vehicle_id: string;
  video_url: string;
  thumbnail_url?: string;
  display_order: number;
  created_at: string;
}
```

#### Gallery Features

- Main swiper with navigation and pagination
- Thumbnail swiper with 4 visible thumbnails
- Video player integration with play/pause controls
- Image zoom on hover (desktop only)
- Swipe gestures for mobile
- Fullscreen mode support

## Data Models

### Database Schema Changes

#### New Table: vehicle_videos

```sql
CREATE TABLE vehicle_videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_vehicle_videos_vehicle_id ON vehicle_videos(vehicle_id);
CREATE INDEX idx_vehicle_videos_display_order ON vehicle_videos(vehicle_id, display_order);
```

#### Updated Table: vehicle_images

The existing `vehicle_images` table already supports the required fields:

- `id`: UUID primary key
- `vehicle_id`: Foreign key to vehicles
- `image_url`: Storage URL
- `display_order`: Integer for ordering
- `is_primary`: Boolean flag for featured image
- `created_at`: Timestamp

### TypeScript Types

```typescript
// Extend database types
export interface VehicleVideo {
  id: string;
  vehicle_id: string;
  video_url: string;
  thumbnail_url: string | null;
  display_order: number;
  created_at: string;
}

export type VehicleVideoInsert = Omit<VehicleVideo, "id" | "created_at">;
export type VehicleVideoUpdate = Partial<VehicleVideoInsert>;

// Extended vehicle type with media
export interface VehicleWithMedia extends Vehicle {
  images: VehicleImage[];
  videos: VehicleVideo[];
  reviews?: Review[];
  averageRating?: number;
  reviewCount?: number;
}
```

### Storage Structure

#### Supabase Storage Buckets

**vehicle-images** (existing)

- Path pattern: `{vehicleId}/{timestamp}-{filename}.{ext}`
- Allowed types: JPEG, PNG, WebP
- Max size: 5MB per file
- Public access: true

**vehicle-videos** (new)

- Path pattern: `{vehicleId}/{timestamp}-{filename}.{ext}`
- Allowed types: MP4, WebM, MOV
- Max size: 50MB per file
- Public access: true

#### File Naming Convention

```
{vehicleId}/
  ├── 1234567890-front-view.jpg
  ├── 1234567891-interior.jpg
  ├── 1234567892-dashboard.jpg
  └── 1234567893-exterior-tour.mp4
```

## API Endpoints and Data Flow

### Server Actions

#### Vehicle Media Upload

```typescript
// lib/actions/vehicle-media.ts

export async function uploadVehicleMedia(
  vehicleId: string,
  images: File[],
  videos: File[],
): Promise<ActionResult<{ imageUrls: string[]; videoUrls: string[] }>>;
```

**Flow:**

1. Validate file types and sizes
2. Upload images to `vehicle-images` bucket
3. Upload videos to `vehicle-videos` bucket
4. Create database records in `vehicle_images` and `vehicle_videos` tables
5. Return public URLs

#### Update Vehicle Image Order

```typescript
export async function updateVehicleImageOrder(
  vehicleId: string,
  imageOrders: { id: string; display_order: number }[],
): Promise<ActionResult>;
```

**Flow:**

1. Validate admin permissions
2. Update `display_order` for each image
3. Revalidate vehicle pages

#### Set Primary Vehicle Image

```typescript
export async function setPrimaryVehicleImage(
  vehicleId: string,
  imageId: string,
): Promise<ActionResult>;
```

**Flow:**

1. Set all images for vehicle to `is_primary = false`
2. Set specified image to `is_primary = true`
3. Revalidate vehicle pages

#### Delete Vehicle Media

```typescript
export async function deleteVehicleMedia(
  vehicleId: string,
  imageIds: string[],
  videoIds: string[],
): Promise<ActionResult>;
```

**Flow:**

1. Fetch image/video URLs from database
2. Extract storage paths from URLs
3. Delete files from storage buckets
4. Delete database records
5. Revalidate vehicle pages

### Client-Side Data Flow

#### Admin Vehicle Form Submission

```mermaid
sequenceDiagram
    participant Admin
    participant Form
    participant Action
    participant Storage
    participant DB

    Admin->>Form: Submit vehicle data + files
    Form->>Form: Validate inputs
    Form->>Action: createVehicle(data)
    Action->>DB: Insert vehicle record
    DB-->>Action: Return vehicle ID
    Action->>Storage: Upload images
    Storage-->>Action: Return image URLs
    Action->>Storage: Upload videos
    Storage-->>Action: Return video URLs
    Action->>DB: Insert image records
    Action->>DB: Insert video records
    Action-->>Form: Success response
    Form-->>Admin: Show success message
```

#### Vehicle Details Page Load

```mermaid
sequenceDiagram
    participant User
    participant Page
    participant Action
    participant DB

    User->>Page: Navigate to /vehicles/[id]
    Page->>Action: getVehicleById(id)
    Action->>DB: Fetch vehicle
    Action->>DB: Fetch images
    Action->>DB: Fetch videos
    Action->>DB: Fetch reviews
    Action-->>Page: Return vehicle with media
    Page->>Page: Render gallery
    Page->>Page: Render specifications
    Page->>Page: Render reviews
    Page-->>User: Display vehicle details
```

## UI/UX Design Specifications

### Dark Mode Implementation

#### Color Palette

- **Primary Background**: `#000000` (luxury-black)
- **Primary Text**: `#f5f0e1` (luxury-cream)
- **Accent**: `#d4af37` (luxury-gold)
- **Secondary Background**: `rgba(0, 0, 0, 0.5)` (glass-dark)
- **Border**: `rgba(212, 175, 55, 0.2)` (luxury-gold with opacity)

#### Contrast Ratios (WCAG AA Compliance)

- luxury-cream on luxury-black: 19.37:1 (AAA)
- luxury-gold on luxury-black: 8.42:1 (AAA)
- luxury-black on luxury-cream: 19.37:1 (AAA)

### Typography System

#### Font Weights

- Headings (h1-h4): 700 (bold) or higher
- Body text: 400 (regular)
- Emphasis: 600 (semibold)
- Buttons: 600 (semibold)

#### Font Sizes

**Desktop:**

- h1: 48px (3rem)
- h2: 36px (2.25rem)
- h3: 24px (1.5rem)
- h4: 20px (1.25rem)
- Body: 16px (1rem)
- Small: 14px (0.875rem)

**Mobile:**

- h1: 32px (2rem)
- h2: 28px (1.75rem)
- h3: 20px (1.25rem)
- h4: 18px (1.125rem)
- Body: 14px (0.875rem)
- Small: 12px (0.75rem)

### Button Effects

#### Hover State

```css
.button:hover {
  transform: scale(1.02);
  box-shadow: 0 8px 24px rgba(212, 175, 55, 0.3);
  transition: all 200ms ease-out;
}
```

#### Active State

```css
.button:active {
  transform: scale(0.98);
  transition: all 100ms ease-in;
}
```

#### Focus State (Keyboard Navigation)

```css
.button:focus-visible {
  outline: 3px solid var(--luxury-gold);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgba(212, 175, 55, 0.2);
}
```

### Responsive Design Breakpoints

```typescript
const breakpoints = {
  mobile: '0px',      // 0-767px
  tablet: '768px',    // 768-1023px
  desktop: '1024px',  // 1024-1439px
  wide: '1440px'      // 1440px+
}
```

#### Component Adaptations

**Navbar:**
- Mobile: Hamburger menu, full-screen overlay
- Desktop: Horizontal menu with dropdowns

**Hero Carousel:**
- Mobile: 400px height, single column text
- Desktop: 600px height, overlay text on image

**Quick Booking:**
- Mobile: Stacked fields, full width
- Desktop: Inline fields, max 1200px width

**Luxury Components:**
- Mobile: 1 column
- Tablet: 2 columns
- Desktop: 3 columns

**Footer:**
- Mobile: 1 column, compact spacing
- Desktop: 4 columns, standard spacing

### Animation Specifications

#### Page Transitions

```typescript
const pageTransition = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3, ease: 'easeOut' }
}
```


#### Dropdown Animations

```typescript
const dropdownAnimation = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.2, ease: 'easeInOut' }
}
```

#### Button Hover

```typescript
const buttonHover = {
  scale: 1.02,
  boxShadow: '0 8px 24px rgba(212, 175, 55, 0.3)',
  transition: { duration: 0.2 }
}
```

### File Upload UI

#### Image Upload Component

```typescript
interface ImageUploadProps {
  vehicleId: string;
  existingImages: VehicleImage[];
  onUploadComplete: (images: VehicleImage[]) => void;
  maxFiles?: number;
}
```

**Features:**
- Drag-and-drop zone
- File browser button
- Preview thumbnails with delete button
- Drag-to-reorder functionality
- Primary image selection
- Upload progress indicators
- File size and type validation feedback

#### Video Upload Component

```typescript
interface VideoUploadProps {
  vehicleId: string;
  existingVideos: VehicleVideo[];
  onUploadComplete: (videos: VehicleVideo[]) => void;
  maxFiles?: number;
}
```

**Features:**
- Drag-and-drop zone
- File browser button
- Video thumbnails with play icon
- Upload progress with percentage
- File size and type validation feedback
- Delete functionality

### Media Gallery UI

#### Image Gallery

- Main image display with navigation arrows
- Thumbnail strip below (4 visible, scrollable)
- Click thumbnail to change main image
- Hover zoom on desktop (2x magnification)
- Swipe gestures on mobile
- Fullscreen mode button


#### Video Player

- Inline video player with controls
- Play/pause button
- Progress bar
- Volume control
- Fullscreen button
- Thumbnail preview before play
- Autoplay disabled by default

## State Management

### Theme State

Managed by `next-themes` library:

```typescript
// Provider configuration
<ThemeProvider
  attribute="class"
  defaultTheme="dark"
  enableSystem={false}
  storageKey="hilton-rides-theme"
>
```

**Storage:** localStorage key `hilton-rides-theme`
**Default:** `"dark"`
**Options:** `"light"` | `"dark"`

### Form State (Admin Vehicle Form)

Managed by React Hook Form:

```typescript
const form = useForm<VehicleFormData>({
  resolver: zodResolver(vehicleFormSchema),
  defaultValues: {
    brand: vehicle?.brand || '',
    model: vehicle?.model || '',
    year: vehicle?.year || new Date().getFullYear(),
    type: vehicle?.type || 'sedan',
    passengers: vehicle?.passengers || 4,
    transmission: vehicle?.transmission || 'automatic',
    price_per_day: vehicle?.price_per_day || 0,
    description: vehicle?.description || '',
    is_featured: vehicle?.is_featured || false,
    is_available: vehicle?.is_available ?? true,
    images: [],
    videos: [],
    primaryImageIndex: 0
  }
})
```

### Media Upload State

```typescript
interface MediaUploadState {
  images: {
    file: File;
    preview: string;
    uploading: boolean;
    progress: number;
    uploaded: boolean;
    url?: string;
    error?: string;
  }[];
  videos: {
    file: File;
    preview: string;
    uploading: boolean;
    progress: number;
    uploaded: boolean;
    url?: string;
    error?: string;
  }[];
}
```


### Gallery State (Vehicle Details)

```typescript
interface GalleryState {
  activeIndex: number;
  mediaItems: (VehicleImage | VehicleVideo)[];
  isFullscreen: boolean;
  isZoomed: boolean;
  thumbsSwiper: SwiperType | null;
}
```

## Performance Optimization

### Image Optimization

#### Next.js Image Component

```typescript
<Image
  src={imageUrl}
  alt={altText}
  fill
  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
  priority={isPriority}
  quality={85}
  className="object-cover"
/>
```

#### Lazy Loading

- Images below the fold: lazy loaded
- Hero carousel images: priority loaded
- Thumbnail images: lazy loaded with blur placeholder

### Code Splitting

```typescript
// Lazy load heavy components
const VideoPlayer = dynamic(() => import('./video-player'), {
  loading: () => <VideoPlayerSkeleton />,
  ssr: false
})

const ImageGallery = dynamic(() => import('./image-gallery'), {
  loading: () => <GallerySkeleton />
})
```

### Bundle Optimization

- Swiper modules: Import only required modules
- Framer Motion: Use `LazyMotion` for reduced bundle size
- Icons: Import individual icons, not entire library

### Caching Strategy

#### Static Assets

- Images: Cache-Control: public, max-age=31536000, immutable
- Videos: Cache-Control: public, max-age=31536000, immutable

#### API Responses

- Vehicle list: Revalidate on demand
- Vehicle details: Revalidate on demand
- Vehicle images: Revalidate on demand


## Accessibility Considerations

### WCAG AA Compliance

#### Color Contrast

All text meets WCAG AA minimum contrast ratios:
- Normal text: 4.5:1 minimum
- Large text (18pt+): 3:1 minimum
- UI components: 3:1 minimum

#### Keyboard Navigation

- All interactive elements accessible via Tab key
- Dropdown menus navigable with Arrow keys
- Escape key closes modals and dropdowns
- Enter/Space activates buttons and links
- Focus indicators visible on all interactive elements

#### Screen Reader Support

```typescript
// Semantic HTML
<nav aria-label="Main navigation">
  <button aria-expanded={isOpen} aria-controls="mobile-menu">
    Menu
  </button>
</nav>

// ARIA labels
<button aria-label="Close modal">
  <X aria-hidden="true" />
</button>

// Live regions for dynamic content
<div aria-live="polite" aria-atomic="true">
  {uploadStatus}
</div>
```

#### Focus Management

```typescript
// Trap focus in modal
useEffect(() => {
  if (isOpen) {
    const focusableElements = modalRef.current?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    const firstElement = focusableElements?.[0] as HTMLElement
    firstElement?.focus()
  }
}, [isOpen])
```

### Touch Target Sizes

All interactive elements meet minimum touch target size:
- Minimum: 44x44 pixels
- Recommended: 48x48 pixels
- Spacing: 8px minimum between targets

### Reduced Motion Support

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

