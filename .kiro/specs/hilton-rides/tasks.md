# Implementation Plan: Hilton-Rides Luxury Car Rental Platform

## Overview

This implementation plan breaks down the Hilton-Rides platform into discrete, actionable coding tasks. The platform is a premium luxury car rental system built with Next.js 15, Supabase, and cost-effective open-source technologies. Implementation follows an incremental approach where each task builds on previous work, with checkpoints to validate progress.

## Technology Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS v4
- **Backend**: Supabase (PostgreSQL, Auth, Realtime, Storage)
- **State Management**: Zustand, TanStack Query v5, React Hook Form + Zod
- **UI Components**: shadcn/ui, Framer Motion, Sonner
- **Payments**: Paystack, Flutterwave
- **Communications**: Nodemailer, Termii/Africa's Talking
- **Analytics**: Chart.js or Tremor

## Tasks

- [x] 1. Project initialization and core setup
  - [x] 1.1 Initialize Next.js 15 project with TypeScript and Tailwind CSS v4
    - Run `npx create-next-app@latest` with TypeScript, Tailwind CSS, App Router
    - Configure `tsconfig.json` with strict mode enabled
    - Set up Tailwind CSS v4 configuration with luxury color palette (#000000, #D4AF37, #F5F0E1)
    - Install core dependencies: `date-fns`, `zod`, `@tanstack/react-query`, `zustand`
    - _Requirements: 31.1, 32.1, 33.1_

  - [x] 1.2 Set up Supabase project and environment configuration
    - Create Supabase project at supabase.com
    - Install Supabase dependencies: `@supabase/supabase-js`, `@supabase/ssr`
    - Create `.env.local` with Supabase credentials (URL, anon key, service role key)
    - Create `.env.example` template with all required environment variables
    - Set up Supabase client utilities in `lib/supabase/client.ts` and `lib/supabase/server.ts`
    - _Requirements: 31.2, 31.3, 31.4, 31.12_

  - [x] 1.3 Configure project structure and base layout
    - Create folder structure following design document architecture
    - Set up route groups: `(auth)`, `(customer)`, `(admin)`
    - Create root `layout.tsx` with metadata and font configuration
    - Install and configure `next-themes` for dark mode support
    - Set up provider components: `QueryProvider`, `ThemeProvider`, `ToastProvider`
    - _Requirements: 28.1, 28.3_

- [ ] 2. Database schema and Supabase configuration
  - [x] 2.1 Create database migration with all tables
  - Create migration file in `supabase/migrations/001_initial_schema.sql`
  - Define all 15 tables: profiles, vehicles, vehicle_images, bookings, booking_extras, reviews, loyalty_transactions, seasonal_pricing, drivers, maintenance_records, gps_locations, support_tickets, webhooks, partners, activity_logs
  - Add all indexes, constraints, and foreign key relationships
  - Include check constraints for data validation (rating 1-5, non-negative prices, etc.)
  - Add EXCLUDE constraint for preventing overlapping bookings
  - _Requirements: 30.1-30.14_

  - [x] 2.2 Implement Row Level Security (RLS) policies
    - Enable RLS on all tables
    - Create customer access policies (view own data only)
    - Create admin access policies (full access to all data)
    - Create public access policies (view available vehicles, reviews)
    - Test RLS policies with different user roles
    - _Requirements: 26.1, 26.2, 26.3_

  - [x] 2.3 Create database functions and triggers
    - Create `update_updated_at_column()` function and apply triggers to all tables
    - Create `generate_booking_reference()` function and trigger for bookings table
    - Create `calculate_loyalty_tier()` function for tier calculation
    - Create `update_loyalty_tier()` trigger for automatic tier updates
    - _Requirements: 9.4_

  - [x] 2.4 Generate TypeScript types from Supabase schema
    - Install Supabase CLI: `npm install -g supabase`
    - Run `supabase gen types typescript` to generate database types
    - Save generated types to `types/database.types.ts`
    - Create custom type definitions in `types/` directory
    - _Requirements: 32.2, 32.3, 32.9_

  - [ ]\* 2.5 Write property test for database constraints
    - **Property 18: Review Validation**
    - **Validates: Requirements 8.9, 30.13**
    - Test that reviews with invalid ratings (outside 1-5) are rejected
    - Test that required fields are enforced

  - [ ]\* 2.6 Write property test for double booking prevention
    - **Property 25: Double Booking Prevention**
    - **Validates: Requirements 19.7, 45.2**
    - Test that overlapping bookings for same vehicle are rejected by database constraint

- [x] 3. Authentication system implementation
  - [x] 3.1 Create Zod validation schemas for authentication
    - Create `lib/validations/auth.schema.ts`
    - Define schemas: `SignUpSchema`, `SignInSchema`, `OTPSchema`
    - Include email, password, phone number validation
    - _Requirements: 32.4, 38.9_

  - [x] 3.2 Implement authentication Server Actions
    - Create `lib/actions/auth.ts`
    - Implement `signUp()` action with email/password and profile creation
    - Implement `signIn()` action with session management
    - Implement `signInWithOTP()` action for phone authentication
    - Implement `signInWithGoogle()` action for OAuth
    - Implement `signOut()` action
    - _Requirements: 1.1, 1.2, 1.3, 1.5_

  - [x] 3.3 Create authentication UI components
    - Create `app/(auth)/login/page.tsx` with login form
    - Create `app/(auth)/register/page.tsx` with registration form
    - Use React Hook Form + Zod for form validation
    - Display validation errors inline with Sonner toasts
    - Add Google OAuth button
    - _Requirements: 1.9, 38.1, 38.2, 38.3_

  - [x] 3.4 Implement authentication middleware
    - Create `middleware.ts` for route protection
    - Verify session using Supabase SSR helpers
    - Protect `/dashboard/*` and `/admin/*` routes
    - Redirect unauthenticated users to login with return URL
    - _Requirements: 1.8, 26.4_

  - [x] 3.5 Implement admin role authorization
    - Add role check in middleware for `/admin/*` routes
    - Create utility function `isAdmin()` in `lib/utils/auth.ts`
    - Verify admin role from profile table
    - _Requirements: 1.7, 26.3_

  - [ ]\* 3.6 Write property test for authentication session creation
    - **Property 1: Authentication Session Creation**
    - **Validates: Requirements 1.1, 1.2, 1.5, 1.6**
    - Test that valid credentials create session with correct role

  - [ ]\* 3.7 Write property test for admin route authorization
    - **Property 2: Admin Route Authorization**
    - **Validates: Requirements 1.7, 26.3**
    - Test that only admin users can access admin routes

  - [ ]\* 3.8 Write property test for protected route authentication
    - **Property 3: Protected Route Authentication**
    - **Validates: Requirements 1.8**
    - Test that unauthenticated requests are rejected

- [x] 4. Checkpoint - Verify authentication and database setup
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Vehicle management system
  - [x] 5.1 Create vehicle validation schemas
    - Create `lib/validations/vehicle.schema.ts`
    - Define `VehicleSchema` with all fields (brand, model, year, type, passengers, transmission, price, description, specifications)
    - Define `VehicleFilterSchema` for filtering
    - _Requirements: 32.4, 32.5_

  - [x] 5.2 Implement vehicle Server Actions
    - Create `lib/actions/vehicles.ts`
    - Implement `getVehicles()` with filtering support
    - Implement `getVehicleById()` with reviews and ratings
    - Implement `createVehicle()` (admin only)
    - Implement `updateVehicle()` (admin only)
    - Implement `deleteVehicle()` (admin only) with soft delete
    - _Requirements: 12.3, 12.9_

  - [x] 5.3 Implement vehicle image upload to Supabase Storage
    - Create storage bucket for vehicle images in Supabase
    - Implement image upload utility in `lib/utils/storage.ts`
    - Handle multiple image uploads with display order
    - Optimize images before upload
    - _Requirements: 4.11, 12.4_

  - [x] 5.4 Create vehicle listing page with filtering
    - Create `app/(customer)/vehicles/page.tsx`
    - Implement responsive grid layout for vehicle cards
    - Add filter controls: brand, type, price range, passengers, transmission
    - Use TanStack Query for data fetching and caching
    - Subscribe to Supabase Realtime for availability updates
    - _Requirements: 3.1, 3.2-3.7, 3.9_

  - [x] 5.5 Create vehicle card component
    - Create `components/customer/vehicle-card.tsx`
    - Display vehicle thumbnail, name, price, key specs
    - Show real-time availability badge
    - Optimize images with next/image
    - Add hover effects with Framer Motion
    - _Requirements: 3.10, 3.11, 3.12_

  - [x] 5.6 Create vehicle details page
    - Create `app/(customer)/vehicles/[id]/page.tsx`
    - Implement image gallery with Swiper
    - Display specifications table
    - Show availability calendar
    - Display reviews and ratings
    - Add sticky "Reserve Now" button
    - _Requirements: 4.1-4.12_

  - [x] 5.7 Implement vehicle image gallery and lightbox
    - Create `components/customer/vehicle-gallery.tsx`
    - Use Swiper for carousel with thumbnails
    - Integrate yet-another-react-lightbox for fullscreen view
    - Support swipe gestures on mobile
    - _Requirements: 36.1-36.8_

  - [ ]\* 5.8 Write property test for vehicle filtering
    - **Property 5: Vehicle Filtering Correctness**
    - **Validates: Requirements 3.2, 3.3, 3.4, 3.5, 3.6**
    - Test that filters return only matching vehicles

  - [ ]\* 5.9 Write unit tests for vehicle CRUD operations
    - Test vehicle creation with valid data
    - Test vehicle update with partial data
    - Test vehicle deletion and image cleanup
    - _Requirements: 12.3, 12.9_

- [x] 6. Availability and real-time features
  - [x] 6.1 Create availability service
    - Create `lib/services/availability.service.ts`
    - Implement `getBlockedDates()` to query bookings and maintenance
    - Implement `checkAvailability()` for date range validation
    - Implement `preventDoubleBooking()` with database transactions
    - _Requirements: 19.6, 19.7, 45.6_

  - [x] 6.2 Create availability calendar component
    - Create `components/customer/availability-calendar.tsx`
    - Use shadcn/ui Calendar component
    - Disable past dates and booked dates
    - Highlight selected date range
    - Calculate rental days automatically
    - _Requirements: 35.1-35.9_

  - [x] 6.3 Implement Supabase Realtime subscriptions
    - Create `lib/hooks/use-realtime.ts` custom hook
    - Subscribe to bookings table changes
    - Subscribe to gps_locations table for tracking
    - Update UI when availability changes
    - _Requirements: 19.1-19.5_

  - [x] 6.4 Create real-time availability hook
    - Create `lib/hooks/use-availability.ts`
    - Subscribe to booking changes for specific vehicle
    - Automatically refetch blocked dates on changes
    - Invalidate TanStack Query cache
    - _Requirements: 19.4, 19.5_

  - [ ]\* 6.5 Write property test for blocked dates calculation
    - **Property 24: Blocked Dates Calculation**
    - **Validates: Requirements 19.6**
    - Test that blocked dates include all confirmed/active booking dates

  - [ ]\* 6.6 Write property test for real-time availability reflection
    - **Property 6: Real-Time Availability Reflection**
    - **Validates: Requirements 3.8**
    - Test that availability badge reflects current booking status

- [x] 7. Checkpoint - Verify vehicle management and availability
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Booking system - Multi-step wizard
  - [x] 8.1 Create booking validation schemas
    - Create `lib/validations/booking.schema.ts`
    - Define schemas for each step: dates, extras, guest info
    - Define `BookingSchema` for complete booking data
    - _Requirements: 32.4, 32.5_

  - [x] 8.2 Create booking state management with Zustand
    - Create `lib/stores/booking-store.ts`
    - Define state: vehicle, dates, chauffeur, extras, guest info, step
    - Implement actions: setDates, toggleChauffeur, addExtra, setGuestInfo, nextStep, prevStep
    - Persist state to sessionStorage
    - _Requirements: 5.11, 5.12_

  - [x] 8.3 Create booking wizard container component
    - Create `components/customer/booking-wizard.tsx`
    - Implement 5-step progress indicator
    - Handle step navigation with validation
    - Preserve data between steps
    - _Requirements: 5.1_

  - [x] 8.4 Implement Step 1 - Date selection and chauffeur
    - Create date range picker with availability calendar
    - Add chauffeur request toggle
    - Calculate base price based on dates
    - Validate dates before proceeding
    - _Requirements: 5.2, 5.3_

  - [x] 8.5 Implement Step 2 - Extras selection
    - Display available extras: child seat, insurance, wifi, gps, phone charger
    - Add quantity selectors for each extra
    - Calculate extras total price
    - _Requirements: 5.4, 41.1-41.5_

  - [x] 8.6 Implement Step 3 - Booking review and pricing
    - Display itemized pricing breakdown
    - Apply seasonal pricing multiplier if applicable
    - Apply loyalty points discount automatically
    - Animate price counter with Framer Motion
    - _Requirements: 5.5, 5.6, 5.7_

  - [x] 8.7 Implement Step 4 - Guest information
    - Collect room number, flight details, special requests
    - Validate guest information with Zod
    - _Requirements: 5.8_

  - [x] 8.8 Implement Step 5 - Payment selection
    - Display payment provider options: Paystack, Flutterwave
    - Show final total amount
    - _Requirements: 5.9_

  - [ ]\* 8.9 Write property test for booking state preservation
    - **Property 10: Booking State Preservation**
    - **Validates: Requirements 5.12**
    - Test that data persists across step navigation

  - [ ]\* 8.10 Write property test for booking form validation
    - **Property 9: Booking Form Validation**
    - **Validates: Requirements 5.11, 26.5**
    - Test that invalid data is rejected with errors

  - [ ]\* 8.11 Write property test for date range validation
    - **Property 33: Date Range Validation**
    - **Validates: Requirements 35.8**
    - Test that end date must be >= start date

  - [ ]\* 8.12 Write property test for past date rejection
    - **Property 32: Past Date Rejection**
    - **Validates: Requirements 35.3**
    - Test that past dates are rejected

- [x] 9. Booking system - Server Actions and database
  - [x] 9.1 Implement booking Server Actions
    - Create `lib/actions/bookings.ts`
    - Implement `createBooking()` with availability check
    - Implement `confirmBooking()` after payment
    - Implement `cancelBooking()` with refund calculation
    - Implement `getCustomerBookings()` for dashboard
    - _Requirements: 13.5, 13.6_

  - [x] 9.2 Implement booking creation with transaction
    - Check availability before creating booking
    - Create booking record with status 'pending'
    - Create booking_extras records
    - Use database transaction for atomicity
    - _Requirements: 45.6, 45.7_

  - [x] 9.3 Implement booking confirmation logic
    - Update booking status to 'confirmed'
    - Award loyalty points (2% of total)
    - Create loyalty transaction record
    - Broadcast availability change via Realtime
    - _Requirements: 6.7, 6.12_

  - [x] 9.4 Implement booking cancellation logic
    - Calculate refund based on cancellation policy
    - Update booking status to 'cancelled'
    - Refund loyalty points if used
    - Send cancellation notifications
    - _Requirements: 47.4-47.9_

  - [ ]\* 9.5 Write property test for payment completion creates booking
    - **Property 11: Payment Completion Creates Booking**
    - **Validates: Requirements 5.13**
    - Test that successful payment creates confirmed booking

  - [ ]\* 9.6 Write property test for chauffeur fee addition
    - **Property 22: Chauffeur Fee Addition**
    - **Validates: Requirements 11.2**
    - Test that chauffeur service adds fee to total

  - [ ]\* 9.7 Write property test for booking extras price addition
    - **Property 35: Booking Extras Price Addition**
    - **Validates: Requirements 41.6, 41.7**
    - Test total = base + extras + seasonal - loyalty discount

  - [ ]\* 9.8 Write property test for unique booking reference
    - **Property 36: Unique Booking Reference**
    - **Validates: Requirements 42.2**
    - Test that all booking references are unique

- [x] 10. Checkpoint - Verify booking system
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Payment integration
  - [x] 11.1 Create payment service abstraction
    - Create `lib/services/payment.service.ts`
    - Define `PaymentProvider` interface
    - Implement `PaystackProvider` class
    - Implement `FlutterwaveProvider` class
    - _Requirements: 6.1, 6.2, 6.3_

  - [x] 11.2 Implement payment initialization
    - Create `initializePayment()` Server Action
    - Generate unique payment reference
    - Call provider API to get authorization URL
    - Store payment reference with booking
    - _Requirements: 6.4_

  - [x] 11.3 Create payment webhook handlers
    - Create `app/api/webhooks/paystack/route.ts`
    - Create `app/api/webhooks/flutterwave/route.ts`
    - Verify webhook signatures
    - Update booking status on successful payment
    - Store webhook event in webhooks table
    - _Requirements: 6.5, 6.6, 6.7, 6.8_

  - [x] 11.4 Implement payment verification
    - Create `verifyPayment()` Server Action
    - Call provider API to verify transaction
    - Handle payment success and failure
    - _Requirements: 6.9_

  - [x] 11.5 Create payment UI components
    - Create `components/customer/payment-selector.tsx`
    - Display payment provider options with logos
    - Handle payment redirect flow
    - Show loading states during payment
    - _Requirements: 5.9_

  - [ ]\* 11.6 Write property test for payment initialization
    - **Property 12: Payment Initialization**
    - **Validates: Requirements 6.4**
    - Test that valid booking data returns payment reference

  - [ ]\* 11.7 Write property test for webhook signature verification
    - **Property 13: Webhook Signature Verification**
    - **Validates: Requirements 6.6**
    - Test that invalid signatures are rejected

  - [ ]\* 11.8 Write property test for webhook confirmation updates booking
    - **Property 14: Webhook Confirmation Updates Booking**
    - **Validates: Requirements 6.7, 6.8**
    - Test that verified webhook updates booking status

- [x] 12. Loyalty program implementation
  - [x] 12.1 Create loyalty service
    - Create `lib/services/loyalty.service.ts`
    - Implement `awardPoints()` with 2% calculation
    - Implement `redeemPoints()` with balance validation
    - Implement `calculateTier()` based on points
    - Implement `getPointsBalance()`
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [x] 12.2 Implement loyalty points award on booking confirmation
    - Calculate points as 2% of booking amount
    - Update profile loyalty_points
    - Create loyalty_transactions record
    - Trigger tier update via database trigger
    - _Requirements: 6.12, 9.1, 9.2_

  - [x] 12.3 Implement automatic loyalty discount at checkout
    - Check customer points balance
    - Calculate maximum discount from points
    - Apply discount to booking total
    - Deduct points on booking confirmation
    - _Requirements: 5.6, 9.3_

  - [x] 12.4 Create loyalty display component
    - Create `components/customer/loyalty-display.tsx`
    - Display points balance and tier
    - Show tier benefits
    - List recent transactions
    - _Requirements: 7.6, 7.7, 7.8_

  - [ ]\* 12.5 Write property test for loyalty points award calculation
    - **Property 15: Loyalty Points Award Calculation**
    - **Validates: Requirements 6.12, 9.1, 9.2**
    - Test that points = 2% of booking amount

  - [ ]\* 12.6 Write property test for loyalty points automatic discount
    - **Property 8: Loyalty Points Automatic Discount**
    - **Validates: Requirements 5.6, 9.3**
    - Test that sufficient points apply discount

  - [ ]\* 12.7 Write property test for non-negative loyalty balance
    - **Property 21: Non-Negative Loyalty Balance**
    - **Validates: Requirements 9.8**
    - Test that operations never result in negative balance

  - [ ]\* 12.8 Write property test for loyalty transaction recording
    - **Property 20: Loyalty Transaction Recording**
    - **Validates: Requirements 9.6**
    - Test that all points changes create transaction records

- [x] 13. Reviews and ratings system
  - [x] 13.1 Create review validation schema
    - Create `lib/validations/review.schema.ts`
    - Define `ReviewSchema` with rating (1-5) and comment
    - _Requirements: 32.4_

  - [x] 13.2 Implement review Server Actions
    - Create `lib/actions/reviews.ts`
    - Implement `submitReview()` with duplicate check
    - Implement `getVehicleReviews()`
    - Implement `calculateAverageRating()`
    - _Requirements: 8.4, 8.5, 8.7_

  - [x] 13.3 Create review submission component
    - Create review modal for completed bookings
    - Add star rating input
    - Add comment textarea
    - Validate with Zod before submission
    - _Requirements: 8.1, 8.2, 8.3_

  - [x] 13.4 Display reviews on vehicle details page
    - Show aggregated star rating
    - Display individual review cards
    - Show customer name and date
    - _Requirements: 8.5, 8.6, 8.8_

  - [ ]\* 13.5 Write property test for review submission and storage
    - **Property 16: Review Submission and Storage**
    - **Validates: Requirements 8.2, 8.3, 8.4**
    - Test that valid reviews are stored with all fields

  - [ ]\* 13.6 Write property test for average rating calculation
    - **Property 17: Average Rating Calculation**
    - **Validates: Requirements 8.7**
    - Test that average = sum of ratings / count

  - [ ]\* 13.7 Write property test for duplicate review prevention
    - **Property 19: Duplicate Review Prevention**
    - **Validates: Requirements 8.10**
    - Test that second review for same booking is rejected

- [x] 14. Checkpoint - Verify payment, loyalty, and reviews
  - Ensure all tests pass, ask the user if questions arise.

- [x] 15. Customer dashboard
  - [x] 15.1 Create customer dashboard layout
    - Create `app/(customer)/dashboard/page.tsx`
    - Implement responsive layout with sections
    - Add navigation tabs: Bookings, Loyalty, Profile
    - _Requirements: 7.1, 7.2, 7.3_

  - [x] 15.2 Create booking card component
    - Create `components/customer/booking-card.tsx`
    - Display booking summary with status badge
    - Show vehicle details and dates
    - Add action buttons: View Details, Track, Review
    - _Requirements: 7.10_

  - [x] 15.3 Implement GPS tracking component
    - Create `components/customer/gps-tracker.tsx`
    - Integrate @react-google-maps/api
    - Subscribe to gps_locations updates via Realtime
    - Display vehicle marker and pickup location
    - Show last update timestamp
    - _Requirements: 7.4, 7.5, 20.1-20.9_

  - [x] 15.4 Create booking details modal
    - Display complete booking information
    - Show itemized pricing
    - Provide download receipt button
    - Add cancel booking option
    - _Requirements: 7.10, 7.11_

  - [x] 15.5 Implement profile management
    - Create profile update form
    - Allow name, phone, email updates
    - Allow password change with verification
    - Save communication preferences
    - _Requirements: 49.1-49.8_

  - [ ]\* 15.6 Write unit tests for dashboard components
    - Test booking card rendering
    - Test GPS tracker map initialization
    - Test profile form validation
    - _Requirements: 7.1-7.12_

- [x] 16. Notification system - Email
  - [x] 16.1 Set up Nodemailer configuration
    - Install dependencies: `nodemailer`, `react-email`
    - Configure SMTP settings from environment variables
    - Create email client utility in `lib/services/email.service.ts`
    - _Requirements: 31.8_

  - [x] 16.2 Create email templates with React Email
    - Create `emails/booking-confirmation.tsx`
    - Create `emails/booking-reminder.tsx`
    - Create `emails/booking-cancellation.tsx`
    - Create `emails/review-request.tsx`
    - Apply luxury styling with brand colors
    - _Requirements: 21.5_

  - [x] 16.3 Implement email sending functions
    - Implement `sendBookingConfirmation()`
    - Implement `sendBookingReminder()`
    - Implement `sendCancellationEmail()`
    - Implement `sendReviewRequest()`
    - Include booking details and links in emails
    - Handle email failures with logging and retry
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.6, 21.7, 21.8_

  - [ ]\* 16.4 Write property test for booking confirmation email content
    - **Property 26: Booking Confirmation Email Content**
    - **Validates: Requirements 21.1, 21.6**
    - Test that email contains all required booking details

  - [ ]\* 16.5 Write property test for booking cancellation email
    - **Property 27: Booking Cancellation Email**
    - **Validates: Requirements 21.2**
    - Test that cancellation triggers email

- [x] 17. Notification system - SMS
  - [x] 17.1 Set up SMS provider integration
    - Install Termii or Africa's Talking SDK
    - Configure API key from environment variables
    - Create SMS client utility in `lib/services/sms.service.ts`
    - _Requirements: 31.9_

  - [x] 17.2 Implement SMS sending functions
    - Implement `sendBookingConfirmation()`
    - Implement `sendBookingReminder()`
    - Implement `sendDriverDetails()`
    - Include booking reference in messages
    - Handle SMS failures with logging
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 22.7_

  - [ ]\* 17.3 Write property test for booking confirmation SMS content
    - **Property 28: Booking Confirmation SMS Content**
    - **Validates: Requirements 22.1, 22.4**
    - Test that SMS contains booking reference

  - [ ]\* 17.4 Write property test for chauffeur assignment SMS
    - **Property 29: Chauffeur Assignment SMS**
    - **Validates: Requirements 22.3**
    - Test that driver assignment triggers SMS with details

- [x] 18. Seasonal pricing management
  - [x] 18.1 Create seasonal pricing Server Actions
    - Create `lib/actions/pricing.ts`
    - Implement `createSeasonalPricing()`
    - Implement `updateSeasonalPricing()`
    - Implement `deleteSeasonalPricing()`
    - Implement `getActiveSeasonalPricing()` for date range
    - _Requirements: 17.2, 17.3, 17.4_

  - [x] 18.2 Implement seasonal pricing calculation
    - Query active seasonal pricing for booking dates
    - Apply multiplier to base price
    - Display seasonal pricing info on vehicle details
    - _Requirements: 17.5, 17.6_

  - [x] 18.3 Create admin seasonal pricing management page
    - Create `app/(admin)/admin/pricing/page.tsx`
    - Display seasonal pricing table with TanStack Table
    - Add create/edit/delete functionality
    - Validate date ranges don't overlap
    - _Requirements: 17.1, 17.7, 17.8, 17.9_

  - [ ]\* 18.4 Write unit tests for seasonal pricing
    - Test pricing calculation with multiplier
    - Test date range validation
    - Test overlapping period prevention
    - _Requirements: 17.2-17.9_

- [x] 19. Checkpoint - Verify dashboard, notifications, and pricing
  - Ensure all tests pass, ask the user if questions arise.

- [x] 20. Admin panel - Core layout and navigation
  - [x] 20.1 Create admin layout with sidebar
    - Create `app/(admin)/admin/layout.tsx`
    - Implement glassmorphism sidebar component
    - Add navigation links: Vehicles, Bookings, Analytics, Customers, Drivers, Pricing, Support, Maintenance, Partners, Notifications, Activity Log
    - Display admin user info and logout button
    - Make sidebar collapsible on mobile
    - _Requirements: 34.1-34.8_

  - [x] 20.2 Create admin dashboard home page
    - Create `app/(admin)/admin/page.tsx`
    - Display key metrics: total bookings, revenue, active rentals
    - Show recent bookings table
    - Add quick action buttons
    - _Requirements: 14.5_

  - [x] 20.3 Implement admin middleware protection
    - Verify admin role in middleware for all `/admin/*` routes
    - Redirect non-admin users to home page
    - _Requirements: 12.1, 13.1, 14.1, 15.1, 16.1, 17.1, 18.1_

  - [ ]\* 20.4 Write unit tests for admin layout
    - Test sidebar navigation rendering
    - Test mobile responsiveness
    - Test admin role requirement
    - _Requirements: 34.1-34.8_

- [x] 21. Admin panel - Vehicle management
  - [x] 21.1 Create admin vehicles page
    - Create `app/(admin)/admin/vehicles/page.tsx`
    - Display vehicles table with TanStack Table v8
    - Add columns: image, brand, model, type, price, availability, actions
    - Implement sorting and filtering
    - _Requirements: 12.2_

  - [x] 21.2 Create vehicle create/edit modal
    - Create form with all vehicle fields
    - Implement multi-image upload with preview
    - Validate with Zod schema
    - Handle image upload to Supabase Storage
    - _Requirements: 12.3, 12.4, 12.5_

  - [x] 21.3 Implement vehicle delete functionality
    - Add delete confirmation dialog
    - Remove vehicle images from storage
    - Soft delete vehicle record
    - _Requirements: 12.9_

  - [x] 21.4 Add featured vehicle toggle
    - Allow admin to mark vehicles as featured
    - Update is_featured flag
    - _Requirements: 12.6_

  - [ ]\* 21.5 Write unit tests for admin vehicle management
    - Test vehicle table rendering
    - Test create/edit form validation
    - Test image upload handling
    - _Requirements: 12.1-12.11_

- [x] 22. Admin panel - Booking management
  - [x] 22.1 Create admin bookings page
    - Create `app/(admin)/admin/bookings/page.tsx`
    - Display bookings table with TanStack Table v8
    - Add columns: reference, customer, vehicle, dates, status, amount, actions
    - Implement filtering by status, date range, customer
    - Implement sorting by date, amount, status
    - _Requirements: 13.2, 13.3, 13.4_

  - [x] 22.2 Create booking details modal
    - Display complete booking information
    - Show customer and vehicle details
    - Display payment status
    - _Requirements: 13.8_

  - [x] 22.3 Implement booking approval and cancellation
    - Add approve button for pending bookings
    - Add cancel button with reason input
    - Send notifications on status change
    - _Requirements: 13.5, 13.6, 13.7_

  - [x] 22.4 Implement driver assignment
    - Add driver assignment dropdown
    - Filter available drivers
    - Send SMS to customer with driver details
    - _Requirements: 13.9, 11.6_

  - [ ]\* 22.5 Write unit tests for admin booking management
    - Test bookings table rendering
    - Test filtering and sorting
    - Test approval and cancellation
    - _Requirements: 13.1-13.10_

- [x] 23. Admin panel - Analytics dashboard
  - [x] 23.1 Create analytics queries
    - Create Supabase queries for revenue trends
    - Create queries for vehicle occupancy
    - Create queries for top performing vehicles
    - Create queries for monthly statistics
    - _Requirements: 14.6_

  - [x] 23.2 Create analytics page
    - Create `app/(admin)/admin/analytics/page.tsx`
    - Display revenue trend chart (Chart.js or Tremor)
    - Display vehicle occupancy heatmap
    - Display top vehicles list
    - Show monthly stats cards
    - _Requirements: 14.2, 14.3, 14.4, 14.5_

  - [x] 23.3 Implement date range filters
    - Add date range picker for analytics
    - Refetch data when range changes
    - _Requirements: 14.7_

  - [x] 23.4 Add year-over-year comparison
    - Calculate YoY metrics
    - Display comparison indicators
    - _Requirements: 14.8_

  - [ ]\* 23.5 Write unit tests for analytics
    - Test chart rendering
    - Test data calculations
    - Test date range filtering
    - _Requirements: 14.1-14.10_

- [x] 24. Checkpoint - Verify admin panel core features
  - Ensure all tests pass, ask the user if questions arise.

- [x] 25. Admin panel - Customer, driver, and support management
  - [x] 25.1 Create admin customers page
    - Create `app/(admin)/admin/customers/page.tsx`
    - Display customers table with TanStack Table v8
    - Add columns: name, email, phone, registration date, loyalty tier, actions
    - Implement search by name, email, phone
    - _Requirements: 15.2, 15.6_

  - [x] 25.2 Create customer details modal
    - Display customer profile information
    - Show booking history
    - Display loyalty points balance
    - _Requirements: 15.3, 15.4, 15.5_

  - [x] 25.3 Create admin drivers page
    - Create `app/(admin)/admin/drivers/page.tsx`
    - Display drivers table with TanStack Table v8
    - Add columns: name, phone, license, status, actions
    - Implement CRUD operations for drivers
    - _Requirements: 16.2, 16.3_

  - [x] 25.4 Create driver form modal
    - Create form with driver fields
    - Validate with Zod schema
    - Allow setting availability status
    - _Requirements: 16.4, 16.6, 16.7_

  - [x] 25.5 Create admin support tickets page
    - Create `app/(admin)/admin/support/page.tsx`
    - Display tickets table with TanStack Table v8
    - Add columns: subject, customer, status, priority, created date, actions
    - Implement filtering by status and priority
    - _Requirements: 18.2, 18.8_

  - [x] 25.6 Create ticket details modal
    - Display ticket information
    - Show customer details
    - Allow status updates
    - Add internal notes section
    - Send email notification on status change
    - _Requirements: 18.5, 18.6, 18.7_

  - [ ]\* 25.7 Write property test for customer booking access control
    - **Property 30: Customer Booking Access Control**
    - **Validates: Requirements 26.2**
    - Test that customers can only access their own bookings

  - [ ]\* 25.8 Write unit tests for admin management pages
    - Test customer table rendering
    - Test driver CRUD operations
    - Test support ticket management
    - _Requirements: 15.1-15.8, 16.1-16.7, 18.1-18.8_

- [x] 26. Admin panel - Maintenance, partners, and activity log
  - [x] 26.1 Create admin maintenance page
    - Create `app/(admin)/admin/maintenance/page.tsx`
    - Display maintenance records table
    - Add calendar view for maintenance schedule
    - Implement CRUD operations for maintenance
    - _Requirements: 48.1, 48.2, 48.5_

  - [x] 26.2 Create maintenance form modal
    - Create form with vehicle, dates, type, notes
    - Validate dates don't conflict with bookings
    - Mark vehicle unavailable during maintenance
    - _Requirements: 48.3, 48.4, 48.6, 48.7, 48.8_

  - [x] 26.3 Create admin partners page
    - Create `app/(admin)/admin/partners/page.tsx`
    - Display partners table with TanStack Table v8
    - Implement CRUD operations for partners
    - Track bookings and calculate commissions
    - _Requirements: 46.1, 46.2, 46.3, 46.4, 46.5, 46.6, 46.7_

  - [x] 26.4 Create admin activity log page
    - Create `app/(admin)/admin/activity-log/page.tsx`
    - Display activity log table
    - Show timestamp, admin user, action type, resource
    - Implement filtering by date range, user, action type
    - _Requirements: 60.1, 60.2, 60.3, 60.4, 60.5, 60.6, 60.7_

  - [x] 26.5 Implement activity logging
    - Log all admin actions (create, update, delete)
    - Store changes in JSONB format
    - Include admin user and timestamp
    - _Requirements: 60.2, 60.3_

  - [x] 26.6 Create admin notifications page
    - Create `app/(admin)/admin/notifications/page.tsx`
    - Display recent system notifications
    - Show booking, payment, and error notifications
    - Mark notifications as read/unread
    - Display unread count badge in sidebar
    - _Requirements: 44.1-44.9_

  - [ ]\* 26.7 Write property test for maintenance blocks availability
    - **Property 39: Maintenance Blocks Availability**
    - **Validates: Requirements 48.4**
    - Test that vehicles are unavailable during maintenance

  - [ ]\* 26.8 Write property test for maintenance booking conflict prevention
    - **Property 40: Maintenance Booking Conflict Prevention**
    - **Validates: Requirements 48.8**
    - Test that maintenance can't overlap with bookings

  - [ ]\* 26.9 Write unit tests for admin features
    - Test maintenance scheduling
    - Test partner management
    - Test activity logging
    - _Requirements: 46.1-46.7, 48.1-48.8, 60.1-60.7_

- [x] 27. Homepage and marketing pages
  - [x] 27.1 Create homepage
    - Create `app/page.tsx`
    - Implement full-screen hero section with video/parallax
    - Add featured cars carousel with Swiper
    - Display "Why Choose Us" benefits in glassmorphism cards
    - Add "How It Works" timeline
    - Display customer testimonials
    - Add prominent CTA button
    - _Requirements: 2.1-2.7_

  - [x] 27.2 Implement homepage animations
    - Add Framer Motion animations for section transitions
    - Implement smooth scrolling
    - Add hover effects on cards
    - _Requirements: 2.10, 2.9_

  - [x] 27.3 Create footer component
    - Create `components/shared/footer.tsx`
    - Add legal links: Terms, Privacy, Cookies
    - Add contact information
    - Apply luxury styling
    - _Requirements: 2.7_

  - [x] 27.4 Create legal pages
    - Create Terms of Service page
    - Create Privacy Policy page
    - Create Cookie Policy page
    - _Requirements: 57.1, 57.2, 57.3_

  - [ ]\* 27.5 Write unit tests for homepage
    - Test hero section rendering
    - Test carousel functionality
    - Test CTA button navigation
    - _Requirements: 2.1-2.12_

- [x] 28. Checkpoint - Verify admin features and homepage
  - Ensure all tests pass, ask the user if questions arise.

- [x] 29. UI components and design system
  - [x] 29.1 Install and configure shadcn/ui
    - Run `npx shadcn-ui@latest init`
    - Install required components: button, card, input, calendar, dialog, dropdown-menu, table, toast
    - Customize theme with luxury colors
    - _Requirements: 33.6, 33.7_

  - [x] 29.2 Create luxury design tokens
    - Define color palette in Tailwind config
    - Create glassmorphism utility classes
    - Define typography scale with Geist font
    - Add grain/noise texture overlays
    - _Requirements: 33.1, 33.2, 33.3, 33.4_

  - [x] 29.3 Create shared UI components
    - Create navbar component with theme toggle
    - Create WhatsApp floating button
    - Create loading skeleton components
    - Create error boundary component
    - _Requirements: 2.8, 10.1, 10.2_

  - [x] 29.4 Implement glassmorphism styling
    - Apply backdrop-blur and transparency to cards
    - Add subtle borders and shadows
    - Ensure consistent styling across components
    - _Requirements: 2.12, 33.2_

  - [x] 29.5 Add Framer Motion animations
    - Install `framer-motion`
    - Create animation variants for common patterns
    - Add page transitions
    - Add micro-interactions for buttons and cards
    - _Requirements: 2.10, 33.10_

  - [x] 29.6 Implement toast notification system
    - Install and configure Sonner
    - Create toast utility functions
    - Style toasts with luxury theme
    - _Requirements: 40.1-40.9_

  - [ ]\* 29.7 Write unit tests for UI components
    - Test navbar rendering and theme toggle
    - Test WhatsApp button functionality
    - Test toast notifications
    - _Requirements: 33.1-33.12, 40.1-40.9_

- [x] 30. Responsive design and mobile optimization
  - [x] 30.1 Implement mobile-first responsive layouts
    - Apply responsive breakpoints to all pages
    - Test layouts on mobile (< 768px), tablet (768px-1024px), desktop (> 1024px)
    - Ensure touch-friendly controls
    - _Requirements: 23.1, 23.2, 23.4_

  - [x] 30.2 Create mobile navigation
    - Implement hamburger menu for mobile
    - Make admin sidebar collapsible
    - Ensure all interactive elements are accessible on mobile
    - _Requirements: 23.7_

  - [x] 30.3 Optimize images for responsive display
    - Use next/image with responsive sizes
    - Implement lazy loading for below-fold images
    - Compress images in Supabase Storage
    - _Requirements: 23.3, 24.2, 24.9_

  - [x] 30.4 Test mobile experience
    - Test on iOS Safari and Android Chrome
    - Verify swipe gestures work
    - Ensure forms are usable on mobile
    - _Requirements: 23.6, 23.8_

  - [ ]\* 30.5 Write responsive design tests
    - Test breakpoint behavior
    - Test mobile navigation
    - Test touch interactions
    - _Requirements: 23.1-23.8_

- [x] 31. Search, comparison, and additional features
  - [x] 31.1 Implement vehicle search
    - Add search input to vehicle listing page
    - Implement debounced search
    - Filter by name, brand, model
    - Display search results count
    - _Requirements: 43.1-43.7_

  - [x] 31.2 Create vehicle comparison feature
    - Allow selecting up to 3 vehicles
    - Create comparison table component
    - Display specifications and prices side-by-side
    - Persist selection in sessionStorage
    - _Requirements: 59.1-59.7_

  - [x] 31.3 Create contact and FAQ pages
    - Create Contact Us page with support info
    - Create FAQ section with common questions
    - Add support ticket submission form
    - _Requirements: 58.1-58.7_

  - [x] 31.4 Implement cookie consent banner
    - Create cookie consent component
    - Store consent in localStorage
    - Display on first visit
    - _Requirements: 57.5_

  - [x] 31.5 Add booking confirmation features
    - Generate PDF receipts
    - Create ICS calendar file for bookings
    - Display cancellation policy
    - _Requirements: 42.1-42.9_

  - [ ]\* 31.6 Write unit tests for additional features
    - Test search functionality
    - Test vehicle comparison
    - Test contact form
    - _Requirements: 43.1-43.7, 59.1-59.7, 58.1-58.7_

- [x] 32. Performance optimization
  - [x] 32.1 Implement code splitting and lazy loading
    - Use React.lazy for heavy components
    - Use next/dynamic for client components
    - Implement route-based code splitting
    - _Requirements: 24.5, 24.7_

  - [x] 32.2 Optimize TanStack Query caching
    - Configure appropriate stale times
    - Implement cache invalidation strategies
    - Use optimistic updates for mutations
    - _Requirements: 24.6, 37.10, 37.11_

  - [x] 32.3 Implement skeleton loading states
    - Create skeleton components for async content
    - Display skeletons during data fetching
    - _Requirements: 24.4_

  - [x] 32.4 Optimize fonts and assets
    - Use next/font for font optimization
    - Implement proper cache headers
    - Compress static assets
    - _Requirements: 24.8, 24.10_

  - [x] 32.5 Run Lighthouse performance audit
    - Achieve score above 90
    - Fix identified issues
    - _Requirements: 24.1_

  - [ ]\* 32.6 Write performance tests
    - Test bundle size
    - Test initial load time
    - Test time to interactive
    - _Requirements: 24.1-24.10_

- [x] 33. Checkpoint - Verify UI, responsiveness, and performance
  - Ensure all tests pass, ask the user if questions arise.
  - Ensure all tests pass, ask the user if questions arise.

- [x] 34. SEO and metadata optimization
  - [x] 34.1 Implement Next.js Metadata API
    - Add metadata to all pages
    - Generate unique titles and descriptions
    - Add Open Graph images
    - _Requirements: 25.1, 25.2, 25.3_

  - [x] 34.2 Create dynamic metadata for vehicles
    - Generate SEO-friendly titles for each vehicle
    - Create unique descriptions
    - Add vehicle images as OG images
    - _Requirements: 25.2_

  - [x] 34.3 Implement structured data
    - Add JSON-LD for vehicle listings
    - Add organization schema
    - Add breadcrumb schema
    - _Requirements: 25.4_

  - [x] 34.4 Generate sitemap and robots.txt
    - Create `sitemap.xml` with all pages
    - Create `robots.txt` with crawl rules
    - _Requirements: 25.5, 25.6_

  - [x] 34.5 Add canonical URLs
    - Implement canonical tags for all pages
    - Prevent duplicate content issues
    - _Requirements: 25.7_

  - [ ]\* 34.6 Write SEO tests
    - Test metadata generation
    - Test structured data validity
    - Test sitemap generation
    - _Requirements: 25.1-25.9_

- [x] 35. Security hardening
  - [x] 35.1 Implement rate limiting
    - Add rate limiting for auth endpoints (5 attempts per 15 min)
    - Add rate limiting for booking creation (3 per hour)
    - Add rate limiting for email sending (10 per hour)
    - Return 429 status with retry-after header
    - _Requirements: 53.1, 53.2, 53.3, 53.4_

  - [x] 35.2 Implement XSS sanitization
    - Sanitize user-generated content (reviews, support tickets)
    - Use DOMPurify or similar library
    - Validate and escape all user inputs
    - _Requirements: 26.6_

  - [x] 35.3 Implement CSRF protection
    - Enable CSRF protection for Server Actions
    - Validate request origins
    - _Requirements: 26.9_

  - [x] 35.4 Add security headers
    - Configure Content-Security-Policy
    - Add X-Frame-Options
    - Add X-Content-Type-Options
    - _Requirements: 26.7_

  - [x] 35.5 Implement input validation
    - Validate all inputs with Zod schemas
    - Sanitize SQL inputs (handled by Supabase)
    - Validate file uploads
    - _Requirements: 26.5_

  - [ ]\* 35.6 Write property test for XSS sanitization
    - **Property 31: XSS Sanitization**
    - **Validates: Requirements 26.6**
    - Test that XSS payloads are sanitized

  - [ ]\* 35.7 Write property test for authentication rate limiting
    - **Property 41: Authentication Rate Limiting**
    - **Validates: Requirements 53.1**
    - Test that >5 attempts in 15 min are rejected

  - [ ]\* 35.8 Write property test for booking creation rate limiting
    - **Property 42: Booking Creation Rate Limiting**
    - **Validates: Requirements 53.2**
    - Test that >3 bookings in 1 hour are rejected

- [x] 36. Error handling and monitoring
  - [x] 36.1 Implement error boundaries
    - Create error boundary components
    - Add fallback UI for errors
    - Log errors to monitoring service
    - _Requirements: 27.4, 27.5_

  - [x] 36.2 Implement comprehensive error handling
    - Handle form validation errors
    - Handle network errors with retry
    - Handle payment errors
    - Handle database errors
    - _Requirements: 27.1, 27.2, 27.3, 27.6, 27.7, 27.8, 27.9_

  - [x] 36.3 Set up error logging
    - Log all Server Action errors
    - Log payment webhook events
    - Log authentication failures
    - Redact sensitive information from logs
    - _Requirements: 56.1, 56.2, 56.3, 56.8_

  - [x] 36.4 Implement monitoring
    - Set up error tracking service integration
    - Monitor API response times
    - Set up alerts for critical errors
    - _Requirements: 56.4, 56.5, 56.6_

  - [ ]\* 36.5 Write error handling tests
    - Test error boundary behavior
    - Test error message display
    - Test retry mechanisms
    - _Requirements: 27.1-27.9_

- [x] 37. Accessibility compliance
  - [x] 37.1 Implement semantic HTML
    - Use proper heading hierarchy
    - Use semantic elements (nav, main, article, etc.)
    - _Requirements: 29.1, 25.8_

  - [x] 37.2 Add ARIA labels and attributes
    - Add aria-label for icon buttons
    - Add aria-describedby for form fields
    - Add aria-live for dynamic content
    - _Requirements: 29.4_

  - [x] 37.3 Ensure keyboard navigation
    - Test all interactive elements with keyboard
    - Add visible focus indicators
    - Implement skip-to-content links
    - _Requirements: 29.3, 29.5, 29.7_

  - [x] 37.4 Add alt text for images
    - Add descriptive alt text for all images
    - Use empty alt for decorative images
    - _Requirements: 29.2_

  - [x] 37.5 Ensure color contrast
    - Verify WCAG AA contrast ratios
    - Test in both light and dark modes
    - _Requirements: 29.6, 28.6_

  - [x] 37.6 Associate form labels
    - Ensure all inputs have associated labels
    - Use proper label/input relationships
    - _Requirements: 29.8_

  - [x]\* 37.7 Write accessibility tests
    - Test keyboard navigation
    - Test screen reader compatibility
    - Test color contrast
    - _Requirements: 29.1-29.9_

- [x] 38. Checkpoint - Verify SEO, security, and accessibility
  - Ensure all tests pass, ask the user if questions arise.

- [x] 39. Testing - Property-based tests
  - [x] 39.1 Set up property-based testing framework
    - Install `fast-check` library
    - Configure Vitest for property tests
    - Create test utilities and generators
    - _Requirements: 54.1_

  - [x]\* 39.2 Write property test for session persistence
    - **Property 4: Session Persistence**
    - **Validates: Requirements 1.10**
    - Test that session persists across navigation

  - [x]\* 39.3 Write property test for unavailable date blocking
    - **Property 7: Unavailable Date Blocking**
    - **Validates: Requirements 5.2, 35.4**
    - Test that booked dates are blocked in calendar

  - [x]\* 39.4 Write property test for chauffeur request storage
    - **Property 23: Chauffeur Request Storage**
    - **Validates: Requirements 11.3**
    - Test that chauffeur flag is stored correctly

  - [x]\* 39.5 Write property test for rental days calculation
    - **Property 34: Rental Days Calculation**
    - **Validates: Requirements 35.6**
    - Test that rental days = end date - start date

  - [x]\* 39.6 Write property test for cancellation refund calculation
    - **Property 37: Cancellation Refund Calculation**
    - **Validates: Requirements 47.4, 47.5, 47.6**
    - Test refund calculation based on timing

  - [x]\* 39.7 Write property test for loyalty points refund on cancellation
    - **Property 38: Loyalty Points Refund on Cancellation**
    - **Validates: Requirements 47.9**
    - Test that redeemed points are refunded

- [ ] 40. Testing - Integration tests
  - [ ] 40.1 Write integration tests for authentication flow
    - Test complete sign up flow
    - Test login with email/password
    - Test OAuth flow
    - Test session management
    - _Requirements: 54.2_

  - [ ] 40.2 Write integration tests for booking flow
    - Test complete booking creation
    - Test payment processing
    - Test booking confirmation
    - Test loyalty points award
    - _Requirements: 54.2_

  - [ ] 40.3 Write integration tests for Server Actions
    - Test vehicle CRUD operations
    - Test booking operations
    - Test review submission
    - Test loyalty operations
    - _Requirements: 54.2_

  - [ ] 40.4 Write integration tests for RLS policies
    - Test customer can only access own data
    - Test admin can access all data
    - Test public can view available vehicles
    - _Requirements: 54.7_

  - [ ]\* 40.5 Run integration test suite
    - Ensure all integration tests pass
    - Achieve minimum 70% code coverage
    - _Requirements: 54.4, 54.5_

- [ ] 41. Testing - End-to-end tests
  - [ ] 41.1 Set up E2E testing framework
    - Install Playwright or Cypress
    - Configure test environment
    - Create test utilities
    - _Requirements: 54.3_

  - [ ]\* 41.2 Write E2E test for complete booking flow
    - Test user registration
    - Test vehicle browsing and filtering
    - Test booking wizard completion
    - Test payment flow
    - Test booking confirmation
    - _Requirements: 54.3_

  - [ ]\* 41.3 Write E2E test for admin workflow
    - Test admin login
    - Test vehicle creation
    - Test booking management
    - Test analytics viewing
    - _Requirements: 54.3_

  - [ ]\* 41.4 Write E2E test for customer dashboard
    - Test viewing bookings
    - Test GPS tracking
    - Test review submission
    - Test profile updates
    - _Requirements: 54.3_

  - [ ]\* 41.5 Run E2E test suite
    - Ensure all E2E tests pass
    - Test on multiple browsers
    - _Requirements: 54.3, 54.5_

- [ ] 42. Data seeding and demo content
  - [ ] 42.1 Create database seed script
    - Create `supabase/seed.sql`
    - Add sample vehicles with images
    - Add sample customers and admin user
    - Add sample bookings and reviews
    - Add sample seasonal pricing
    - Add sample drivers
    - _Requirements: 55.1_

  - [ ] 42.2 Create image assets
    - Add luxury vehicle images to public folder
    - Add hero section images/videos
    - Add brand logos
    - Optimize all images
    - _Requirements: 2.1, 4.1_

  - [ ] 42.3 Test with seed data
    - Run seed script
    - Verify all features work with sample data
    - Test real-time updates
    - _Requirements: 55.1_

- [ ] 43. Deployment preparation
  - [ ] 43.1 Configure environment variables for production
    - Set up production Supabase project
    - Configure payment provider keys
    - Configure SMTP settings
    - Configure SMS provider keys
    - Configure Google Maps API key
    - _Requirements: 31.1-31.12, 55.5_

  - [ ] 43.2 Set up Vercel deployment
    - Connect GitHub repository to Vercel
    - Configure environment variables in Vercel
    - Set up preview deployments for PRs
    - Configure production deployment
    - _Requirements: 55.1, 55.2, 55.3_

  - [ ] 43.3 Run production build checks
    - Test production build locally
    - Fix any build errors
    - Verify all environment variables are set
    - _Requirements: 55.4, 31.12_

  - [ ] 43.4 Set up database migrations strategy
    - Document migration process
    - Test migrations on staging
    - Plan rollback strategy
    - _Requirements: 55.7, 55.8_

  - [ ] 43.5 Configure monitoring and logging
    - Set up error tracking service
    - Configure log aggregation
    - Set up uptime monitoring
    - Configure alerts
    - _Requirements: 56.1-56.7_

  - [ ]\* 43.6 Run deployment checklist
    - Verify all tests pass
    - Verify performance metrics
    - Verify security headers
    - Verify SEO metadata
    - _Requirements: 55.1-55.8_

- [ ] 44. Final checkpoint - Pre-launch verification
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 45. Documentation and handoff
  - [ ] 45.1 Create README.md
    - Document project overview
    - Add setup instructions
    - List all environment variables
    - Document development workflow
    - _Requirements: 55.8_

  - [ ] 45.2 Document API and Server Actions
    - Document all Server Actions with parameters
    - Document webhook endpoints
    - Document authentication flow
    - _Requirements: 55.8_

  - [ ] 45.3 Create deployment guide
    - Document deployment process
    - Document environment setup
    - Document database migration process
    - Document rollback procedures
    - _Requirements: 55.8_

  - [ ] 45.4 Create user guides
    - Create customer user guide
    - Create admin user guide
    - Document key features and workflows
    - _Requirements: 55.8_

  - [ ] 45.5 Document backup and recovery
    - Document backup policy
    - Document recovery procedures
    - Document data retention
    - _Requirements: 52.1-52.6_

  - [ ] 45.6 Create maintenance runbook
    - Document common issues and solutions
    - Document monitoring and alerts
    - Document support escalation
    - _Requirements: 56.1-56.8_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation throughout implementation
- Property tests validate universal correctness properties from the design document
- Unit and integration tests validate specific examples and edge cases
- The implementation follows an incremental approach where each task builds on previous work
- All context documents (requirements, design) are available during implementation

## Implementation Guidelines

1. **Incremental Development**: Complete tasks in order, as later tasks depend on earlier ones
2. **Testing Strategy**: Run tests after each major section to catch issues early
3. **Code Quality**: Follow TypeScript strict mode, use proper error handling, maintain type safety
4. **Security First**: Implement RLS policies, input validation, and rate limiting from the start
5. **Performance**: Optimize images, implement caching, use Server Components where possible
6. **Accessibility**: Ensure WCAG AA compliance throughout development
7. **Documentation**: Document complex logic and API contracts as you build

## Technology Decisions

- **Next.js 15**: Latest features including Server Actions and improved App Router
- **Supabase**: Cost-effective backend with built-in auth, realtime, and storage
- **Nodemailer**: Free email solution using SMTP (Gmail or custom)
- **Termii/Africa's Talking**: Cost-effective SMS for Nigerian market
- **Chart.js/Tremor**: Free, open-source charting libraries
- **Swiper**: Lightweight, performant carousel solution
- **shadcn/ui**: Customizable, accessible component library
- **Zustand**: Lightweight state management
- **TanStack Query**: Powerful server state management with caching

## Success Criteria

- All non-optional tasks completed
- All property tests passing (validates 42 correctness properties)
- Integration tests passing with >70% coverage
- E2E tests passing for critical user flows
- Lighthouse performance score >90
- WCAG AA accessibility compliance
- All 60 requirements implemented and validated
- Production deployment successful
- Documentation complete
