# Design Document: Homepage Luxury Enhancements

## Overview

This design document outlines the technical approach for enhancing the Hilton Rides luxury car rental homepage. The enhancements focus on seven key areas: redesigning vehicle type categories, enhancing the CTA section with interactive elements, improving the navbar with scroll effects, making the quick booking section fully functional, adding a new luxury components section, enhancing the hero slider carousel, and removing underperforming sections.

The design leverages the existing tech stack (Next.js 15, TypeScript, Tailwind CSS v4, Framer Motion, Swiper, shadcn/ui) and maintains the luxury theme with gold (#D4AF37), black (#000000), and cream (#F5F0E1) colors. All enhancements will support both light and dark modes.

### Design Goals

1. Create a more streamlined and functional homepage experience
2. Enhance visual appeal through improved animations and interactive elements
3. Improve user engagement with functional booking flows
4. Maintain accessibility standards (WCAG 2.1 AA)
5. Ensure responsive design across all device sizes
6. Optimize performance with smooth 60fps animations

### Key Design Decisions

- Use Framer Motion for all animations to maintain consistency
- Implement form validation using React Hook Form with Zod schemas
- Leverage existing shadcn/ui components for consistency
- Use CSS custom properties for theme values to support dark mode
- Implement progressive enhancement for animations (reduce motion support)
- Use semantic HTML and ARIA attributes for accessibility

## Architecture

### Component Structure

The homepage will be refactored into modular, reusable components following the existing pattern in app/page.tsx. The main page component will orchestrate the following sections:

```
HomePage (app/page.tsx)
├── Navbar (existing, enhanced)
├── HeroCarousel (existing, enhanced)
├── VehicleTypeCategoriesSection (new)
├── QuickBookingSection (existing, enhanced)
├── LuxuryComponentsSection (new)
├── TestimonialsSection (existing, kept)
├── CTASection (existing, enhanced)
└── WhatsAppButton (existing, kept)

Removed Sections:
- StatsSection
- FeaturedCarsSection
- BrandsSection
- NewsletterSection
```

### State Management

The homepage uses React hooks for local state management:

- `useState` for form inputs, UI state, and carousel control
- `useEffect` for data fetching and scroll event listeners
- `useRef` for Swiper instance references and scroll position tracking
- `useInView` from Framer Motion for viewport-based animations

No global state management is needed for these enhancements as all state is component-local.

### Animation Strategy

All animations will use Framer Motion with the following principles:

- Respect `prefers-reduced-motion` media query
- Use GPU-accelerated properties (transform, opacity)
- Implement staggered animations for list items
- Use `useInView` for scroll-triggered animations
- Maintain 60fps performance target

### Responsive Design Strategy

The design follows a mobile-first approach with breakpoints:

- Mobile: < 640px (sm)
- Tablet: 640px - 1024px (md/lg)
- Desktop: > 1024px (xl)

Touch targets will be minimum 44x44px on mobile devices.

## Components and Interfaces

### 1. Vehicle Type Categories Section

**Component Name:** `VehicleTypeCategoriesSection`

**Purpose:** Display four vehicle categories with descriptive text and visual appeal

**Props Interface:**

```typescript
interface VehicleTypeCategoriesSectionProps {
  // No props needed - static content
}

interface VehicleCategory {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
}
```

**Implementation Details:**

- Grid layout: 1 column (mobile), 2 columns (tablet), 4 columns (desktop)
- Each category card includes:
  - Icon (Car, Zap, Truck, Crown for City/Electric/Vans/Premium)
  - Bold, highly visible title
  - Descriptive text from requirements
  - Hover animation with scale and glow effect
  - Link to filtered vehicles page
- Framer Motion animations:
  - Fade in on scroll with stagger effect
  - Hover scale (1.05) and shadow enhancement
  - Icon rotation on hover
- Theme support: High contrast text in both light and dark modes

**Accessibility:**

- Semantic HTML with `<section>` and `<article>` tags
- ARIA labels for category links
- Keyboard navigation support
- Focus indicators with luxury-gold outline

### 2. Enhanced CTA Section

**Component Name:** `CTASection` (enhanced existing)

**Purpose:** Motivate users to book with interactive elements and visual effects

**Props Interface:**

```typescript
interface CTASectionProps {
  // No props needed - static content
}
```

**Implementation Details:**

- Center-aligned card with glassmorphism effect
- Interactive elements:
  - Animated sparkle icon with pulse effect
  - Two CTA buttons with hover animations
  - Floating background particles
- Framer Motion animations:
  - Fade in and scale on scroll
  - Button hover effects (scale, shadow)
  - Continuous floating animation for decorative elements
  - Staggered text reveal
- Enhanced visual effects:
  - Gradient background overlay
  - Animated border glow on hover
  - Particle effects using CSS animations
- Theme support: Adapts colors for light/dark mode

**Accessibility:**

- Clear button labels
- Sufficient color contrast (4.5:1 minimum)
- Focus indicators
- Reduced motion support

### 3. Enhanced Navbar

**Component Name:** `Navbar` (enhanced existing in components/shared/navbar.tsx)

**Purpose:** Provide navigation with scroll effects and enhanced interactivity

**Props Interface:**

```typescript
interface NavbarProps {
  // No props needed
}
```

**Implementation Details:**

- Scroll-based behavior:
  - Transparent background when at top
  - Glassmorphism background when scrolled (backdrop-blur-xl)
  - Smooth transition between states
  - Shadow and border appear on scroll
- Enhanced animations:
  - Logo rotation on hover (360deg)
  - Navigation link underline slide effect
  - Dropdown menu fade and slide
  - Mobile menu slide from top
- Interactive elements:
  - Dropdown menus with hover delay
  - Mobile hamburger menu with icon transition
  - Theme toggle with smooth transition
  - User account dropdown
- State management:
  - `isScrolled` state updated via scroll event listener
  - `isOpen` state for mobile menu
  - `activeDropdown` state for desktop dropdowns

**Accessibility:**

- ARIA labels for all interactive elements
- Keyboard navigation support
- Focus trap in mobile menu
- Skip to main content link

### 4. Quick Booking Section Enhancement

**Component Name:** `QuickBookingSection` (enhanced existing)

**Purpose:** Provide fully functional booking form with validation and animations

**Props Interface:**

```typescript
interface QuickBookingSectionProps {
  // No props needed
}

interface BookingFormData {
  pickupDate: string;
  returnDate: string;
  vehicleType: string;
}

interface BookingFormErrors {
  pickupDate?: string;
  returnDate?: string;
  vehicleType?: string;
}
```

**Implementation Details:**

- Form validation:
  - Pickup date must be today or future
  - Return date must be after pickup date
  - Vehicle type is optional but enhances search
  - Real-time validation with error messages
- Form state management:
  - React Hook Form for form handling
  - Zod schema for validation rules
  - Error state display with animations
- Navigation:
  - On submit, navigate to `/vehicles` with query parameters
  - Format: `/vehicles?pickup=YYYY-MM-DD&return=YYYY-MM-DD&type=sedan`
- Framer Motion animations:
  - Form field focus animations
  - Error message slide in
  - Button hover and press effects
  - Vehicle type card selection animation
- Visual feedback:
  - Selected vehicle type highlighted with gold border
  - Input fields glow on focus
  - Submit button disabled state when invalid

**Validation Schema:**

```typescript
const bookingSchema = z
  .object({
    pickupDate: z
      .string()
      .refine(
        (date) => new Date(date) >= new Date(),
        "Pickup date must be today or later",
      ),
    returnDate: z.string(),
    vehicleType: z.string().optional(),
  })
  .refine((data) => new Date(data.returnDate) > new Date(data.pickupDate), {
    message: "Return date must be after pickup date",
    path: ["returnDate"],
  });
```

**Accessibility:**

- Form labels associated with inputs
- Error messages announced to screen readers
- Keyboard navigation between fields
- Clear focus indicators

### 5. Luxury Components Section

**Component Name:** `LuxuryComponentsSection` (new)

**Purpose:** Showcase key components of the luxury car rental experience

**Props Interface:**

```typescript
interface LuxuryComponentsSectionProps {
  // No props needed - static content
}

interface LuxuryComponent {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  features: string[];
}
```

**Implementation Details:**

- Content structure:
  - 4-6 luxury components displayed in grid
  - Each component includes:
    - Icon (Shield, Clock, Award, Car, Star, Users)
    - Title (e.g., "Premium Insurance", "24/7 Concierge")
    - Description paragraph
    - Feature list with checkmarks
- Layout:
  - Grid: 1 column (mobile), 2 columns (tablet), 3 columns (desktop)
  - Card-based design with glassmorphism
  - Consistent spacing and alignment
- Framer Motion animations:
  - Fade in and slide up on scroll
  - Staggered animation for each card (0.1s delay)
  - Hover effect: lift and glow
  - Icon pulse animation on hover
- Visual design:
  - Gradient background with luxury-gold accents
  - Glass cards with gold borders
  - Icons in luxury-gold color
  - Feature list with animated checkmarks

**Component Data:**

```typescript
const luxuryComponents = [
  {
    id: "insurance",
    title: "Premium Insurance",
    description: "Comprehensive coverage for peace of mind",
    icon: Shield,
    features: ["Full coverage", "Zero deductible", "24/7 claims support"],
  },
  {
    id: "concierge",
    title: "24/7 Concierge",
    description: "Personal assistance whenever you need it",
    icon: Clock,
    features: ["Instant support", "Multilingual staff", "Special requests"],
  },
  {
    id: "chauffeur",
    title: "Professional Chauffeurs",
    description: "Experienced drivers for your comfort",
    icon: Award,
    features: ["Licensed drivers", "Local expertise", "Discretion guaranteed"],
  },
  {
    id: "fleet",
    title: "Luxury Fleet",
    description: "Premium vehicles from top manufacturers",
    icon: Car,
    features: ["Latest models", "Immaculate condition", "Regular maintenance"],
  },
  {
    id: "experience",
    title: "VIP Experience",
    description: "Exclusive benefits for our guests",
    icon: Star,
    features: ["Priority booking", "Loyalty rewards", "Special amenities"],
  },
  {
    id: "flexibility",
    title: "Flexible Booking",
    description: "Book on your terms",
    icon: Users,
    features: [
      "Easy modifications",
      "Fair cancellation",
      "Instant confirmation",
    ],
  },
];
```

**Accessibility:**

- Semantic HTML structure
- ARIA labels for interactive elements
- Keyboard navigation
- High contrast text

### 6. Enhanced Hero Slider Carousel

**Component Name:** `HeroCarousel` (enhanced existing)

**Purpose:** Showcase featured vehicles with stunning effects and full interactivity

**Props Interface:**

```typescript
interface HeroCarouselProps {
  vehicles: Vehicle[];
  loading: boolean;
}
```

**Implementation Details:**

- Swiper configuration:
  - Effect: coverflow for 3D depth
  - Autoplay: 4000ms delay, continues after interaction
  - Loop: enabled for continuous scrolling
  - Pagination: clickable bullets with custom styling
  - Navigation: custom prev/next buttons
  - Touch gestures: enabled for mobile
- Autoplay behavior:
  - Automatically advances every 4 seconds
  - Pauses on hover (desktop)
  - Pauses on touch interaction (mobile)
  - Resumes after interaction ends
- Custom navigation:
  - Prev/next buttons with ChevronLeft/ChevronRight icons
  - Positioned below carousel
  - Hover effects: scale and glow
  - Slide counter display (e.g., "1 / 3")
- Framer Motion enhancements:
  - Slide content fade in
  - Vehicle card hover effects (lift and rotate)
  - Button animations
  - Floating decorative elements
- Performance optimization:
  - Lazy load images for non-active slides
  - Priority load for first slide
  - GPU-accelerated transforms
  - Debounced resize handlers

**Swiper Configuration:**

```typescript
const swiperConfig = {
  modules: [Navigation, Pagination, Autoplay, EffectCoverflow],
  effect: "coverflow",
  grabCursor: true,
  centeredSlides: true,
  slidesPerView: 1,
  loop: true,
  coverflowEffect: {
    rotate: 0,
    stretch: 0,
    depth: 100,
    modifier: 2,
    slideShadows: false,
  },
  autoplay: {
    delay: 4000,
    disableOnInteraction: false,
    pauseOnMouseEnter: true,
  },
  pagination: {
    clickable: true,
    bulletClass: "swiper-pagination-bullet !bg-luxury-cream/30",
    bulletActiveClass: "swiper-pagination-bullet-active !bg-luxury-gold !w-8",
  },
  on: {
    slideChange: (swiper) => setActiveIndex(swiper.activeIndex),
  },
};
```

**Accessibility:**

- ARIA labels for navigation buttons
- Keyboard navigation support (arrow keys)
- Focus management for interactive elements
- Alt text for vehicle images
- Pause autoplay on focus

### 7. Section Removal Strategy

**Sections to Remove:**

1. `StatsSection` - Animated counter section
2. `FeaturedCarsSection` - 3D coverflow vehicle showcase
3. `BrandsSection` - Premium brands grid
4. `NewsletterSection` - Email subscription form

**Removal Approach:**

- Remove component function definitions from app/page.tsx
- Remove component calls from HomePage main component
- Verify no orphaned imports
- Test layout flow after removal
- Ensure proper spacing between remaining sections

**Layout Preservation:**

- Maintain consistent section spacing (py-16 to py-20)
- Preserve background color alternation pattern
- Keep responsive padding (px-4 sm:px-6 lg:px-8)
- Ensure smooth visual flow between sections

## Data Models

### Vehicle Type Category Model

```typescript
interface VehicleCategory {
  id: string;
  title: "City Car" | "Premium" | "Electric" | "Vans and SUVs";
  description: string;
  icon: LucideIcon;
  href: string;
}
```

**Category Data:**

```typescript
const vehicleCategories: VehicleCategory[] = [
  {
    id: "city-car",
    title: "City Car",
    description:
      "These range from compact and fuel-efficient city to eco-friendly model",
    icon: Car,
    href: "/vehicles?type=city-car",
  },
  {
    id: "premium",
    title: "Premium",
    description:
      "You can choose from a wide range of premium vehicles made by legendary manufacturers Toyota, Honda, Hyundai, Kia, Peugeot, BMW, Benz etc",
    icon: Crown,
    href: "/vehicles?type=premium",
  },
  {
    id: "electric",
    title: "Electric",
    description: "Discover our models of electric, hybrid or plug-in vehicles",
    icon: Zap,
    href: "/vehicles?type=electric",
  },
  {
    id: "vans-suvs",
    title: "Vans and SUVs",
    description:
      "You can select variant luxury SUV or Van for your business or leisure trip",
    icon: Truck,
    href: "/vehicles?type=suv",
  },
];
```

### Booking Form Model

```typescript
interface BookingFormData {
  pickupDate: string; // ISO date string (YYYY-MM-DD)
  returnDate: string; // ISO date string (YYYY-MM-DD)
  vehicleType?: string; // Optional: "sedan" | "suv" | "limousine" | "luxury"
}

interface BookingFormErrors {
  pickupDate?: string;
  returnDate?: string;
  vehicleType?: string;
}

interface BookingFormState {
  data: BookingFormData;
  errors: BookingFormErrors;
  isValid: boolean;
  isSubmitting: boolean;
}
```

### Luxury Component Model

```typescript
interface LuxuryComponent {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  features: string[];
}
```

### Hero Carousel State Model

```typescript
interface HeroCarouselState {
  activeIndex: number;
  isAutoplayPaused: boolean;
  swiperInstance: SwiperType | null;
}

interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  price: number;
  image: string;
  features: string[];
}
```

## Correctness Properties

_A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees._

### Property Reflection

After analyzing all acceptance criteria, I've identified the following testable properties and examples. Several criteria were consolidated to avoid redundancy:

**Consolidations Made:**

- Requirements 1.2-1.5 (category descriptions) are all testing the same pattern - that specific categories display specific text. These are combined into a single example test.
- Requirements 2.4, 3.4, and 6.7 all test theme mode compatibility. These are consolidated into one property about theme mode support.
- Requirements 2.2, 3.1, 5.5, 6.3, and 7.7 all test that Framer Motion is used. These are consolidated into one example test.
- Requirements 7.2 and 7.3 (next/previous navigation) test the same carousel navigation pattern and can be combined.

**Properties to Implement:**

From Requirement 1 (Vehicle Categories):

- Example: Four categories with correct titles and descriptions

From Requirement 2 (CTA Enhancement):

- Property: Hover interactions trigger animations
- Example: CTA buttons link to booking flow

From Requirement 3 (Navbar Enhancement):

- Property: Scroll triggers navbar state changes
- Property: Hover triggers navigation item effects

From Requirement 4 (Section Removal):

- Example: Removed sections are not rendered

From Requirement 5 (Quick Booking):

- Property: Date validation works for all date inputs
- Property: Return date validation enforces after-pickup constraint
- Property: Form submission navigates with correct parameters
- Property: Invalid data displays validation errors

From Requirement 6 (Luxury Components):

- Property: Viewport intersection triggers animations
- Property: Responsive rendering across viewport sizes

From Requirement 7 (Hero Carousel):

- Property: Navigation buttons change slide index
- Property: Touch gestures trigger slide changes
- Property: Autoplay advances slides automatically
- Property: Interaction pauses autoplay
- Property: Pagination reflects current slide position
- Property: Hover triggers card effects

Consolidated Properties:

- Property: All enhanced sections work in both theme modes
- Example: Framer Motion is used in all enhanced sections

### Property 1: Vehicle Categories Display Correct Content

_For the_ Vehicle Type Categories section, it should display exactly four categories with titles "City Car", "Premium", "Electric", and "Vans and SUVs", and each category should display its corresponding description as specified in the requirements.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5**

### Property 2: Hover Interactions Trigger Animations

_For any_ interactive element in the CTA section, when a hover event is triggered, the element should display visual feedback through animation state changes.

**Validates: Requirements 2.3**

### Property 3: CTA Buttons Link to Booking Flow

_For the_ CTA section, it should include call-to-action buttons that link to the vehicles page or registration page.

**Validates: Requirements 2.5**

### Property 4: Scroll Triggers Navbar State Changes

_For any_ scroll position greater than 20 pixels, the navbar should transition to a scrolled state with glassmorphism background and shadow effects.

**Validates: Requirements 3.2**

### Property 5: Navigation Item Hover Effects

_For any_ navigation item in the navbar, when a hover event is triggered, the item should display interactive visual effects.

**Validates: Requirements 3.3**

### Property 6: Removed Sections Are Not Rendered

_For the_ homepage, it should not render the Premium Brands Section, Newsletter Section, Stats Section, or Featured Fleet Section.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Property 7: Pickup Date Validation

_For any_ date input in the quick booking form, if the date is in the past, the form should reject it and display a validation error.

**Validates: Requirements 5.1**

### Property 8: Return Date After Pickup Validation

_For any_ pair of pickup and return dates, if the return date is not after the pickup date, the form should reject it and display a validation error.

**Validates: Requirements 5.2**

### Property 9: Vehicle Type Selection Updates State

_For any_ vehicle type option, when selected, the form state should update to reflect the selected type.

**Validates: Requirements 5.3**

### Property 10: Form Submission Navigation

_For any_ valid booking form data, when submitted, the application should navigate to the vehicles page with query parameters matching the form data.

**Validates: Requirements 5.4**

### Property 11: Form Field Interaction Feedback

_For any_ form field in the quick booking section, when a user interacts with it (focus, blur, input), the field should display visual feedback animations.

**Validates: Requirements 5.6**

### Property 12: Invalid Data Displays Errors

_For any_ invalid booking form data, when validation is triggered, the form should display appropriate error messages for each invalid field.

**Validates: Requirements 5.7**

### Property 13: Viewport Intersection Triggers Animations

_For the_ Luxury Components section, when it enters the viewport, it should trigger entrance animations for its elements.

**Validates: Requirements 6.4**

### Property 14: Responsive Rendering Across Viewports

_For any_ viewport width (mobile, tablet, desktop), the Luxury Components section should render without layout errors and maintain proper grid structure.

**Validates: Requirements 6.6**

### Property 15: Carousel Navigation Changes Slides

_For any_ slide index in the hero carousel, when the next or previous button is clicked, the active slide index should change accordingly (next: +1, previous: -1, with wrapping).

**Validates: Requirements 7.2, 7.3**

### Property 16: Touch Gestures Navigate Carousel

_For any_ touch swipe gesture (left or right) on the hero carousel, the carousel should navigate to the adjacent slide in the swipe direction.

**Validates: Requirements 7.4**

### Property 17: Autoplay Advances Slides

_For the_ hero carousel with autoplay enabled, after the autoplay delay period, the carousel should automatically advance to the next slide.

**Validates: Requirements 7.5**

### Property 18: Interaction Pauses Autoplay

_For any_ user interaction with the hero carousel (click, touch, hover), the autoplay functionality should pause.

**Validates: Requirements 7.6**

### Property 19: Pagination Reflects Current Slide

_For any_ slide index in the hero carousel, the pagination indicators should highlight the indicator corresponding to the current slide index.

**Validates: Requirements 7.8**

### Property 20: Carousel Card Hover Effects

_For any_ vehicle card in the hero carousel, when a hover event is triggered, the card should display hover effects (scale, rotation, or shadow changes).

**Validates: Requirements 7.9**

### Property 21: Theme Mode Compatibility

_For any_ enhanced section (CTA, Navbar, Quick Booking, Luxury Components), the section should render without errors and maintain functionality in both light and dark theme modes.

**Validates: Requirements 2.4, 3.4, 6.7**

### Property 22: Framer Motion Integration

_For the_ enhanced sections (CTA, Navbar, Quick Booking, Luxury Components, Hero Carousel), they should include Framer Motion components for animations.

**Validates: Requirements 2.2, 3.1, 5.5, 6.3, 7.1, 7.7**

## Error Handling

### Form Validation Errors

**Pickup Date Errors:**

- Empty date: "Please select a pickup date"
- Past date: "Pickup date must be today or later"
- Invalid format: "Please enter a valid date"

**Return Date Errors:**

- Empty date: "Please select a return date"
- Before pickup: "Return date must be after pickup date"
- Same as pickup: "Return date must be at least one day after pickup"
- Invalid format: "Please enter a valid date"

**Error Display Strategy:**

- Inline error messages below each field
- Red text color with error icon
- Fade in animation for error appearance
- Clear errors on field correction
- Prevent form submission when errors exist

### Component Error Boundaries

All new and enhanced components should be wrapped in error boundaries to prevent full page crashes:

```typescript
<ErrorBoundary fallback={<ErrorFallback />}>
  <VehicleTypeCategoriesSection />
</ErrorBoundary>
```

### Data Loading Errors

**Vehicle Data Loading:**

- Show loading skeleton while fetching
- Display error message if fetch fails
- Provide retry button
- Fall back to placeholder data for hero carousel

**Error States:**

```typescript
interface ErrorState {
  hasError: boolean;
  errorMessage: string;
  errorCode?: string;
}
```

### Animation Errors

**Framer Motion Error Handling:**

- Wrap animated components in try-catch
- Fall back to non-animated version on error
- Log animation errors to console
- Ensure functionality works without animations

### Navigation Errors

**Form Submission Navigation:**

- Validate data before navigation
- Handle navigation failures gracefully
- Show error toast if navigation fails
- Maintain form state on error

## Testing Strategy

### Dual Testing Approach

This feature will use both unit testing and property-based testing to ensure comprehensive coverage:

**Unit Tests:**

- Specific examples of correct behavior
- Edge cases (empty inputs, boundary dates)
- Error conditions (invalid dates, missing data)
- Integration points (navigation, theme switching)
- Component rendering in different states

**Property-Based Tests:**

- Universal properties across all inputs
- Validation logic with random date combinations
- Form state updates with random inputs
- Navigation with random valid form data
- Theme compatibility with random theme switches
- Carousel navigation with random slide indices

### Property-Based Testing Configuration

**Library:** fast-check (for TypeScript/JavaScript)

**Configuration:**

- Minimum 100 iterations per property test
- Each test must reference its design document property
- Tag format: `Feature: homepage-luxury-enhancements, Property {number}: {property_text}`

**Example Property Test Structure:**

```typescript
import fc from "fast-check";

describe("Feature: homepage-luxury-enhancements", () => {
  it("Property 8: Return Date After Pickup Validation", () => {
    // Feature: homepage-luxury-enhancements, Property 8: Return date after pickup validation
    fc.assert(
      fc.property(
        fc.date(), // pickup date
        fc.date(), // return date
        (pickupDate, returnDate) => {
          const isValid = returnDate > pickupDate;
          const validationResult = validateDates(pickupDate, returnDate);

          if (isValid) {
            expect(validationResult.errors.returnDate).toBeUndefined();
          } else {
            expect(validationResult.errors.returnDate).toBeDefined();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
```

### Unit Testing Strategy

**Test Framework:** Jest with React Testing Library

**Coverage Areas:**

1. **Vehicle Type Categories:**
   - Renders four categories
   - Displays correct titles and descriptions
   - Links navigate to correct URLs
   - Hover effects apply correct classes

2. **CTA Section:**
   - Renders all interactive elements
   - Buttons link to correct pages
   - Framer Motion components present
   - Theme switching works

3. **Navbar:**
   - Scroll event updates state
   - Mobile menu opens/closes
   - Dropdowns work correctly
   - Theme toggle functions

4. **Quick Booking Form:**
   - Date inputs update state
   - Validation errors display
   - Form submission navigates
   - Vehicle type selection works

5. **Luxury Components Section:**
   - Renders all components
   - Viewport intersection triggers animations
   - Responsive layout works
   - Theme compatibility

6. **Hero Carousel:**
   - Swiper initializes correctly
   - Navigation buttons work
   - Autoplay starts and pauses
   - Pagination updates

7. **Section Removal:**
   - Removed sections not in DOM
   - Layout remains intact
   - No console errors

### Integration Testing

**User Flows to Test:**

1. Homepage load → View categories → Click category → Navigate to vehicles
2. Homepage load → Fill booking form → Submit → Navigate with params
3. Homepage load → Interact with carousel → Navigate to vehicle details
4. Homepage load → Click CTA button → Navigate to booking
5. Homepage load → Toggle theme → Verify all sections adapt

### Accessibility Testing

**Manual Testing Required:**

- Screen reader navigation
- Keyboard-only navigation
- Focus management
- Color contrast verification
- Touch target sizes on mobile

**Automated Accessibility Tests:**

- Use jest-axe for automated accessibility checks
- Test each component for ARIA violations
- Verify semantic HTML structure
- Check focus indicators

### Performance Testing

**Metrics to Monitor:**

- First Contentful Paint (FCP) < 1.5s
- Largest Contentful Paint (LCP) < 2.5s
- Time to Interactive (TTI) < 3.5s
- Animation frame rate: 60fps
- Bundle size impact: < 50KB increase

**Testing Tools:**

- Lighthouse for performance audits
- Chrome DevTools Performance panel
- React DevTools Profiler
- Bundle analyzer for size tracking

### Visual Regression Testing

**Approach:**

- Capture screenshots of each section
- Compare against baseline images
- Test in both light and dark modes
- Test at multiple viewport sizes
- Use Percy or Chromatic for visual diffs

### Test Organization

```
__tests__/
├── homepage/
│   ├── vehicle-categories.test.tsx
│   ├── cta-section.test.tsx
│   ├── quick-booking.test.tsx
│   ├── luxury-components.test.tsx
│   ├── hero-carousel.test.tsx
│   └── section-removal.test.tsx
├── navbar/
│   └── navbar-enhancements.test.tsx
└── properties/
    ├── booking-validation.property.test.ts
    ├── carousel-navigation.property.test.ts
    ├── theme-compatibility.property.test.ts
    └── form-state.property.test.ts
```

### Test Execution Strategy

**Development:**

- Run unit tests on file save
- Run property tests before commit
- Use watch mode for rapid feedback

**CI/CD:**

- Run all tests on pull request
- Run visual regression tests on staging
- Run performance tests on production build
- Block merge if tests fail

**Property Test Execution:**

- Each property test runs 100 iterations minimum
- Use seed for reproducible failures
- Log failing examples for debugging
- Shrink failing inputs to minimal case

---

## Implementation Notes

### Phase 1: Section Removal

1. Remove component functions from app/page.tsx
2. Remove component calls from HomePage
3. Test layout and spacing
4. Verify no console errors

### Phase 2: Vehicle Categories

1. Create VehicleTypeCategoriesSection component
2. Implement category data and layout
3. Add Framer Motion animations
4. Test responsiveness and theme support

### Phase 3: Quick Booking Enhancement

1. Add React Hook Form and Zod
2. Implement validation schema
3. Add form state management
4. Implement navigation logic
5. Add Framer Motion animations
6. Test validation and navigation

### Phase 4: Luxury Components Section

1. Create LuxuryComponentsSection component
2. Define component data
3. Implement grid layout
4. Add viewport intersection animations
5. Test responsiveness

### Phase 5: CTA Enhancement

1. Enhance existing CTASection
2. Add interactive elements
3. Implement hover animations
4. Add floating particles
5. Test theme compatibility

### Phase 6: Navbar Enhancement

1. Enhance existing Navbar component
2. Add scroll event listener
3. Implement scroll-based styling
4. Enhance hover effects
5. Test performance

### Phase 7: Hero Carousel Enhancement

1. Enhance existing HeroCarousel
2. Configure Swiper with autoplay
3. Implement custom navigation
4. Add interaction handlers
5. Test autoplay pause/resume
6. Optimize performance

### Dependencies

**New Dependencies:**

- react-hook-form: ^7.49.0
- @hookform/resolvers: ^3.3.0
- zod: ^3.22.0
- fast-check: ^3.15.0 (dev dependency)

**Existing Dependencies:**

- framer-motion: Already installed
- swiper: Already installed
- lucide-react: Already installed
- next: 15.x
- react: 18.x

### Performance Considerations

**Animation Performance:**

- Use `transform` and `opacity` for GPU acceleration
- Avoid animating `width`, `height`, or `top/left`
- Use `will-change` sparingly
- Implement `useReducedMotion` hook for accessibility

**Bundle Size:**

- Tree-shake unused Framer Motion features
- Lazy load Swiper modules
- Optimize images with Next.js Image component
- Code split large components if needed

**Runtime Performance:**

- Debounce scroll event listeners
- Memoize expensive calculations
- Use React.memo for pure components
- Implement virtualization if lists grow large

### Browser Compatibility

**Target Browsers:**

- Chrome/Edge: Last 2 versions
- Firefox: Last 2 versions
- Safari: Last 2 versions
- Mobile Safari: iOS 14+
- Chrome Mobile: Android 10+

**Fallbacks:**

- CSS Grid with flexbox fallback
- Backdrop-filter with solid background fallback
- Intersection Observer with scroll listener fallback
- Touch events with mouse event fallback

### Accessibility Compliance

**WCAG 2.1 AA Requirements:**

- Color contrast: Minimum 4.5:1 for normal text, 3:1 for large text
- Touch targets: Minimum 44x44px on mobile
- Keyboard navigation: All interactive elements accessible
- Focus indicators: Visible and high contrast
- Screen reader support: Proper ARIA labels and semantic HTML
- Motion: Respect prefers-reduced-motion
- Form labels: All inputs have associated labels
- Error identification: Clear error messages

**Testing Approach:**

- Automated: jest-axe for ARIA violations
- Manual: Screen reader testing (NVDA, JAWS, VoiceOver)
- Manual: Keyboard-only navigation
- Manual: Color contrast verification with tools

Note: While we implement accessibility best practices, full WCAG compliance requires manual testing with assistive technologies and expert accessibility review.
