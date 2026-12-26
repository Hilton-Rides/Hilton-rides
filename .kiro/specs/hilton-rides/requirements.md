# Requirements Document

## Introduction

Hilton-Rides is a premium luxury car rental web platform exclusively for Transcorp Hilton Hotel Abuja guests and business service users. The platform provides a cinematic, elegant booking experience with real-time availability, live GPS tracking, integrated payments, and a comprehensive loyalty program. The system emphasizes luxury aesthetics with glassmorphism design, black/gold/cream color palette, and seamless user experience across customer-facing and administrative interfaces.

The platform is built with cost-effective, open-source technologies that deliver premium functionality without expensive licensing fees, making it sustainable for long-term operation while maintaining high performance and user experience standards.

## Glossary

- **Platform**: The Hilton-Rides web application system
- **Customer**: A registered user who books vehicles through the Platform
- **Guest**: A Transcorp Hilton Hotel Abuja guest or business service user
- **Admin**: A Platform user with administrative privileges
- **Booking**: A reservation for a vehicle with specified dates and services
- **Vehicle**: A luxury car available for rental through the Platform
- **Chauffeur**: A professional driver provided with a Vehicle rental
- **Loyalty_Points**: Reward points earned by Customers based on spending
- **Availability_Calendar**: Real-time calendar showing Vehicle booking status
- **Payment_Provider**: Third-party payment processor (Paystack or Flutterwave)
- **Supabase**: Backend-as-a-service providing database, authentication, and real-time features
- **Server_Action**: Next.js server-side function for data mutations
- **RLS_Policy**: Row Level Security policy in Supabase database
- **Webhook**: HTTP callback for payment confirmation events
- **GPS_Tracker**: Real-time location tracking system for active rentals
- **Review**: Customer feedback and rating for a completed Booking
- **Extras**: Additional services like child seats, insurance, or premium extra amenities
- **Concierge**: WhatsApp-based customer support service
- **Dashboard**: User interface for managing Bookings and account information
- **Admin_Panel**: Administrative interface for Platform management
- **Seasonal_Pricing**: Dynamic pricing based on demand periods and date ranges

## Requirements

### Requirement 1: User Authentication and Authorization

**User Story:** As a Guest, I want to securely register and log in to the Platform, so that I can access personalized booking features and manage my account.

#### Acceptance Criteria

1. THE Platform SHALL provide email/password authentication via Supabase Auth
2. THE Platform SHALL provide phone number authentication with OTP verification via Supabase Auth
3. THE Platform SHALL provide Google OAuth authentication via Supabase Auth
4. WHEN a new user completes registration, THE Platform SHALL initiate an onboarding flow
5. WHEN a user logs in successfully, THE Platform SHALL create a session using Supabase SSR
6. THE Platform SHALL store user role information in the Supabase profile table
7. WHEN a user accesses an admin route, THE Platform SHALL verify the user has admin role privileges
8. THE Platform SHALL implement middleware to protect authenticated routes
9. WHEN authentication fails, THE Platform SHALL display a descriptive error message via Sonner toast
10. THE Platform SHALL maintain session state across page navigations using Supabase auth helpers

### Requirement 2: Homepage Presentation

**User Story:** As a Guest, I want to view an elegant homepage showcasing the luxury car rental service, so that I understand the value proposition of all vehicles and can navigate to booking.

#### Acceptance Criteria

