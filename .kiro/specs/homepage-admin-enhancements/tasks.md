# Implementation Plan: Homepage and Admin Enhancements

## Overview

This implementation plan breaks down the comprehensive homepage and admin enhancements into actionable coding tasks. The feature includes dark mode default configuration, enhanced navigation with hover dropdowns, compact homepage components, admin vehicle media management, and enhanced vehicle details pages with rich media galleries.

The implementation follows a layered approach: theme system setup, component enhancements, database schema changes, admin functionality, and finally the enhanced vehicle details page.

## Tasks

- [x] 1. Set up theme system and dark mode default
  - Configure ThemeProvider in app/layout.tsx with defaultTheme="dark" and enableSystem={false}
  - Update Tailwind config to include luxury theme colors (luxury-black: #000000, luxury-gold: #d4af37, luxury-cream: #f5f0e1)
  - Apply dark mode classes to root layout and ensure proper color application
  - Test theme toggle functionality and localStorage persistence
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 1.7_

- [x] 2. Enhance typography and button effects globally
  - Update globals.css to apply font-weight 700 to all heading elements (h1-h4)
  - Set minimum font sizes (14px mobile, 16px desktop) for body text
  - Create button effect classes for hover (scale 1.02, luxury-gold shadow), active (scale 0.98), and focus states
  - Apply smooth transitions (200-300ms) to all button state changes
  - Ensure primary buttons use luxury-gold background and secondary buttons use luxury-gold border
  - _Requirements: 7.1, 7.2, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_

- [x] 3. Enhance navbar component with hover-responsive dropdowns
  - [x] 3.1 Update navbar.tsx to add dropdown menu data structure
    - Define NavLink and DropdownItem interfaces
    - Create dropdown menu items for Vehicles (Sedans, SUVs, Limousines) and other sections
    - _Requirements: 2.1, 2.8, 9.1_
  - [x] 3.2 Implement desktop hover-triggered dropdowns
    - Add hover state management with 200ms show delay and 300ms hide delay
    - Implement dropdown animations using Framer Motion
    - Style dropdowns with dark mode colors and luxury-gold accents
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 3.3 Implement mobile-friendly navigation
    - Create hamburger menu for screens < 1024px
    - Implement accordion-style dropdowns for mobile
    - Ensure minimum 44x44px touch targets for all interactive elements
    - _Requirements: 2.4, 2.5, 2.9_
  - [x] 3.4 Add keyboard navigation and accessibility
    - Implement arrow key navigation for dropdowns
    - Add Escape key to close dropdowns
    - Ensure focus indicators are visible on all interactive elements
    - Add proper ARIA labels and attributes
    - _Requirements: 2.6, 2.7_

- [x] 4. Create compact hero carousel with admin vehicle images
  - [x] 4.1 Update hero carousel component structure
    - Set max height to 600px desktop, 400px mobile
    - Configure Swiper with auto-advance (5s), pause on hover, and swipe gestures
    - Add navigation controls (prev/next buttons) and pagination dots
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_
  - [x] 4.2 Integrate admin-uploaded vehicle images
    - Fetch vehicles with images from database
    - Display admin-uploaded images with fallback to placeholder
    - Implement vehicle information overlay (brand, model, price, features)
    - Add "View Details" button linking to vehicle detail page
    - _Requirements: 3.1, 3.2, 3.9, 3.10_

- [x] 5. Create compact quick booking section
  - Update QuickBookingSection component with reduced padding (60px desktop, 40px mobile)
  - Implement single-row layout for desktop (≥768px) with 3 fields + button
  - Implement stacked vertical layout for mobile
  - Add date validation (pickup today or later, return after pickup)
  - Display error messages below relevant input fields on validation failure
  - Apply button hover and active effects
  - Reduce card padding to 32px desktop, 24px mobile
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_

- [x] 6. Create compact luxury components section
  - Update LuxuryComponentsSection with reduced padding (60px desktop, 40px mobile)
  - Maintain all six luxury component cards with full text content, add icons to represent the content
  - Implement responsive grid (3 columns desktop, 2 tablet, 1 mobile)
  - Reduce card padding to 24px desktop, 20px mobile
  - Reduce gap between cards to 16px
  - Apply hover effects to cards (scale, shadow)
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 7. Enhance Ready to Experience Luxury CTA section
  - Add animated luxury car icon with rotation and scale effects using Framer Motion
  - Implement two CTA buttons: "Browse Fleet" and "Create Account"
  - Apply button hover effects (scale 105%, shadow)
  - Add floating animated background particles
  - Implement gradient border glow effect on card hover
  - Ensure buttons navigate to correct pages (/vehicles and /register)
  - Display centered layout with heading, description, and buttons
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

- [x] 8. Create compact mobile footer
  - Update footer.tsx with reduced padding (32px mobile)
  - Reduce spacing between sections to 24px on mobile
  - Implement single-column layout for all sections on mobile
  - Reduce font sizes (12px body, 14px headings) on mobile
  - Ensure minimum 44x44px touch targets for all links
  - Display social media icons in horizontal row with 8px spacing
  - Create compact single-row newsletter subscription form
  - Maintain all original footer content
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

- [x] 9. Integrate vehicle type categories with navbar
  - Update VehicleTypeCategoriesSection to use same categories as navbar dropdown
  - Implement navigation to /vehicles page with type filter on category click
  - Match category icons with navbar dropdown icon style
  - Apply hover effects (scale, shadow) consistent with other cards
  - Maintain existing category descriptions and layout
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

- [x] 10. Checkpoint - Verify homepage enhancements
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement database schema for vehicle videos
  - [x] 11.1 Create vehicle_videos table migration
    - Create SQL migration file for vehicle_videos table
    - Add columns: id (UUID), vehicle_id (UUID FK), video_url (TEXT), thumbnail_url (TEXT), display_order (INTEGER), created_at (TIMESTAMP)
    - Add indexes on vehicle_id and (vehicle_id, display_order)
    - Add ON DELETE CASCADE for vehicle_id foreign key
    - _Requirements: 10.12_
  - [x] 11.2 Create TypeScript types for vehicle videos
    - Define VehicleVideo interface
    - Define VehicleVideoInsert and VehicleVideoUpdate types
    - Extend VehicleWithMedia interface to include videos array
    - _Requirements: 10.12_
  - [x] 11.3 Set up Supabase storage bucket for videos
    - Create vehicle-videos storage bucket if not exists
    - Configure public access and CORS settings
    - Set max file size to 50MB
    - Allow MP4, WebM, MOV file types
    - _Requirements: 10.4, 10.6_

- [x] 12. Implement admin vehicle media upload functionality
  - [x] 12.1 Create vehicle media upload server actions
    - Implement uploadVehicleMedia action for images and videos
    - Implement updateVehicleImageOrder action for drag-and-drop reordering
    - Implement setPrimaryVehicleImage action
    - Implement deleteVehicleMedia action for images and videos
    - Add file type validation (JPEG, PNG, WebP for images; MP4, WebM, MOV for videos)
    - Add file size validation (5MB images, 50MB videos)
    - _Requirements: 10.3, 10.4, 10.5, 10.6, 10.8, 10.9_
  - [x] 12.2 Create image upload component
    - Build drag-and-drop zone with file browser button
    - Display thumbnail previews with delete buttons
    - Implement drag-to-reorder functionality
    - Add primary image selection UI
    - Display upload progress indicators
    - Show file size and type validation feedback
    - _Requirements: 10.7, 10.8, 10.10, 10.14_
  - [x] 12.3 Create video upload component
    - Build drag-and-drop zone with file browser button
    - Display video thumbnails with play icon overlay
    - Display upload progress with percentage
    - Show file size and type validation feedback
    - Add delete functionality
    - _Requirements: 10.7, 10.9, 10.11_
  - [x] 12.4 Update vehicle form modal with media sections
    - Integrate ImageUploadComponent into vehicle form
    - Integrate VideoUploadComponent into vehicle form
    - Update form submission to handle media uploads
    - Display success confirmation message on save
    - Maintain all vehicle detail fields (brand, model, year, type, passengers, transmission, price, features, description)
    - _Requirements: 10.1, 10.2, 10.13, 10.15_

- [x] 13. Checkpoint - Verify admin media management
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Implement enhanced vehicle details page
  - [x] 14.1 Create image and video gallery component
    - Implement main Swiper gallery with navigation and pagination
    - Implement thumbnail Swiper with 4 visible thumbnails
    - Handle mixed images and videos in gallery
    - Add click thumbnail to change main display
    - Implement swipe gestures for mobile
    - Add fullscreen mode button
    - _Requirements: 11.1, 11.2, 11.3, 11.19_
  - [x] 14.2 Create video player component
    - Build inline video player with play/pause controls
    - Add progress bar and volume control
    - Add fullscreen button
    - Display thumbnail preview before play
    - Disable autoplay by default
    - _Requirements: 11.4_
  - [x] 14.3 Implement image zoom feature
    - Add hover zoom on desktop (2x magnification)
    - Implement zoom overlay with smooth transitions
    - Handle very large images gracefully
    - _Requirements: 11.18_
  - [x] 14.4 Create vehicle specifications grid
    - Display specifications in organized grid layout
    - Include type, passengers, transmission, year, fuel type, mileage
    - Apply dark mode styling
    - _Requirements: 11.5_
  - [x] 14.5 Create vehicle features display
    - Display features as icon badges with tooltips
    - Use luxury-gold accents for icons
    - Ensure responsive layout
    - _Requirements: 11.6_
  - [x] 14.6 Create pricing information section
    - Display daily, weekly, and monthly rates prominently
    - Apply luxury-gold styling to pricing
    - Show pricing breakdown clearly
    - _Requirements: 11.7_
  - [x] 14.7 Integrate availability calendar
    - Display calendar showing booked and available dates
    - Use existing AvailabilityCalendar component
    - Apply dark mode styling
    - _Requirements: 11.8_
  - [x] 14.8 Create reviews section
    - Display customer reviews with star ratings
    - Show reviewer names, dates, and comments
    - Calculate and display average rating
    - Handle empty state when no reviews exist
    - Implement pagination for 100+ reviews
    - _Requirements: 11.9, 11.10_
  - [x] 14.9 Implement Reserve Now functionality
    - Add "Reserve Now" button navigating to booking page with vehicle pre-selected
    - Disable button and show unavailable badge when vehicle unavailable
    - Create sticky booking bar for mobile with price and reserve button
    - _Requirements: 11.11, 11.12, 11.13_
  - [x] 14.10 Add related vehicles carousel
    - Display similar vehicles in carousel at bottom of page
    - Use Swiper for carousel functionality
    - Apply hover effects to vehicle cards
    - _Requirements: 11.14_
  - [x] 14.11 Add navigation and sharing features
    - Display breadcrumb navigation (Home > Vehicles > Vehicle Name)
    - Add "Back to Vehicles" button at top
    - Implement social sharing buttons (Facebook, Twitter, WhatsApp)
    - _Requirements: 11.16, 11.17, 11.20_
  - [x] 14.12 Apply dark mode styling and responsive design
    - Ensure all components use luxury theme colors
    - Verify WCAG AA contrast ratios
    - Test responsive layouts on mobile, tablet, desktop
    - Verify touch targets meet 44x44px minimum on mobile
    - _Requirements: 11.15_

- [x] 15. Final checkpoint - Comprehensive testing
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- All tasks reference specific requirements for traceability
- Checkpoints ensure incremental validation at key milestones
- Implementation uses TypeScript with Next.js 14+ App Router
- Dark mode is applied consistently across all components
- Responsive design follows mobile-first approach
- Accessibility (WCAG AA) is maintained throughout
- All interactive elements include proper hover, active, and focus states