1. THE Platform SHALL display a full-screen hero section with luxury video or parallax imagery
2. THE Platform SHALL display a Featured Cars carousel using Swiper or native CSS scroll-snap
3. THE Platform SHALL display Why Choose Us benefits in glassmorphism card components
4. THE Platform SHALL display a How It Works timeline with booking steps
5. THE Platform SHALL display customer testimonials with ratings
6. THE Platform SHALL display a prominent call-to-action button for booking
7. THE Platform SHALL display a footer with legal links and contact information
8. THE Platform SHALL display a floating WhatsApp concierge button
9. THE Platform SHALL implement smooth scrolling using CSS scroll-behavior or lightweight library
10. THE Platform SHALL implement Framer Motion animations for section transitions
11. THE Platform SHALL apply the black/gold/cream color palette (#000000, #D4AF37, #F5F0E1)
12. THE Platform SHALL use glassmorphism styling for card components

### Requirement 3: Vehicle Listing and Filtering

**User Story:** As a Customer, I want to browse and filter available vehicles, so that I can find a car that meets my specific needs.

#### Acceptance Criteria

1. THE Platform SHALL display vehicles in a responsive masonry or infinite scroll grid
2. THE Platform SHALL provide filters for vehicle brand
3. THE Platform SHALL provide filters for vehicle type (sedan, SUV, limousine)
4. THE Platform SHALL provide a price range slider filter
5. THE Platform SHALL provide filters for passenger capacity
6. THE Platform SHALL provide filters for transmission type
7. WHEN a filter is applied, THE Platform SHALL update the vehicle list without page reload
8. THE Platform SHALL display real-time availability badges on each vehicle card
9. THE Platform SHALL subscribe to Supabase Realtime for availability updates
10. THE Platform SHALL display vehicle thumbnail images optimized with Next.js Image
11. THE Platform SHALL display vehicle name, price per day, and key specifications on each card
12. WHEN a Customer clicks a vehicle card, THE Platform SHALL navigate to the vehicle details page

### Requirement 4: Vehicle Details Display

**User Story:** As a Customer, I want to view comprehensive details about a specific vehicle, so that I can make an informed rental decision.

#### Acceptance Criteria

1. THE Platform SHALL display a vehicle image gallery using Swiper or native CSS scroll-snap
2. WHEN a Customer clicks a gallery image, THE Platform SHALL open a lightbox view using yet-another-react-lightbox
3. THE Platform SHALL display a specifications table with vehicle details
4. THE Platform SHALL display an Availability_Calendar showing booked and available dates
5. THE Platform SHALL fetch blocked dates from Supabase in real-time
6. THE Platform SHALL display a placeholder for interactive 3D vehicle viewer
7. THE Platform SHALL display a sticky "Reserve Now" button with price preview
8. THE Platform SHALL display vehicle description and features
9. THE Platform SHALL display aggregated customer reviews and ratings
10. WHEN availability data changes, THE Platform SHALL update the calendar via Supabase Realtime
11. THE Platform SHALL upload and retrieve vehicle images from Supabase Storage
12. THE Platform SHALL display vehicle brand, model, year, and category

### Requirement 5: Multi-Step Booking Process

**User Story:** As a Customer, I want to complete a booking through a guided multi-step process, so that I can reserve a vehicle with all necessary details and services.

#### Acceptance Criteria

1. THE Platform SHALL implement a 5-step booking wizard
2. WHEN Step 1 is displayed, THE Platform SHALL show date selection with unavailable dates blocked
3. WHEN Step 1 is displayed, THE Platform SHALL provide a chauffeur request toggle
4. WHEN Step 2 is displayed, THE Platform SHALL show available Extras (child seat, insurance, premium services)
5. WHEN Step 3 is displayed, THE Platform SHALL show booking review with itemized pricing
6. WHEN Step 3 is displayed, THE Platform SHALL apply Loyalty_Points discount automatically if available
7. WHEN Step 3 is displayed, THE Platform SHALL animate the price counter using Framer Motion
8. WHEN Step 4 is displayed, THE Platform SHALL collect Guest information (room number, flight details)
9. WHEN Step 5 is displayed, THE Platform SHALL show payment options (Paystack, Flutterwave)
10. THE Platform SHALL validate each step using React Hook Form and Zod schemas
11. THE Platform SHALL persist booking progress in Zustand state
12. WHEN a Customer navigates between steps, THE Platform SHALL preserve entered data
13. WHEN a Customer completes payment, THE Platform SHALL create the Booking record via Server_Action

### Requirement 6: Payment Processing

**User Story:** As a Customer, I want to securely pay for my booking using multiple payment methods, so that I can complete my reservation with my preferred payment provider.

#### Acceptance Criteria

1. THE Platform SHALL integrate Paystack as the primary Payment_Provider
2. THE Platform SHALL integrate Flutterwave as a secondary Payment_Provider
3. (Removed: fallback payment provider)
4. WHEN a Customer initiates payment, THE Platform SHALL process the transaction via Server_Action
5. WHEN a payment is successful, THE Payment_Provider SHALL send a Webhook to the Platform
6. WHEN a Webhook is received, THE Platform SHALL verify the webhook signature
7. WHEN a Webhook is verified, THE Platform SHALL update the Booking status to confirmed
8. WHEN a Webhook is verified, THE Platform SHALL store the transaction record in the webhooks table
9. WHEN payment fails, THE Platform SHALL display an error message and allow retry
10. THE Platform SHALL send a booking confirmation email via Resend after successful payment
11. THE Platform SHALL send a booking confirmation SMS via Twilio after successful payment
12. THE Platform SHALL calculate and award Loyalty_Points based on booking amount (2% of spend)

### Requirement 7: Customer Dashboard

**User Story:** As a Customer, I want to access a dashboard to manage my bookings and account, so that I can track my rentals and view my loyalty status.

#### Acceptance Criteria

1. THE Platform SHALL display active Bookings with current status
2. THE Platform SHALL display upcoming Bookings with countdown timers
3. THE Platform SHALL display past Bookings with completion dates
4. WHEN a Booking is active, THE Platform SHALL display a live GPS map with vehicle location
5. WHEN GPS coordinates update, THE Platform SHALL move the map pin via Supabase Realtime
6. THE Platform SHALL display Loyalty_Points balance
7. THE Platform SHALL display Loyalty_Points transaction history
8. THE Platform SHALL display loyalty tier status
9. THE Platform SHALL provide a Review submission interface for completed Bookings
10. WHEN a Customer clicks a Booking, THE Platform SHALL display detailed booking information
11. THE Platform SHALL allow Customers to download booking receipts as PDF
12. THE Platform SHALL display upcoming booking reminders and notifications

### Requirement 8: Reviews and Ratings System

**User Story:** As a Customer, I want to submit reviews and ratings for completed rentals, so that I can share my experience and help other customers make informed decisions.

#### Acceptance Criteria

1. WHEN a Booking is completed, THE Platform SHALL display a Review submission modal
2. THE Platform SHALL allow Customers to submit a star rating (1-5 stars)
3. THE Platform SHALL allow Customers to submit written comments
4. WHEN a Review is submitted, THE Platform SHALL store it in the reviews table via Server_Action
5. THE Platform SHALL display aggregated star ratings on vehicle detail pages
6. THE Platform SHALL display individual Review comments on vehicle detail pages
7. THE Platform SHALL calculate average rating across all Reviews for each Vehicle
8. THE Platform SHALL display Review submission date and Customer name
9. THE Platform SHALL validate Review content using Zod schema
10. THE Platform SHALL prevent duplicate Reviews for the same Booking

### Requirement 9: Loyalty Program

**User Story:** As a Customer, I want to earn and redeem loyalty points, so that I receive rewards for repeat bookings.

#### Acceptance Criteria

1. WHEN a Booking payment is confirmed, THE Platform SHALL award Loyalty_Points equal to 2% of the booking amount
2. THE Platform SHALL store Loyalty_Points balance in the Customer profile
3. WHEN a Customer has sufficient Loyalty_Points, THE Platform SHALL automatically apply discount at checkout
4. THE Platform SHALL implement simple loyalty tiers based on points accumulated
5. THE Platform SHALL display tier benefits on the Dashboard
6. THE Platform SHALL record all Loyalty_Points transactions with timestamps
7. THE Platform SHALL display points earned and redeemed for each Booking
8. THE Platform SHALL prevent negative Loyalty_Points balances

### Requirement 10: WhatsApp Concierge Integration

**User Story:** As a Customer, I want to contact concierge support via WhatsApp, so that I can get immediate assistance with my booking or inquiries.

#### Acceptance Criteria

1. THE Platform SHALL display a floating WhatsApp button on all pages
2. WHEN a Customer clicks the WhatsApp button, THE Platform SHALL open WhatsApp with pre-filled message
3. THE Platform SHALL configure WhatsApp Business API for automated confirmations
4. THE Platform SHALL configure WhatsApp Business API for booking reminders
5. THE Platform SHALL include booking reference number in WhatsApp messages
6. THE Platform SHALL provide a stub implementation for WhatsApp Business API integration

### Requirement 11: Chauffeur Service Request

**User Story:** As a Customer, I want to request a professional chauffeur with my vehicle rental, so that I can have a driven experience.

#### Acceptance Criteria

1. WHEN selecting booking dates, THE Platform SHALL provide a chauffeur request toggle
2. WHEN chauffeur service is selected, THE Platform SHALL add chauffeur fee to the total price
3. THE Platform SHALL store chauffeur request status in the Booking record
4. THE Platform SHALL display chauffeur information in booking confirmation
5. WHEN a Booking with chauffeur is confirmed, THE Platform SHALL notify the assigned driver via SMS
6. THE Platform SHALL allow Admin to assign specific drivers to chauffeur requests

### Requirement 12: Admin Vehicle Management

**User Story:** As an Admin, I want to manage the vehicle inventory, so that I can add, update, or remove vehicles from the Platform.

#### Acceptance Criteria

1. WHEN accessing /admin/vehicles, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display a vehicles table with TanStack Table v8
3. THE Platform SHALL provide create, read, update, and delete operations for Vehicles
4. WHEN creating or updating a Vehicle, THE Platform SHALL allow multi-image upload to Supabase Storage
5. THE Platform SHALL validate Vehicle data using Zod schema
6. THE Platform SHALL allow Admin to set a Vehicle as featured
7. THE Platform SHALL allow Admin to set Vehicle availability status
8. THE Platform SHALL display Vehicle specifications fields (brand, model, year, type, passengers, transmission, price)
9. WHEN a Vehicle is deleted, THE Platform SHALL remove associated images from Supabase Storage
10. THE Platform SHALL apply glassmorphism styling to the Admin_Panel interface
11. THE Platform SHALL implement RLS_Policy to restrict Vehicle modifications to Admin users

### Requirement 13: Admin Booking Management

**User Story:** As an Admin, I want to manage all bookings, so that I can approve, modify, or cancel reservations as needed.

#### Acceptance Criteria

1. WHEN accessing /admin/bookings, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display a bookings table with TanStack Table v8
3. THE Platform SHALL provide filtering by status, date range, and Customer
4. THE Platform SHALL provide sorting by date, amount, and status
5. THE Platform SHALL allow Admin to approve pending Bookings
6. THE Platform SHALL allow Admin to cancel Bookings with reason
7. WHEN a Booking is cancelled, THE Platform SHALL send cancellation notification via email and SMS
8. THE Platform SHALL display Customer information, Vehicle details, and payment status for each Booking
9. THE Platform SHALL allow Admin to assign drivers to chauffeur requests
10. THE Platform SHALL implement RLS_Policy to allow Admin full access to all Bookings

### Requirement 14: Admin Analytics Dashboard

**User Story:** As an Admin, I want to view analytics and reports, so that I can monitor business performance and make data-driven decisions.

#### Acceptance Criteria

1. WHEN accessing /admin/analytics, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display revenue trend chart using Chart.js or Tremor
3. THE Platform SHALL display vehicle occupancy heatmap using Chart.js or Tremor
4. THE Platform SHALL display top performing vehicles by booking count
5. THE Platform SHALL display monthly statistics (total bookings, revenue, new customers)
6. THE Platform SHALL calculate metrics from Supabase database queries
7. THE Platform SHALL provide date range filters for analytics data
8. THE Platform SHALL display year-over-year comparison metrics
9. THE Platform SHALL display average booking value and customer lifetime value
10. THE Platform SHALL refresh analytics data using TanStack Query with appropriate cache time

### Requirement 15: Admin Customer Management

**User Story:** As an Admin, I want to manage customer accounts, so that I can view customer information and handle account-related issues.

#### Acceptance Criteria

1. WHEN accessing /admin/customers, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display a customers table with TanStack Table v8
3. THE Platform SHALL display Customer profile information (name, email, phone, registration date)
4. THE Platform SHALL display Customer booking history
5. THE Platform SHALL display Customer Loyalty_Points balance
6. THE Platform SHALL allow Admin to search customers by name, email, or phone
7. THE Platform SHALL allow Admin to view detailed Customer profiles
8. THE Platform SHALL implement RLS_Policy to allow Admin read access to all Customer profiles

### Requirement 16: Admin Driver Management

**User Story:** As an Admin, I want to manage driver profiles, so that I can assign qualified chauffeurs to bookings.

#### Acceptance Criteria

1. WHEN accessing /admin/drivers, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display a drivers table with TanStack Table v8
3. THE Platform SHALL provide create, read, update, and delete operations for driver profiles
4. THE Platform SHALL store driver information (name, phone, license number, availability status)
5. THE Platform SHALL display driver assignment history
6. THE Platform SHALL allow Admin to set driver availability status
7. THE Platform SHALL validate driver data using Zod schema

### Requirement 17: Admin Seasonal Pricing Management

**User Story:** As an Admin, I want to manage seasonal pricing and special rates, so that I can adjust vehicle prices based on demand periods without complex discount systems.

#### Acceptance Criteria

1. WHEN accessing /admin/pricing, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL allow Admin to set base price multipliers for peak seasons (e.g., holidays, weekends)
3. THE Platform SHALL allow Admin to define date ranges for seasonal pricing periods
4. THE Platform SHALL store seasonal pricing rules (start date, end date, multiplier percentage)
5. WHEN a Customer views vehicle pricing, THE Platform SHALL automatically apply active seasonal rates
6. THE Platform SHALL display seasonal pricing information on vehicle detail pages
7. THE Platform SHALL allow Admin to enable or disable seasonal pricing rules
8. THE Platform SHALL validate seasonal pricing data using Zod schema
9. THE Platform SHALL prevent overlapping seasonal pricing periods for clarity

### Requirement 18: Admin Support Tickets System

**User Story:** As an Admin, I want to manage customer support tickets, so that I can track and resolve customer issues.

#### Acceptance Criteria

1. WHEN accessing /admin/support, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display a support tickets table with TanStack Table v8
3. THE Platform SHALL allow Customers to submit support tickets from Dashboard
4. THE Platform SHALL store ticket information (subject, description, status, priority, Customer)
5. THE Platform SHALL allow Admin to update ticket status (open, in progress, resolved, closed)
6. THE Platform SHALL allow Admin to add internal notes to tickets
7. WHEN a ticket status changes, THE Platform SHALL notify the Customer via email
8. THE Platform SHALL provide filtering by status and priority

### Requirement 19: Real-Time Availability System

**User Story:** As a Customer, I want to see real-time vehicle availability, so that I can book only vehicles that are actually available for my dates.

#### Acceptance Criteria

1. THE Platform SHALL subscribe to Supabase Realtime channels for booking updates
2. WHEN a Booking is created, THE Platform SHALL broadcast availability change via Supabase Realtime
3. WHEN a Booking is cancelled, THE Platform SHALL broadcast availability change via Supabase Realtime
4. WHEN availability changes, THE Platform SHALL update the Availability_Calendar without page reload
5. WHEN availability changes, THE Platform SHALL update vehicle listing badges without page reload
6. THE Platform SHALL query existing Bookings to determine blocked dates
7. THE Platform SHALL prevent double-booking of the same Vehicle for overlapping dates
8. THE Platform SHALL implement database constraints to enforce booking date integrity

### Requirement 20: Live GPS Tracking

**User Story:** As a Customer, I want to track my rented vehicle in real-time, so that I know the current location during active rentals.

#### Acceptance Criteria

1. WHEN a Booking is active, THE Platform SHALL display a Google Maps component on the Dashboard
2. THE GPS_Tracker SHALL send location coordinates to Supabase database at regular intervals
3. THE Platform SHALL subscribe to GPS coordinate updates via Supabase Realtime
4. WHEN GPS coordinates update, THE Platform SHALL move the vehicle marker on the map
5. THE Platform SHALL display the last update timestamp for GPS location
6. THE Platform SHALL center the map on the current vehicle location
7. THE Platform SHALL display the pickup location (Transcorp Hilton Hotel Abuja) as a marker
8. THE Platform SHALL integrate @react-google-maps/api for map rendering
9. IF GPS data is unavailable, THEN THE Platform SHALL display a message indicating tracking is temporarily unavailable

### Requirement 21: Email Notification System

**User Story:** As a Customer, I want to receive email notifications for booking events, so that I stay informed about my reservations.

#### Acceptance Criteria

1. WHEN a Booking is confirmed, THE Platform SHALL send a confirmation email via Nodemailer with SMTP
2. WHEN a Booking is cancelled, THE Platform SHALL send a cancellation email via Nodemailer
3. WHEN a Booking is 24 hours away, THE Platform SHALL send a reminder email via Nodemailer
4. WHEN a Booking is completed, THE Platform SHALL send a thank you email with Review request via Nodemailer
5. THE Platform SHALL use React Email for branded email templates with luxury styling
6. THE Platform SHALL include booking details (reference number, dates, Vehicle, total amount) in emails
7. THE Platform SHALL include a link to view booking details in the Dashboard
8. IF email delivery fails, THEN THE Platform SHALL log the error and retry once
9. THE Platform SHALL support multiple SMTP providers (Gmail, SendGrid free tier, or custom SMTP)

### Requirement 22: SMS Notification System

**User Story:** As a Customer, I want to receive SMS notifications for critical booking events, so that I receive timely updates on my mobile device.

#### Acceptance Criteria

1. WHEN a Booking is confirmed, THE Platform SHALL send a confirmation SMS via Termii or Africa's Talking
2. WHEN a Booking is 2 hours away, THE Platform SHALL send a reminder SMS via Termii or Africa's Talking
3. WHEN a chauffeur is assigned, THE Platform SHALL send driver details via SMS
4. THE Platform SHALL include booking reference number in SMS messages
5. THE Platform SHALL implement SMS sending via Server_Action
6. IF SMS delivery fails, THEN THE Platform SHALL log the error for Admin review
7. THE Platform SHALL use cost-effective African SMS providers optimized for Nigerian market

### Requirement 23: Responsive Design and Mobile Experience

**User Story:** As a Customer, I want to access the Platform on any device, so that I can book vehicles from my phone, tablet, or desktop.

#### Acceptance Criteria

1. THE Platform SHALL implement mobile-first responsive design using Tailwind CSS v4
2. THE Platform SHALL display optimized layouts for mobile (< 768px), tablet (768px-1024px), and desktop (> 1024px)
3. THE Platform SHALL use Next.js Image component for responsive image optimization
4. THE Platform SHALL implement touch-friendly controls for mobile devices
5. THE Platform SHALL maintain luxury aesthetic across all screen sizes
6. THE Platform SHALL test layouts on iOS Safari, Android Chrome, and desktop browsers
7. THE Platform SHALL implement responsive navigation with mobile hamburger menu
8. THE Platform SHALL ensure form inputs are appropriately sized for mobile interaction

### Requirement 24: Performance Optimization

**User Story:** As a Customer, I want the Platform to load quickly and respond smoothly, so that I have a seamless booking experience.

#### Acceptance Criteria

1. THE Platform SHALL achieve a Lighthouse performance score above 90
2. THE Platform SHALL implement Next.js Image optimization for all images
3. THE Platform SHALL use React Server Components for initial page loads
4. THE Platform SHALL implement skeleton loading states for async content
5. THE Platform SHALL lazy load below-the-fold content using React.lazy or next/dynamic
6. THE Platform SHALL implement TanStack Query caching with appropriate stale times
7. THE Platform SHALL minimize JavaScript bundle size through code splitting
8. THE Platform SHALL implement font optimization using next/font
9. THE Platform SHALL compress images stored in Supabase Storage
10. THE Platform SHALL implement proper cache headers for static assets

### Requirement 25: SEO and Metadata

**User Story:** As a business stakeholder, I want the Platform to be discoverable in search engines, so that we attract organic traffic from potential customers.

#### Acceptance Criteria

1. THE Platform SHALL implement Next.js Metadata API for all pages
2. THE Platform SHALL generate unique page titles and descriptions for each Vehicle
3. THE Platform SHALL generate Open Graph images for social media sharing
4. THE Platform SHALL implement structured data (JSON-LD) for Vehicle listings
5. THE Platform SHALL generate a sitemap.xml file
6. THE Platform SHALL generate a robots.txt file
7. THE Platform SHALL implement canonical URLs for all pages
8. THE Platform SHALL use semantic HTML elements for accessibility and SEO
9. THE Platform SHALL optimize meta descriptions to include relevant keywords

### Requirement 26: Security and Data Protection

**User Story:** As a Customer, I want my personal and payment information to be secure, so that I can trust the Platform with my data.

#### Acceptance Criteria

1. THE Platform SHALL implement Row Level Security policies on all Supabase tables
2. THE Platform SHALL restrict Customer access to only their own Bookings via RLS_Policy
3. THE Platform SHALL restrict Admin access to authorized users via RLS_Policy
4. THE Platform SHALL implement Next.js middleware to protect admin routes
5. THE Platform SHALL validate all user inputs using Zod schemas
6. THE Platform SHALL sanitize user-generated content to prevent XSS attacks
7. THE Platform SHALL use HTTPS for all communications
8. THE Platform SHALL store payment information only with Payment_Provider (no local storage)
9. THE Platform SHALL implement CSRF protection for Server_Actions
10. THE Platform SHALL log security events (failed login attempts, unauthorized access)
11. THE Platform SHALL implement rate limiting for authentication endpoints
12. THE Platform SHALL encrypt sensitive data at rest in Supabase

### Requirement 27: Error Handling and User Feedback

**User Story:** As a Customer, I want clear feedback when errors occur, so that I understand what went wrong and how to proceed.

#### Acceptance Criteria

1. WHEN a form validation error occurs, THE Platform SHALL display field-specific error messages
2. WHEN a server error occurs, THE Platform SHALL display a user-friendly error message via Sonner toast
3. WHEN a network error occurs, THE Platform SHALL display a retry option
4. THE Platform SHALL implement error boundaries for React component errors
5. THE Platform SHALL log errors to a monitoring service for Admin review
6. WHEN a payment fails, THE Platform SHALL display the specific failure reason
7. THE Platform SHALL provide fallback UI for failed image loads
8. THE Platform SHALL display loading states during async operations
9. IF a Booking cannot be completed, THEN THE Platform SHALL preserve form data for retry

### Requirement 28: Dark Mode and Theme Support

**User Story:** As a Customer, I want to toggle between light and dark modes, so that I can use the Platform comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Platform SHALL implement dark mode using next-themes
2. THE Platform SHALL apply gold accent color (#D4AF37) in both light and dark modes
3. THE Platform SHALL persist theme preference in local storage
4. THE Platform SHALL provide a theme toggle button in the navigation
5. WHEN theme changes, THE Platform SHALL transition smoothly using CSS transitions
6. THE Platform SHALL ensure text contrast meets WCAG AA standards in both modes
7. THE Platform SHALL apply appropriate glassmorphism effects in dark mode

### Requirement 29: Accessibility Compliance

**User Story:** As a Customer with disabilities, I want the Platform to be accessible, so that I can use all features regardless of my abilities.

#### Acceptance Criteria

1. THE Platform SHALL implement semantic HTML elements
2. THE Platform SHALL provide alt text for all images
3. THE Platform SHALL ensure keyboard navigation works for all interactive elements
4. THE Platform SHALL implement ARIA labels for screen readers
5. THE Platform SHALL maintain focus indicators for keyboard navigation
6. THE Platform SHALL ensure color contrast meets WCAG AA standards
7. THE Platform SHALL provide skip-to-content links
8. THE Platform SHALL ensure form labels are properly associated with inputs
9. THE Platform SHALL test with screen readers (NVDA, JAWS, VoiceOver)

### Requirement 30: Database Schema and Relationships

**User Story:** As a developer, I want a well-structured database schema, so that data integrity is maintained and queries are efficient.

#### Acceptance Criteria

1. THE Platform SHALL implement a profiles table with user information and role
2. THE Platform SHALL implement a vehicles table with specifications and pricing
3. THE Platform SHALL implement a bookings table with foreign keys to profiles and vehicles
4. THE Platform SHALL implement a reviews table with foreign keys to profiles and bookings
5. THE Platform SHALL implement a loyalty_transactions table for points history
6. THE Platform SHALL implement a seasonal_pricing table with date ranges and multipliers
7. THE Platform SHALL implement a webhooks table for payment event logging
8. THE Platform SHALL implement a drivers table for chauffeur information
9. THE Platform SHALL implement a support_tickets table for customer support
10. THE Platform SHALL implement a gps_locations table for real-time tracking
11. THE Platform SHALL define foreign key relationships with appropriate cascade rules
12. THE Platform SHALL implement database indexes on frequently queried columns
13. THE Platform SHALL implement check constraints for data validation (e.g., rating between 1-5)
14. THE Platform SHALL implement unique constraints where appropriate

### Requirement 31: Environment Configuration

**User Story:** As a developer, I want clear environment configuration, so that I can set up the Platform in different environments.

#### Acceptance Criteria

1. THE Platform SHALL provide a .env.example file with all required variables
2. THE Platform SHALL require NEXT_PUBLIC_SUPABASE_URL environment variable
3. THE Platform SHALL require NEXT_PUBLIC_SUPABASE_ANON_KEY environment variable
4. THE Platform SHALL require SUPABASE_SERVICE_ROLE_KEY environment variable
5. THE Platform SHALL require PAYSTACK_SECRET_KEY environment variable
6. THE Platform SHALL require FLUTTERWAVE_SECRET_KEY environment variable
7. (Removed: fallback payment provider environment variable)
8. THE Platform SHALL require SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD for email
9. THE Platform SHALL require TERMII_API_KEY or AFRICAS_TALKING_API_KEY for SMS
10. THE Platform SHALL require NEXT_PUBLIC_GOOGLE_MAPS_API_KEY environment variable
11. THE Platform SHALL require NEXT_PUBLIC_SITE_URL environment variable
12. THE Platform SHALL validate required environment variables at build time
13. IF required environment variables are missing, THEN THE Platform SHALL display clear error messages

### Requirement 32: TypeScript Type Safety

**User Story:** As a developer, I want comprehensive type safety, so that I catch errors at compile time and have better IDE support.

#### Acceptance Criteria

1. THE Platform SHALL enable TypeScript strict mode
2. THE Platform SHALL define types for all Supabase database tables
3. THE Platform SHALL generate Supabase types using the Supabase CLI
4. THE Platform SHALL define Zod schemas for all form inputs
5. THE Platform SHALL infer TypeScript types from Zod schemas
6. THE Platform SHALL type all Server_Actions with input and output types
7. THE Platform SHALL type all API routes with request and response types
8. THE Platform SHALL avoid using 'any' type except where absolutely necessary
9. THE Platform SHALL define shared types in a centralized types directory

### Requirement 33: Luxury UI Design System

**User Story:** As a designer, I want a consistent luxury design system, so that the Platform maintains a premium aesthetic throughout.

#### Acceptance Criteria

1. THE Platform SHALL use the color palette: black (#000000), gold (#D4AF37), cream (#F5F0E1)
2. THE Platform SHALL implement glassmorphism effects with backdrop-blur and transparency
3. THE Platform SHALL use Geist font family for typography
4. THE Platform SHALL implement subtle grain/noise texture overlays
5. THE Platform SHALL implement cinematic hover effects with smooth transitions
6. THE Platform SHALL use shadcn/ui components as the base component library
7. THE Platform SHALL customize shadcn/ui components with luxury styling
8. THE Platform SHALL implement consistent spacing using Tailwind spacing scale
9. THE Platform SHALL implement consistent border radius for cards and buttons
10. THE Platform SHALL use Framer Motion for page transitions and micro-interactions
11. THE Platform SHALL implement smooth scrolling using Lenis
12. THE Platform SHALL ensure all interactive elements have hover and focus states

### Requirement 34: Admin Navigation and Layout

**User Story:** As an Admin, I want intuitive navigation in the Admin_Panel, so that I can efficiently manage the Platform.

#### Acceptance Criteria

1. THE Platform SHALL implement a glassmorphism sidebar for admin navigation
2. THE Platform SHALL display navigation links for Vehicles, Bookings, Analytics, Customers, Drivers, Pricing, and Support
3. THE Platform SHALL highlight the active navigation item
4. THE Platform SHALL implement collapsible sidebar for mobile devices
5. THE Platform SHALL display Admin user information in the sidebar header
6. THE Platform SHALL provide a logout button in the sidebar
7. THE Platform SHALL implement breadcrumb navigation for nested admin pages
8. THE Platform SHALL maintain consistent layout across all admin pages

### Requirement 35: Booking Calendar Integration

**User Story:** As a Customer, I want to select dates using an intuitive calendar, so that I can easily choose my rental period.

#### Acceptance Criteria

1. THE Platform SHALL implement date selection using shadcn/ui Calendar component
2. THE Platform SHALL use date-fns for date manipulation and formatting
3. THE Platform SHALL disable past dates in the calendar
4. THE Platform SHALL disable dates that are already booked for the selected Vehicle
5. THE Platform SHALL highlight the selected date range
6. THE Platform SHALL calculate the number of rental days automatically
7. THE Platform SHALL update the price preview when dates change
8. THE Platform SHALL validate that end date is after start date
9. THE Platform SHALL display a minimum rental period if applicable

### Requirement 36: Image Gallery and Lightbox

**User Story:** As a Customer, I want to view vehicle images in a gallery with zoom capability, so that I can examine vehicle details closely.

#### Acceptance Criteria

1. THE Platform SHALL implement image gallery using Swiper or native CSS scroll-snap
2. THE Platform SHALL display thumbnail navigation for gallery images
3. WHEN a Customer clicks a gallery image, THE Platform SHALL open a lightbox view using yet-another-react-lightbox
4. THE Platform SHALL allow navigation between images in lightbox mode
5. THE Platform SHALL allow closing lightbox with ESC key or close button
6. THE Platform SHALL implement swipe gestures for mobile gallery navigation
7. THE Platform SHALL optimize gallery images using Next.js Image component
8. THE Platform SHALL display image loading states with skeleton placeholders
   or authentication state
9. THE Platform SHALL minimize prop drilling by using appropriate state management
10. THE Platform SHALL implement optimistic updates for better user experience
11. THE Platform SHALL invalidate TanStack Query cache after mutations

### Requirement 38: Form Validation and User Input

**User Story:** As a Customer, I want immediate feedback on form inputs, so that I can correct errors before submission.

#### Acceptance Criteria

1. THE Platform SHALL use React Hook Form for form state management
2. THE Platform SHALL use Zod for schema validation
3. THE Platform SHALL display validation errors inline below form fields
4. THE Platform SHALL validate forms on blur and on submit
5. THE Platform SHALL disable submit buttons while forms are submitting
6. THE Platform SHALL display loading indicators during form submission
7. THE Platform SHALL preserve form data when validation fails
8. THE Platform SHALL implement custom error messages for common validation failures
9. THE Platform SHALL validate email format, phone number format, and required fields

### Requirement 39: Admin Data Tables

**User Story:** As an Admin, I want to view and manage data in sortable, filterable tables, so that I can efficiently process large datasets.

#### Acceptance Criteria

1. THE Platform SHALL implement data tables using TanStack Table v8
2. THE Platform SHALL provide column sorting (ascending/descending)
3. THE Platform SHALL provide column filtering with search inputs
4. THE Platform SHALL provide pagination with configurable page size
5. THE Platform SHALL display row count and current page information
6. THE Platform SHALL implement row selection for bulk actions
7. THE Platform SHALL provide export functionality for table data
8. THE Platform SHALL implement responsive table layouts for mobile devices
9. THE Platform SHALL display loading states while fetching table data
10. THE Platform SHALL implement virtual scrolling for large datasets

### Requirement 40: Notification Toast System

**User Story:** As a Customer, I want non-intrusive notifications for actions and events, so that I receive feedback without disrupting my workflow.

#### Acceptance Criteria

1. THE Platform SHALL use Sonner for toast notifications
2. THE Platform SHALL display success toasts for completed actions (booking confirmed, profile updated)
3. THE Platform SHALL display error toasts for failed actions with descriptive messages
4. THE Platform SHALL display info toasts for informational messages
5. THE Platform SHALL auto-dismiss toasts after 5 seconds
6. THE Platform SHALL allow manual dismissal of toasts
7. THE Platform SHALL position toasts in the top-right corner on desktop
8. THE Platform SHALL position toasts at the top on mobile devices
9. THE Platform SHALL limit the number of simultaneous toasts to 3

### Requirement 41: Booking Extras and Add-ons

**User Story:** As a Customer, I want to add extra services to my booking, so that I can customize my rental experience.

#### Acceptance Criteria

1. THE Platform SHALL display available Extras during the booking process
2. THE Platform SHALL provide child seat add-on with quantity selector
3. THE Platform SHALL provide insurance upgrade options
4. THE Platform SHALL provide premium services (Wi-Fi, GPS, phone charger)
5. THE Platform SHALL display the price for each Extra
6. WHEN an Extra is selected, THE Platform SHALL add its price to the booking total
7. THE Platform SHALL store selected Extras in the Booking record
8. THE Platform SHALL display selected Extras in booking confirmation
9. THE Platform SHALL validate Extra availability for the selected dates

### Requirement 42: Booking Confirmation and Receipt

**User Story:** As a Customer, I want to receive a detailed booking confirmation, so that I have a record of my reservation.

#### Acceptance Criteria

1. WHEN a Booking is confirmed, THE Platform SHALL display a confirmation page with booking details
2. THE Platform SHALL generate a unique booking reference number
3. THE Platform SHALL display booking reference, dates, Vehicle details, total amount, and payment status
4. THE Platform SHALL provide a download receipt button
5. WHEN download receipt is clicked, THE Platform SHALL generate a PDF receipt
6. THE Platform SHALL include Transcorp Hilton Hotel Abuja branding on receipts
7. THE Platform SHALL display pickup location and instructions
8. THE Platform SHALL display cancellation policy on confirmation page
9. THE Platform SHALL provide a button to add booking to calendar (ICS file)

### Requirement 43: Search Functionality

**User Story:** As a Customer, I want to search for vehicles by name or features, so that I can quickly find specific cars.

#### Acceptance Criteria

1. THE Platform SHALL provide a search input on the vehicle listing page
2. WHEN a Customer enters a search query, THE Platform SHALL filter vehicles by name, brand, or model
3. THE Platform SHALL implement debounced search to reduce unnecessary queries
4. THE Platform SHALL display search results count
5. THE Platform SHALL highlight matching text in search results
6. WHEN no results are found, THE Platform SHALL display a helpful message
7. THE Platform SHALL clear search when the Customer clicks a clear button

### Requirement 44: Admin Notifications Dashboard

**User Story:** As an Admin, I want to view all system notifications, so that I can monitor important events and alerts.

#### Acceptance Criteria

1. WHEN accessing /admin/notifications, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL display recent booking notifications
3. THE Platform SHALL display payment webhook events
4. THE Platform SHALL display failed email or SMS notifications
5. THE Platform SHALL display support ticket notifications
6. THE Platform SHALL provide filtering by notification type
7. THE Platform SHALL mark notifications as read/unread
8. THE Platform SHALL display notification timestamp
9. THE Platform SHALL provide a badge count of unread notifications in the sidebar

### Requirement 45: Vehicle Availability Constraints

**User Story:** As a business stakeholder, I want to prevent double-booking, so that we maintain operational integrity and customer trust.

#### Acceptance Criteria

1. THE Platform SHALL implement a database unique constraint on overlapping booking dates for the same Vehicle
2. WHEN a Customer attempts to book a Vehicle for dates that overlap with an existing Booking, THE Platform SHALL reject the booking
3. THE Platform SHALL display an error message indicating the Vehicle is unavailable for selected dates
4. THE Platform SHALL suggest alternative available dates
5. THE Platform SHALL check availability before processing payment
6. THE Platform SHALL use database transactions to ensure atomicity of booking creation
7. THE Platform SHALL implement pessimistic locking during booking creation to prevent race conditions

### Requirement 46: Admin Partner Management

**User Story:** As an Admin, I want to manage partner organizations, so that I can track business relationships and referrals.

#### Acceptance Criteria

1. WHEN accessing /admin/partners, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL provide create, read, update, and delete operations for partner records
3. THE Platform SHALL store partner information (name, contact, commission rate, status)
4. THE Platform SHALL track bookings associated with each partner
5. THE Platform SHALL calculate commission amounts for partner referrals
6. THE Platform SHALL display partner performance metrics
7. THE Platform SHALL validate partner data using Zod schema

### Requirement 47: Booking Cancellation Policy

**User Story:** As a Customer, I want to understand the cancellation policy, so that I know the terms before booking.

#### Acceptance Criteria

1. THE Platform SHALL display cancellation policy on the vehicle details page
2. THE Platform SHALL display cancellation policy during the booking process
3. THE Platform SHALL allow Customers to cancel Bookings from the Dashboard
4. WHEN a Customer cancels within the allowed timeframe, THE Platform SHALL process a full refund
5. WHEN a Customer cancels outside the allowed timeframe, THE Platform SHALL apply cancellation fees
6. THE Platform SHALL calculate refund amount based on cancellation policy
7. THE Platform SHALL update Booking status to cancelled
8. THE Platform SHALL send cancellation confirmation via email and SMS
9. THE Platform SHALL refund Loyalty_Points if they were used for the cancelled Booking

### Requirement 48: Vehicle Maintenance Tracking

**User Story:** As an Admin, I want to track vehicle maintenance schedules, so that I can ensure vehicles are properly maintained and unavailable during service.

#### Acceptance Criteria

1. WHEN accessing /admin/maintenance, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL allow Admin to schedule maintenance for Vehicles
3. THE Platform SHALL store maintenance records (Vehicle, start date, end date, type, notes)
4. WHEN a Vehicle is under maintenance, THE Platform SHALL mark it as unavailable for booking
5. THE Platform SHALL display maintenance schedule in a calendar view
6. THE Platform SHALL send reminders for upcoming maintenance
7. THE Platform SHALL track maintenance history for each Vehicle
8. THE Platform SHALL validate that maintenance dates do not conflict with existing Bookings

### Requirement 49: Customer Preferences and Profile

**User Story:** As a Customer, I want to manage my profile and preferences, so that I can personalize my experience.

#### Acceptance Criteria

1. THE Platform SHALL allow Customers to update profile information (name, phone, email)
2. THE Platform SHALL allow Customers to update password
3. THE Platform SHALL allow Customers to set communication preferences (email, SMS)
4. THE Platform SHALL allow Customers to save favorite Vehicles
5. THE Platform SHALL display saved favorites on the Dashboard
6. THE Platform SHALL validate profile updates using Zod schema
7. WHEN profile is updated, THE Platform SHALL display a success message
8. THE Platform SHALL require current password verification for sensitive changes

### Requirement 50: Analytics Event Tracking

**User Story:** As a business stakeholder, I want to track user behavior, so that I can optimize the Platform based on data insights.

#### Acceptance Criteria

1. THE Platform SHALL track page views for key pages (homepage, vehicle listing, vehicle details)
2. THE Platform SHALL track booking funnel progression (step 1 through step 5)
3. THE Platform SHALL track booking funnel abandonment points
4. THE Platform SHALL track search queries and filter usage
5. THE Platform SHALL track button clicks for key CTAs
6. THE Platform SHALL store analytics events in Supabase database
7. THE Platform SHALL display analytics insights in the Admin Analytics Dashboard
8. THE Platform SHALL calculate conversion rates for the booking funnel
9. THE Platform SHALL respect user privacy and comply with data protection regulations

### Requirement 51: Internationalization Preparation

**User Story:** As a business stakeholder, I want the Platform to be prepared for internationalization, so that we can expand to other markets in the future.

#### Acceptance Criteria

1. THE Platform SHALL use date-fns for locale-aware date formatting
2. THE Platform SHALL format currency using Intl.NumberFormat
3. THE Platform SHALL structure code to support future translation libraries
4. THE Platform SHALL avoid hardcoded strings in components where practical
5. THE Platform SHALL use ISO date formats for data storage
6. THE Platform SHALL store currency codes alongside amounts in the database

### Requirement 52: Backup and Data Recovery

**User Story:** As a business stakeholder, I want regular data backups, so that we can recover from data loss incidents.

#### Acceptance Criteria

1. THE Platform SHALL leverage Supabase automatic daily backups
2. THE Platform SHALL document backup retention policy
3. THE Platform SHALL document data recovery procedures
4. THE Platform SHALL test data recovery process quarterly
5. THE Platform SHALL implement soft deletes for critical records (Bookings, Customers)
6. THE Platform SHALL maintain audit logs for data modifications

### Requirement 53: Rate Limiting and Abuse Prevention

**User Story:** As a business stakeholder, I want to prevent abuse and excessive API usage, so that the Platform remains stable and secure.

#### Acceptance Criteria

1. THE Platform SHALL implement rate limiting on authentication endpoints (5 attempts per 15 minutes)
2. THE Platform SHALL implement rate limiting on booking creation (3 bookings per hour per Customer)
3. THE Platform SHALL implement rate limiting on email sending (10 emails per hour per Customer)
4. WHEN rate limit is exceeded, THE Platform SHALL return a 429 status code with retry-after header
5. THE Platform SHALL log rate limit violations for Admin review
6. THE Platform SHALL implement CAPTCHA for sensitive operations if abuse is detected

### Requirement 54: Testing and Quality Assurance

**User Story:** As a developer, I want comprehensive test coverage, so that we can confidently deploy changes without breaking existing functionality.

#### Acceptance Criteria

1. THE Platform SHALL implement unit tests for utility functions
2. THE Platform SHALL implement integration tests for Server_Actions
3. THE Platform SHALL implement end-to-end tests for critical user flows (booking, payment)
4. THE Platform SHALL achieve minimum 70% code coverage
5. THE Platform SHALL run tests in CI/CD pipeline before deployment
6. THE Platform SHALL implement visual regression tests for UI components
7. THE Platform SHALL test RLS_Policy rules to ensure proper data access control

### Requirement 55: Deployment and DevOps

**User Story:** As a developer, I want streamlined deployment processes, so that we can release updates efficiently and safely.

#### Acceptance Criteria

1. THE Platform SHALL deploy to Vercel or similar Next.js hosting platform
2. THE Platform SHALL implement preview deployments for pull requests
3. THE Platform SHALL implement production deployment on main branch merge
4. THE Platform SHALL run build checks before deployment
5. THE Platform SHALL implement environment-specific configurations
6. THE Platform SHALL monitor deployment health and rollback on failures
7. THE Platform SHALL implement database migration strategy for schema changes
8. THE Platform SHALL document deployment procedures

### Requirement 56: Monitoring and Logging

**User Story:** As a developer, I want comprehensive monitoring and logging, so that I can diagnose issues and maintain system health.

#### Acceptance Criteria

1. THE Platform SHALL log all Server_Action errors with stack traces
2. THE Platform SHALL log payment webhook events
3. THE Platform SHALL log authentication failures
4. THE Platform SHALL implement error tracking using a monitoring service
5. THE Platform SHALL monitor API response times
6. THE Platform SHALL set up alerts for critical errors
7. THE Platform SHALL implement structured logging with appropriate log levels
8. THE Platform SHALL redact sensitive information from logs (passwords, payment details)

### Requirement 57: Legal and Compliance

**User Story:** As a business stakeholder, I want to comply with legal requirements, so that we operate within regulatory frameworks.

#### Acceptance Criteria

1. THE Platform SHALL display Terms of Service page
2. THE Platform SHALL display Privacy Policy page
3. THE Platform SHALL display Cookie Policy page
4. THE Platform SHALL require acceptance of Terms of Service during registration
5. THE Platform SHALL implement cookie consent banner
6. THE Platform SHALL provide data export functionality for GDPR compliance
7. THE Platform SHALL provide account deletion functionality for GDPR compliance
8. THE Platform SHALL display rental agreement terms before booking confirmation
9. THE Platform SHALL store acceptance timestamps for legal agreements

### Requirement 58: Customer Support Integration

**User Story:** As a Customer, I want multiple ways to contact support, so that I can get help when needed.

#### Acceptance Criteria

1. THE Platform SHALL display a Contact Us page with support information
2. THE Platform SHALL provide a support ticket submission form
3. THE Platform SHALL display WhatsApp contact button on all pages
4. THE Platform SHALL display phone number and email for direct contact
5. THE Platform SHALL display FAQ section with common questions
6. THE Platform SHALL provide live chat widget placeholder for future integration
7. WHEN a support ticket is submitted, THE Platform SHALL send confirmation email to Customer

### Requirement 59: Vehicle Comparison Feature

**User Story:** As a Customer, I want to compare multiple vehicles side-by-side, so that I can make an informed decision.

#### Acceptance Criteria

1. THE Platform SHALL allow Customers to select up to 3 Vehicles for comparison
2. THE Platform SHALL display a comparison table with specifications
3. THE Platform SHALL display price comparison
4. THE Platform SHALL display feature comparison (passengers, transmission, type)
5. THE Platform SHALL allow removing Vehicles from comparison
6. THE Platform SHALL persist comparison selection in session storage
7. THE Platform SHALL provide a "Book Now" button for each Vehicle in comparison view

### Requirement 60: Admin Activity Log

**User Story:** As an Admin, I want to view an activity log of administrative actions, so that I can audit system changes.

#### Acceptance Criteria

1. WHEN accessing /admin/activity-log, THE Platform SHALL verify Admin role via middleware
2. THE Platform SHALL log all admin actions (create, update, delete operations)
3. THE Platform SHALL store activity log entries with timestamp, admin user, action type, and affected resource
4. THE Platform SHALL display activity log in a filterable table
5. THE Platform SHALL provide filtering by date range, admin user, and action type
6. THE Platform SHALL implement pagination for activity log
7. THE Platform SHALL retain activity log entries for minimum 1 year

## Summary

This requirements document defines 60 comprehensive requirements for the Hilton-Rides premium luxury car rental platform. All requirements follow EARS notation patterns and INCOSE quality rules to ensure clarity, testability, and completeness. The requirements cover:

- Customer-facing features (authentication, browsing, booking, payments, tracking)
- Administrative features (vehicle management, booking management, analytics, customer support)
- Technical requirements (database schema, security, performance, monitoring)
- Non-functional requirements (design system, accessibility, SEO, compliance)

The platform leverages Next.js 15, Supabase, and cost-effective open-source technologies to deliver a premium, real-time booking experience with comprehensive business management capabilities. Budget-friendly alternatives have been selected for key integrations:

- Email: Nodemailer with SMTP (free with Gmail/custom SMTP) instead of paid services
- SMS: Termii or Africa's Talking (cost-effective for Nigerian market) instead of Twilio
- Charts: Chart.js or Tremor (free, open-source) instead of Recharts
- Carousels: Swiper or native CSS (free, lightweight) instead of Embla Carousel
- Smooth Scroll: CSS scroll-behavior or lightweight alternatives instead of Lenis
- Pricing: Seasonal pricing system instead of complex promo code management

These choices maintain premium functionality while significantly reducing operational costs and third-party dependencies.
