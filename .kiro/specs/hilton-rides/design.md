# Design Document: Hilton-Rides Luxury Car Rental Platform

## Overview

Hilton-Rides is a premium luxury car rental platform built exclusively for Transcorp Hilton Hotel Abuja guests and business service users. The platform delivers a cinematic, elegant booking experience with real-time availability tracking, live GPS monitoring, integrated payments, and a comprehensive loyalty program.

### Core Value Proposition

- **Luxury Experience**: Glassmorphism design with black/gold/cream palette (#000000, #D4AF37, #F5F0E1)
- **Real-Time Operations**: Live availability updates and GPS tracking via Supabase Realtime
- **Seamless Booking**: 5-step guided booking flow with multi-payment provider support
- **Cost-Effective Stack**: Budget-friendly open-source technologies without compromising quality
- **Comprehensive Management**: Full-featured admin panel for operations and analytics

### Technology Stack

**Frontend Framework**

- Next.js 15 with App Router
- React 19 with Server Components
- TypeScript (strict mode)
- Tailwind CSS v4 for styling

**Backend & Database**

- Supabase (PostgreSQL, Auth, Realtime, Storage)
- Server Actions for mutations
- Row Level Security (RLS) policies

**State Management**

- Zustand for client state (booking flow, UI state)
- TanStack Query v5 for server state (caching, invalidation)
- React Hook Form + Zod for form state

**UI Components & Libraries**

- shadcn/ui (customized with luxury styling)
- Framer Motion (animations and transitions)
- Sonner (toast notifications)
- TanStack Table v8 (admin data tables)

**Media & Interactions**

- Swiper or native CSS scroll-snap (carousels)
- yet-another-react-lightbox (image galleries)
- @react-google-maps/api (GPS tracking)
- next/image (optimized images)

**Payments**

- Paystack (primary - Nigerian market)
- Flutterwave (secondary)

**Communications**

- Nodemailer + React Email (email notifications)
- Termii or Africa's Talking (SMS notifications)
- WhatsApp Business API (concierge support)

**Analytics & Monitoring**

- Chart.js or Tremor (dashboard charts)
- Supabase analytics queries
- Error tracking service integration

**Development Tools**

- date-fns (date manipulation)
- Zod (schema validation)
- TypeScript type generation from Supabase

### Architecture Principles

1. **Server-First**: Leverage React Server Components for initial loads, minimize client JavaScript
2. **Real-Time by Default**: Use Supabase Realtime for availability, GPS, and booking updates
3. **Security in Depth**: RLS policies, middleware protection, input validation, CSRF protection
4. **Progressive Enhancement**: Core functionality works without JavaScript where possible
5. **Mobile-First**: Responsive design optimized for mobile devices
6. **Performance Optimized**: Image optimization, code splitting, caching strategies
7. **Type Safety**: End-to-end TypeScript with generated database types

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        Browser[Web Browser]
        Mobile[Mobile Browser]
    end

    subgraph "Next.js Application"
        Pages[App Router Pages]
        ServerComponents[Server Components]
        ClientComponents[Client Components]
        ServerActions[Server Actions]
        Middleware[Auth Middleware]
        API[API Routes]
    end

    subgraph "Supabase Backend"
        Auth[Supabase Auth]
        Database[(PostgreSQL + RLS)]
        Realtime[Realtime Subscriptions]
        Storage[File Storage]
    end

    subgraph "External Services"
        Paystack[Paystack API]
        Flutterwave[Flutterwave API]
        Email[SMTP Server]
        SMS[Termii/Africa's Talking]
        Maps[Google Maps API]
        WhatsApp[WhatsApp Business]
    end

    Browser --> Pages
    Mobile --> Pages
    Pages --> ServerComponents
    Pages --> ClientComponents
    ClientComponents --> ServerActions
    ServerActions --> Database
    ServerComponents --> Database
    Middleware --> Auth
    API --> Database

    Database --> Realtime
    Realtime --> ClientComponents

    ServerActions --> Paystack
    ServerActions --> Flutterwave
    ServerActions --> Email
    ServerActions --> SMS

    ClientComponents --> Maps
    ClientComponents --> WhatsApp

    Paystack --> API
    Flutterwave --> API

    ServerActions --> Storage
    ServerComponents --> Storage
```

### Application Flow Architecture

```mermaid
sequenceDiagram
    participant Customer
    participant NextJS
    participant Supabase
    participant Payment
    participant Notifications

    Customer->>NextJS: Browse vehicles
    NextJS->>Supabase: Query available vehicles
    Supabase-->>NextJS: Vehicle data
    NextJS-->>Customer: Display vehicles

    Customer->>NextJS: Start booking flow
    NextJS->>Supabase: Subscribe to availability
    Supabase-->>NextJS: Real-time updates

    Customer->>NextJS: Complete booking form
    NextJS->>NextJS: Validate with Zod
    NextJS->>Payment: Initialize payment
    Payment-->>Customer: Payment UI

    Customer->>Payment: Complete payment
    Payment->>NextJS: Webhook callback
    NextJS->>Supabase: Create booking record
    NextJS->>Notifications: Send email/SMS
    NextJS->>Supabase: Award loyalty points

    Supabase-->>NextJS: Broadcast availability change
    NextJS-->>Customer: Booking confirmation
```

### Folder Structure

```
hilton-rides/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── register/
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── (customer)/
│   │   ├── vehicles/
│   │   │   ├── page.tsx
│   │   │   └── [id]/
│   │   │       └── page.tsx
│   │   ├── booking/
│   │   │   ├── [vehicleId]/
│   │   │   │   └── page.tsx
│   │   │   └── confirmation/
│   │   │       └── page.tsx
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── (admin)/
│   │   └── admin/
│   │       ├── vehicles/
│   │       │   └── page.tsx
│   │       ├── bookings/
│   │       │   └── page.tsx
│   │       ├── analytics/
│   │       │   └── page.tsx
│   │       ├── customers/
│   │       │   └── page.tsx
│   │       ├── drivers/
│   │       │   └── page.tsx
│   │       ├── pricing/
│   │       │   └── page.tsx
│   │       ├── support/
│   │       │   └── page.tsx
│   │       ├── maintenance/
│   │       │   └── page.tsx
│   │       ├── partners/
│   │       │   └── page.tsx
│   │       ├── notifications/
│   │       │   └── page.tsx
│   │       ├── activity-log/
│   │       │   └── page.tsx
│   │       └── layout.tsx
│   ├── api/
│   │   ├── webhooks/
│   │   │   ├── paystack/
│   │   │   │   └── route.ts
│   │   │   └── flutterwave/
│   │   │       └── route.ts
│   │   └── cron/
│   │       ├── reminders/
│   │       │   └── route.ts
│   │       └── maintenance/
│   │           └── route.ts
│   ├── page.tsx
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── input.tsx
│   │   ├── calendar.tsx
│   │   └── ... (shadcn/ui components)
│   ├── customer/
│   │   ├── vehicle-card.tsx
│   │   ├── vehicle-gallery.tsx
│   │   ├── booking-wizard.tsx
│   │   ├── availability-calendar.tsx
│   │   ├── gps-tracker.tsx
│   │   └── loyalty-display.tsx
│   ├── admin/
│   │   ├── data-table.tsx
│   │   ├── analytics-chart.tsx
│   │   ├── sidebar.tsx
│   │   └── stats-card.tsx
│   ├── shared/
│   │   ├── navbar.tsx
│   │   ├── footer.tsx
│   │   ├── theme-toggle.tsx
│   │   └── whatsapp-button.tsx
│   └── providers/
│       ├── supabase-provider.tsx
│       ├── query-provider.tsx
│       ├── theme-provider.tsx
│       └── toast-provider.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   ├── middleware.ts
│   │   └── types.ts
│   ├── actions/
│   │   ├── auth.ts
│   │   ├── bookings.ts
│   │   ├── vehicles.ts
│   │   ├── payments.ts
│   │   ├── reviews.ts
│   │   └── admin.ts
│   ├── services/
│   │   ├── payment.service.ts
│   │   ├── email.service.ts
│   │   ├── sms.service.ts
│   │   ├── loyalty.service.ts
│   │   └── availability.service.ts
│   ├── hooks/
│   │   ├── use-booking.ts
│   │   ├── use-realtime.ts
│   │   ├── use-auth.ts
│   │   └── use-vehicles.ts
│   ├── stores/
│   │   ├── booking-store.ts
│   │   └── ui-store.ts
│   ├── validations/
│   │   ├── auth.schema.ts
│   │   ├── booking.schema.ts
│   │   ├── vehicle.schema.ts
│   │   └── review.schema.ts
│   └── utils/
│       ├── date.ts
│       ├── currency.ts
│       ├── cn.ts
│       └── constants.ts
├── emails/
│   ├── booking-confirmation.tsx
│   ├── booking-reminder.tsx
│   ├── booking-cancellation.tsx
│   └── review-request.tsx
├── types/
│   ├── database.types.ts
│   ├── booking.types.ts
│   └── payment.types.ts
├── middleware.ts
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql
│   └── seed.sql
└── public/
    ├── images/
    └── videos/
```

## Components and Interfaces

### Core Component Architecture

#### 1. Authentication Components

**LoginForm Component**

```typescript
// Client Component
interface LoginFormProps {
  redirectTo?: string;
}

// Uses React Hook Form + Zod validation
// Calls Supabase Auth via Server Action
// Displays errors with Sonner toast
```

**RegisterForm Component**

```typescript
// Client Component
interface RegisterFormProps {
  onSuccess?: () => void;
}

// Multi-step registration (email/password, phone, profile)
// OTP verification for phone
// Google OAuth option
```

#### 2. Vehicle Components

**VehicleCard Component**

```typescript
// Server Component (can be)
interface VehicleCardProps {
  vehicle: Vehicle;
  showAvailability?: boolean;
}

// Displays vehicle thumbnail, name, price, specs
// Real-time availability badge
// Click navigates to vehicle details
```

**VehicleGallery Component**

```typescript
// Client Component
interface VehicleGalleryProps {
  images: string[];
  vehicleName: string;
}

// Swiper carousel with thumbnails
// Lightbox on image click
// Optimized with next/image
```

**AvailabilityCalendar Component**

```typescript
// Client Component
interface AvailabilityCalendarProps {
  vehicleId: string;
  blockedDates: Date[];
  onDateSelect: (startDate: Date, endDate: Date) => void;
}

// shadcn/ui Calendar component
// Subscribes to Supabase Realtime for updates
// Disables past and booked dates
```

#### 3. Booking Components

**BookingWizard Component**

```typescript
// Client Component
interface BookingWizardProps {
  vehicleId: string;
  vehicle: Vehicle;
}

// 5-step wizard with Zustand state
// Step 1: Date selection + chauffeur toggle
// Step 2: Extras selection
// Step 3: Review + loyalty points
// Step 4: Guest information
// Step 5: Payment
```

**BookingStep Component**

```typescript
// Client Component
interface BookingStepProps {
  step: number;
  totalSteps: number;
  onNext: () => void;
  onPrev: () => void;
  children: React.ReactNode;
}

// Progress indicator
// Navigation buttons
// Form validation before next
```

**PaymentSelector Component**

```typescript
// Client Component
interface PaymentSelectorProps {
  amount: number;
  onPaymentComplete: (transactionId: string) => void;
}

// Paystack, Flutterwave options
// Initializes payment via Server Action
// Handles payment callbacks
```

#### 4. Dashboard Components

**GPSTracker Component**

```typescript
// Client Component
interface GPSTrackerProps {
  bookingId: string;
  vehicleId: string;
}

// Google Maps integration
// Subscribes to GPS updates via Supabase Realtime
// Displays vehicle marker and pickup location
// Shows last update timestamp
```

**LoyaltyDisplay Component**

```typescript
// Server Component (can be)
interface LoyaltyDisplayProps {
  userId: string;
}

// Displays points balance
// Shows tier status
// Lists recent transactions
// Fetches from Supabase
```

**BookingCard Component**

```typescript
// Server Component (can be)
interface BookingCardProps {
  booking: Booking;
  status: "active" | "upcoming" | "past";
}

// Displays booking summary
// Status badge
// Action buttons (view details, track, review)
```

#### 5. Admin Components

**DataTable Component**

```typescript
// Client Component
interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  onRowAction?: (row: T, action: string) => void;
}

// TanStack Table v8
// Sorting, filtering, pagination
// Row selection for bulk actions
// Export functionality
```

**AnalyticsChart Component**

```typescript
// Client Component
interface AnalyticsChartProps {
  type: "line" | "bar" | "pie";
  data: ChartData;
  title: string;
}

// Chart.js or Tremor
// Responsive design
// Luxury styling
```

**AdminSidebar Component**

```typescript
// Client Component
interface AdminSidebarProps {
  activeRoute: string;
}

// Glassmorphism styling
// Navigation links
// Collapsible on mobile
// User info and logout
```

### Server Actions Interface

#### Authentication Actions

```typescript
// lib/actions/auth.ts

export async function signUp(data: SignUpSchema): Promise<ActionResult> {
  // Validate with Zod
  // Create Supabase auth user
  // Create profile record
  // Return success/error
}

export async function signIn(data: SignInSchema): Promise<ActionResult> {
  // Validate credentials
  // Sign in with Supabase
  // Set session cookie
  // Return success/error
}

export async function signOut(): Promise<ActionResult> {
  // Clear Supabase session
  // Redirect to home
}
```

#### Booking Actions

```typescript
// lib/actions/bookings.ts

export async function createBooking(
  data: BookingSchema,
): Promise<ActionResult<Booking>> {
  // Validate booking data
  // Check vehicle availability
  // Create booking record (status: pending)
  // Return booking ID for payment
}

export async function confirmBooking(
  bookingId: string,
  transactionId: string,
): Promise<ActionResult> {
  // Update booking status to confirmed
  // Award loyalty points
  // Send confirmation email/SMS
  // Broadcast availability change
}

export async function cancelBooking(
  bookingId: string,
  reason: string,
): Promise<ActionResult> {
  // Check cancellation policy
  // Calculate refund amount
  // Update booking status
  // Process refund
  // Send cancellation notification
}

export async function submitReview(data: ReviewSchema): Promise<ActionResult> {
  // Validate review data
  // Check booking completion
  // Prevent duplicate reviews
  // Create review record
}
```

#### Vehicle Actions

```typescript
// lib/actions/vehicles.ts

export async function getVehicles(
  filters?: VehicleFilters,
): Promise<Vehicle[]> {
  // Query vehicles with filters
  // Apply RLS policies
  // Return vehicle list
}

export async function getVehicleById(id: string): Promise<Vehicle | null> {
  // Fetch vehicle details
  // Include reviews and ratings
  // Calculate availability
}

export async function createVehicle(
  data: VehicleSchema,
): Promise<ActionResult> {
  // Admin only
  // Validate vehicle data
  // Upload images to Supabase Storage
  // Create vehicle record
}

export async function updateVehicle(
  id: string,
  data: Partial<VehicleSchema>,
): Promise<ActionResult> {
  // Admin only
  // Validate updates
  // Handle image updates
  // Update vehicle record
}

export async function deleteVehicle(id: string): Promise<ActionResult> {
  // Admin only
  // Check for active bookings
  // Delete images from storage
  // Soft delete vehicle record
}
```

#### Payment Actions

```typescript
// lib/actions/payments.ts

export async function initializePayment(
  bookingId: string,
  provider: "paystack" | "flutterwave",
): Promise<ActionResult<PaymentInitResponse>> {
  // Fetch booking details
  // Calculate total amount
  // Initialize payment with provider
  // Return payment URL/reference
}

export async function verifyPayment(
  reference: string,
  provider: string,
): Promise<ActionResult> {
  // Verify payment with provider
  // Update booking status
  // Trigger confirmBooking action
}
```

### Service Layer Interfaces

#### Payment Service

```typescript
// lib/services/payment.service.ts

export class PaymentService {
  static async initializePaystack(
    amount: number,
    email: string,
    reference: string,
  ) {
    // Call Paystack API
    // Return authorization URL
  }

  static async verifyPaystack(reference: string) {
    // Verify transaction
    // Return payment status
  }

  static async initializeFlutterwave(
    amount: number,
    email: string,
    reference: string,
  ) {
    // Call Flutterwave API
    // Return payment link
  }

  static async verifyFlutterwave(transactionId: string) {
    // Verify transaction
    // Return payment status
  }

}
```

#### Email Service

```typescript
// lib/services/email.service.ts

export class EmailService {
  static async sendBookingConfirmation(booking: Booking, customer: Profile) {
    // Render React Email template
    // Send via Nodemailer
    // Log email event
  }

  static async sendBookingReminder(booking: Booking, customer: Profile) {
    // Render reminder template
    // Send via Nodemailer
  }

  static async sendCancellationEmail(booking: Booking, customer: Profile) {
    // Render cancellation template
    // Send via Nodemailer
  }

  static async sendReviewRequest(booking: Booking, customer: Profile) {
    // Render review request template
    // Send via Nodemailer
  }
}
```

#### SMS Service

```typescript
// lib/services/sms.service.ts

export class SMSService {
  static async sendBookingConfirmation(phone: string, bookingRef: string) {
    // Format SMS message
    // Send via Termii or Africa's Talking
    // Log SMS event
  }

  static async sendBookingReminder(
    phone: string,
    bookingRef: string,
    hours: number,
  ) {
    // Format reminder message
    // Send via SMS provider
  }

  static async sendDriverDetails(phone: string, driverInfo: Driver) {
    // Format driver details message
    // Send via SMS provider
  }
}
```

#### Loyalty Service

```typescript
// lib/services/loyalty.service.ts

export class LoyaltyService {
  static async awardPoints(userId: string, amount: number, bookingId: string) {
    // Calculate points (2% of amount)
    // Update user profile
    // Create loyalty transaction record
    // Check tier upgrade
  }

  static async redeemPoints(userId: string, points: number, bookingId: string) {
    // Validate sufficient balance
    // Deduct points
    // Create redemption transaction
    // Return discount amount
  }

  static async calculateTier(totalPoints: number): LoyaltyTier {
    // Determine tier based on points
    // Return tier info and benefits
  }

  static async getPointsBalance(userId: string): Promise<number> {
    // Query user profile
    // Return current points balance
  }
}
```

#### Availability Service

```typescript
// lib/services/availability.service.ts

export class AvailabilityService {
  static async getBlockedDates(vehicleId: string): Promise<Date[]> {
    // Query bookings for vehicle
    // Query maintenance schedules
    // Return array of blocked dates
  }

  static async checkAvailability(
    vehicleId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<boolean> {
    // Check for overlapping bookings
    // Check maintenance schedules
    // Return availability status
  }

  static async preventDoubleBooking(
    vehicleId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<boolean> {
    // Use database transaction
    // Check and lock availability
    // Return success/failure
  }
}
```

### Real-Time Subscription Patterns

#### Availability Updates

```typescript
// Client-side subscription
const { data, error } = useRealtimeSubscription(
  "bookings",
  {
    event: "*",
    schema: "public",
    table: "bookings",
    filter: `vehicle_id=eq.${vehicleId}`,
  },
  (payload) => {
    // Refetch blocked dates
    // Update calendar UI
  },
);
```

#### GPS Tracking Updates

```typescript
// Client-side subscription
const { data, error } = useRealtimeSubscription(
  "gps_locations",
  {
    event: "INSERT",
    schema: "public",
    table: "gps_locations",
    filter: `vehicle_id=eq.${vehicleId}`,
  },
  (payload) => {
    // Update map marker position
    // Update timestamp
  },
);
```

#### Admin Notifications

```typescript
// Client-side subscription for admin
const { data, error } = useRealtimeSubscription(
  "bookings",
  {
    event: "INSERT",
    schema: "public",
    table: "bookings",
  },
  (payload) => {
    // Show toast notification
    // Update booking count badge
    // Refresh bookings table
  },
);
```

## Data Models

### Database Schema

```mermaid
erDiagram
    profiles ||--o{ bookings : creates
    profiles ||--o{ reviews : writes
    profiles ||--o{ loyalty_transactions : has
    profiles ||--o{ support_tickets : submits
    vehicles ||--o{ bookings : "booked for"
    vehicles ||--o{ reviews : receives
    vehicles ||--o{ maintenance_records : requires
    vehicles ||--o{ gps_locations : tracks
    vehicles ||--o{ vehicle_images : has
    bookings ||--o| reviews : "reviewed in"
    bookings ||--o{ booking_extras : includes
    bookings ||--o{ loyalty_transactions : generates
    bookings ||--|| drivers : "assigned to"
    seasonal_pricing ||--o{ bookings : "applies to"
    partners ||--o{ bookings : refers
    webhooks }o--|| bookings : confirms

    profiles {
        uuid id PK
        string email UK
        string phone UK
        string full_name
        string role
        int loyalty_points
        string loyalty_tier
        jsonb preferences
        timestamp created_at
        timestamp updated_at
    }

    vehicles {
        uuid id PK
        string brand
        string model
        int year
        string type
        int passengers
        string transmission
        decimal price_per_day
        text description
        jsonb specifications
        boolean is_featured
        boolean is_available
        timestamp created_at
        timestamp updated_at
    }

    vehicle_images {
        uuid id PK
        uuid vehicle_id FK
        string image_url
        int display_order
        boolean is_primary
        timestamp created_at
    }

    bookings {
        uuid id PK
        string reference_number UK
        uuid customer_id FK
        uuid vehicle_id FK
        uuid driver_id FK
        date start_date
        date end_date
        decimal base_price
        decimal extras_price
        decimal seasonal_multiplier
        decimal loyalty_discount
        decimal total_amount
        string status
        boolean chauffeur_requested
        jsonb guest_info
        uuid partner_id FK
        timestamp created_at
        timestamp updated_at
    }

    booking_extras {
        uuid id PK
        uuid booking_id FK
        string extra_type
        int quantity
        decimal price
        timestamp created_at
    }

    reviews {
        uuid id PK
        uuid booking_id FK UK
        uuid customer_id FK
        uuid vehicle_id FK
        int rating
        text comment
        timestamp created_at
    }

    loyalty_transactions {
        uuid id PK
        uuid customer_id FK
        uuid booking_id FK
        int points_change
        string transaction_type
        text description
        timestamp created_at
    }

    seasonal_pricing {
        uuid id PK
        string name
        date start_date
        date end_date
        decimal multiplier
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    drivers {
        uuid id PK
        string full_name
        string phone
        string license_number
        string status
        jsonb availability
        timestamp created_at
        timestamp updated_at
    }

    maintenance_records {
        uuid id PK
        uuid vehicle_id FK
        date start_date
        date end_date
        string maintenance_type
        text notes
        string status
        timestamp created_at
        timestamp updated_at
    }

    gps_locations {
        uuid id PK
        uuid vehicle_id FK
        uuid booking_id FK
        decimal latitude
        decimal longitude
        timestamp recorded_at
    }

    support_tickets {
        uuid id PK
        uuid customer_id FK
        string subject
        text description
        string status
        string priority
        jsonb internal_notes
        timestamp created_at
        timestamp updated_at
    }

    webhooks {
        uuid id PK
        uuid booking_id FK
        string provider
        string event_type
        jsonb payload
        boolean verified
        timestamp created_at
    }

    partners {
        uuid id PK
        string name
        string contact_email
        string contact_phone
        decimal commission_rate
        string status
        timestamp created_at
        timestamp updated_at
    }

    activity_logs {
        uuid id PK
        uuid admin_id FK
        string action_type
        string resource_type
        uuid resource_id
        jsonb changes
        timestamp created_at
    }
```

### Table Definitions

#### profiles

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  phone TEXT UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  loyalty_points INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
  loyalty_tier TEXT NOT NULL DEFAULT 'bronze' CHECK (loyalty_tier IN ('bronze', 'silver', 'gold', 'platinum')),
  preferences JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_email ON profiles(email);
CREATE INDEX idx_profiles_role ON profiles(role);
```

#### vehicles

```sql
CREATE TABLE vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL CHECK (year >= 2015 AND year <= 2030),
  type TEXT NOT NULL CHECK (type IN ('sedan', 'suv', 'limousine', 'luxury')),
  passengers INTEGER NOT NULL CHECK (passengers >= 1 AND passengers <= 12),
  transmission TEXT NOT NULL CHECK (transmission IN ('automatic', 'manual')),
  price_per_day DECIMAL(10, 2) NOT NULL CHECK (price_per_day > 0),
  description TEXT,
  specifications JSONB DEFAULT '{}',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicles_type ON vehicles(type);
CREATE INDEX idx_vehicles_is_featured ON vehicles(is_featured);
CREATE INDEX idx_vehicles_is_available ON vehicles(is_available);
CREATE INDEX idx_vehicles_price ON vehicles(price_per_day);
```

#### vehicle_images

```sql
CREATE TABLE vehicle_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicle_images_vehicle_id ON vehicle_images(vehicle_id);
CREATE INDEX idx_vehicle_images_display_order ON vehicle_images(vehicle_id, display_order);
```

#### bookings

```sql
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  base_price DECIMAL(10, 2) NOT NULL CHECK (base_price >= 0),
  extras_price DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (extras_price >= 0),
  seasonal_multiplier DECIMAL(5, 2) NOT NULL DEFAULT 1.00 CHECK (seasonal_multiplier >= 0),
  loyalty_discount DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (loyalty_discount >= 0),
  total_amount DECIMAL(10, 2) NOT NULL CHECK (total_amount >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'active', 'completed', 'cancelled')),
  chauffeur_requested BOOLEAN NOT NULL DEFAULT FALSE,
  guest_info JSONB DEFAULT '{}',
  partner_id UUID REFERENCES partners(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT no_overlapping_bookings EXCLUDE USING gist (
    vehicle_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  ) WHERE (status IN ('confirmed', 'active'))
);

CREATE INDEX idx_bookings_customer_id ON bookings(customer_id);
CREATE INDEX idx_bookings_vehicle_id ON bookings(vehicle_id);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_dates ON bookings(start_date, end_date);
CREATE INDEX idx_bookings_reference ON bookings(reference_number);
```

#### booking_extras

```sql
CREATE TABLE booking_extras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  extra_type TEXT NOT NULL CHECK (extra_type IN ('child_seat', 'insurance', 'wifi', 'gps', 'phone_charger')),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_booking_extras_booking_id ON booking_extras(booking_id);
```

#### reviews

```sql
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_vehicle_id ON reviews(vehicle_id);
CREATE INDEX idx_reviews_customer_id ON reviews(customer_id);
CREATE INDEX idx_reviews_rating ON reviews(rating);
```

#### loyalty_transactions

```sql
CREATE TABLE loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  points_change INTEGER NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('earned', 'redeemed', 'expired', 'adjusted')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_loyalty_transactions_customer_id ON loyalty_transactions(customer_id);
CREATE INDEX idx_loyalty_transactions_created_at ON loyalty_transactions(created_at);
```

#### seasonal_pricing

```sql
CREATE TABLE seasonal_pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  multiplier DECIMAL(5, 2) NOT NULL CHECK (multiplier >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seasonal_pricing_dates ON seasonal_pricing(start_date, end_date);
CREATE INDEX idx_seasonal_pricing_active ON seasonal_pricing(is_active);
```

#### drivers

```sql
CREATE TABLE drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  license_number TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'assigned', 'off_duty')),
  availability JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_drivers_status ON drivers(status);
CREATE INDEX idx_drivers_phone ON drivers(phone);
```

#### maintenance_records

```sql
CREATE TABLE maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  maintenance_type TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_maintenance_vehicle_id ON maintenance_records(vehicle_id);
CREATE INDEX idx_maintenance_dates ON maintenance_records(start_date, end_date);
CREATE INDEX idx_maintenance_status ON maintenance_records(status);
```

#### gps_locations

```sql
CREATE TABLE gps_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_gps_locations_vehicle_id ON gps_locations(vehicle_id);
CREATE INDEX idx_gps_locations_booking_id ON gps_locations(booking_id);
CREATE INDEX idx_gps_locations_recorded_at ON gps_locations(recorded_at DESC);
```

#### support_tickets

```sql
CREATE TABLE support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  internal_notes JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_customer_id ON support_tickets(customer_id);
CREATE INDEX idx_support_tickets_status ON support_tickets(status);
CREATE INDEX idx_support_tickets_priority ON support_tickets(priority);
```

#### webhooks

```sql
CREATE TABLE webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  provider TEXT NOT NULL CHECK (provider IN ('paystack', 'flutterwave')),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhooks_booking_id ON webhooks(booking_id);
CREATE INDEX idx_webhooks_provider ON webhooks(provider);
CREATE INDEX idx_webhooks_created_at ON webhooks(created_at DESC);
```

#### partners

```sql
CREATE TABLE partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_email TEXT UNIQUE NOT NULL,
  contact_phone TEXT,
  commission_rate DECIMAL(5, 2) NOT NULL DEFAULT 0 CHECK (commission_rate >= 0 AND commission_rate <= 100),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_partners_status ON partners(status);
```

#### activity_logs

```sql
CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('create', 'update', 'delete', 'approve', 'cancel')),
  resource_type TEXT NOT NULL,
  resource_id UUID NOT NULL,
  changes JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_admin_id ON activity_logs(admin_id);
CREATE INDEX idx_activity_logs_resource ON activity_logs(resource_type, resource_id);
CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at DESC);
```

### Row Level Security (RLS) Policies

#### profiles Table

```sql
-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Customers can read their own profile
CREATE POLICY "Customers can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Customers can update their own profile
CREATE POLICY "Customers can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can update all profiles
CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
```

#### vehicles Table

```sql
-- Enable RLS
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;

-- Everyone can view available vehicles
CREATE POLICY "Anyone can view available vehicles"
  ON vehicles FOR SELECT
  USING (is_available = TRUE);

-- Admins can view all vehicles
CREATE POLICY "Admins can view all vehicles"
  ON vehicles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can insert vehicles
CREATE POLICY "Admins can insert vehicles"
  ON vehicles FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can update vehicles
CREATE POLICY "Admins can update vehicles"
  ON vehicles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can delete vehicles
CREATE POLICY "Admins can delete vehicles"
  ON vehicles FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
```

#### bookings Table

```sql
-- Enable RLS
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- Customers can view their own bookings
CREATE POLICY "Customers can view own bookings"
  ON bookings FOR SELECT
  USING (customer_id = auth.uid());

-- Customers can create bookings
CREATE POLICY "Customers can create bookings"
  ON bookings FOR INSERT
  WITH CHECK (customer_id = auth.uid());

-- Customers can update their own pending bookings
CREATE POLICY "Customers can update own pending bookings"
  ON bookings FOR UPDATE
  USING (customer_id = auth.uid() AND status = 'pending');

-- Admins can view all bookings
CREATE POLICY "Admins can view all bookings"
  ON bookings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can update all bookings
CREATE POLICY "Admins can update all bookings"
  ON bookings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
```

#### reviews Table

```sql
-- Enable RLS
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Everyone can view reviews
CREATE POLICY "Anyone can view reviews"
  ON reviews FOR SELECT
  USING (TRUE);

-- Customers can create reviews for their own bookings
CREATE POLICY "Customers can create reviews for own bookings"
  ON reviews FOR INSERT
  WITH CHECK (
    customer_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM bookings
      WHERE id = booking_id AND customer_id = auth.uid() AND status = 'completed'
    )
  );

-- Customers can update their own reviews
CREATE POLICY "Customers can update own reviews"
  ON reviews FOR UPDATE
  USING (customer_id = auth.uid());

-- Admins can delete reviews
CREATE POLICY "Admins can delete reviews"
  ON reviews FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
```

#### loyalty_transactions Table

```sql
-- Enable RLS
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;

-- Customers can view their own transactions
CREATE POLICY "Customers can view own loyalty transactions"
  ON loyalty_transactions FOR SELECT
  USING (customer_id = auth.uid());

-- Admins can view all transactions
CREATE POLICY "Admins can view all loyalty transactions"
  ON loyalty_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- System can insert transactions (via service role)
-- No policy needed for service role operations
```

#### Admin-Only Tables

```sql
-- seasonal_pricing, drivers, maintenance_records, partners, activity_logs
-- All follow the same pattern: Admin-only access

ALTER TABLE seasonal_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Admins can perform all operations
CREATE POLICY "Admins full access to seasonal_pricing"
  ON seasonal_pricing FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Repeat for other admin tables...
```

#### support_tickets Table

```sql
-- Enable RLS
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;

-- Customers can view their own tickets
CREATE POLICY "Customers can view own tickets"
  ON support_tickets FOR SELECT
  USING (customer_id = auth.uid());

-- Customers can create tickets
CREATE POLICY "Customers can create tickets"
  ON support_tickets FOR INSERT
  WITH CHECK (customer_id = auth.uid());

-- Admins can view all tickets
CREATE POLICY "Admins can view all tickets"
  ON support_tickets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can update all tickets
CREATE POLICY "Admins can update all tickets"
  ON support_tickets FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
```

### Database Functions and Triggers

#### Auto-update updated_at Timestamp

```sql
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vehicles_updated_at
  BEFORE UPDATE ON vehicles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Repeat for other tables...
```

#### Generate Booking Reference Number

```sql
CREATE OR REPLACE FUNCTION generate_booking_reference()
RETURNS TRIGGER AS $$
BEGIN
  NEW.reference_number = 'HR-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_booking_reference
  BEFORE INSERT ON bookings
  FOR EACH ROW
  WHEN (NEW.reference_number IS NULL)
  EXECUTE FUNCTION generate_booking_reference();
```

#### Calculate Loyalty Tier

```sql
CREATE OR REPLACE FUNCTION calculate_loyalty_tier(points INTEGER)
RETURNS TEXT AS $$
BEGIN
  IF points >= 10000 THEN
    RETURN 'platinum';
  ELSIF points >= 5000 THEN
    RETURN 'gold';
  ELSIF points >= 2000 THEN
    RETURN 'silver';
  ELSE
    RETURN 'bronze';
  END IF;
END;
$$ LANGUAGE plpgsql;
```

#### Update Loyalty Tier on Points Change

```sql
CREATE OR REPLACE FUNCTION update_loyalty_tier()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE profiles
  SET loyalty_tier = calculate_loyalty_tier(loyalty_points)
  WHERE id = NEW.customer_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_tier_on_transaction
  AFTER INSERT ON loyalty_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_loyalty_tier();
```

### TypeScript Type Definitions

```typescript
// types/database.types.ts (generated from Supabase CLI)

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          phone: string | null;
          full_name: string;
          role: "customer" | "admin";
          loyalty_points: number;
          loyalty_tier: "bronze" | "silver" | "gold" | "platinum";
          preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          phone?: string | null;
          full_name: string;
          role?: "customer" | "admin";
          loyalty_points?: number;
          loyalty_tier?: "bronze" | "silver" | "gold" | "platinum";
          preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          phone?: string | null;
          full_name?: string;
          role?: "customer" | "admin";
          loyalty_points?: number;
          loyalty_tier?: "bronze" | "silver" | "gold" | "platinum";
          preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      vehicles: {
        Row: {
          id: string;
          brand: string;
          model: string;
          year: number;
          type: "sedan" | "suv" | "limousine" | "luxury";
          passengers: number;
          transmission: "automatic" | "manual";
          price_per_day: number;
          description: string | null;
          specifications: Json;
          is_featured: boolean;
          is_available: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          brand: string;
          model: string;
          year: number;
          type: "sedan" | "suv" | "limousine" | "luxury";
          passengers: number;
          transmission: "automatic" | "manual";
          price_per_day: number;
          description?: string | null;
          specifications?: Json;
          is_featured?: boolean;
          is_available?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          brand?: string;
          model?: string;
          year?: number;
          type?: "sedan" | "suv" | "limousine" | "luxury";
          passengers?: number;
          transmission?: "automatic" | "manual";
          price_per_day?: number;
          description?: string | null;
          specifications?: Json;
          is_featured?: boolean;
          is_available?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      bookings: {
        Row: {
          id: string;
          reference_number: string;
          customer_id: string;
          vehicle_id: string;
          driver_id: string | null;
          start_date: string;
          end_date: string;
          base_price: number;
          extras_price: number;
          seasonal_multiplier: number;
          loyalty_discount: number;
          total_amount: number;
          status:
            | "pending"
            | "confirmed"
            | "active"
            | "completed"
            | "cancelled";
          chauffeur_requested: boolean;
          guest_info: Json;
          partner_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          reference_number?: string;
          customer_id: string;
          vehicle_id: string;
          driver_id?: string | null;
          start_date: string;
          end_date: string;
          base_price: number;
          extras_price?: number;
          seasonal_multiplier?: number;
          loyalty_discount?: number;
          total_amount: number;
          status?:
            | "pending"
            | "confirmed"
            | "active"
            | "completed"
            | "cancelled";
          chauffeur_requested?: boolean;
          guest_info?: Json;
          partner_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          reference_number?: string;
          customer_id?: string;
          vehicle_id?: string;
          driver_id?: string | null;
          start_date?: string;
          end_date?: string;
          base_price?: number;
          extras_price?: number;
          seasonal_multiplier?: number;
          loyalty_discount?: number;
          total_amount?: number;
          status?:
            | "pending"
            | "confirmed"
            | "active"
            | "completed"
            | "cancelled";
          chauffeur_requested?: boolean;
          guest_info?: Json;
          partner_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      // Additional table types...
    };
    Views: {
      // View types if any
    };
    Functions: {
      calculate_loyalty_tier: {
        Args: { points: number };
        Returns: string;
      };
    };
    Enums: {
      // Enum types if any
    };
  };
}
```

## Correctness Properties

_A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees._

### Property 1: Authentication Session Creation

_For any_ valid user credentials (email/password or phone/OTP), successful authentication should create a valid session with appropriate user role information stored in the profile.

**Validates: Requirements 1.1, 1.2, 1.5, 1.6**

### Property 2: Admin Route Authorization

_For any_ user attempting to access an admin route, access should be granted if and only if the user has admin role privileges.

**Validates: Requirements 1.7, 26.3**

### Property 3: Protected Route Authentication

_For any_ unauthenticated request to a protected route, the middleware should reject the request and redirect to login.

**Validates: Requirements 1.8**

### Property 4: Session Persistence

_For any_ authenticated session, the session state should persist across page navigations without requiring re-authentication.

**Validates: Requirements 1.10**

### Property 5: Vehicle Filtering Correctness

_For any_ combination of filters (brand, type, price range, passenger capacity, transmission), the returned vehicle list should contain only vehicles that match all applied filter criteria.

**Validates: Requirements 3.2, 3.3, 3.4, 3.5, 3.6**

### Property 6: Real-Time Availability Reflection

_For any_ vehicle, the availability badge should accurately reflect whether the vehicle has any confirmed or active bookings for the current date range.

**Validates: Requirements 3.8**

### Property 7: Unavailable Date Blocking

_For any_ vehicle and date selection, dates that have confirmed or active bookings should be blocked and unselectable in the booking calendar.

**Validates: Requirements 5.2, 35.4**

### Property 8: Loyalty Points Automatic Discount

_For any_ customer with sufficient loyalty points at checkout, the platform should automatically apply a discount equal to the redeemable point value.

**Validates: Requirements 5.6, 9.3**

### Property 9: Booking Form Validation

_For any_ booking form submission, invalid data (according to Zod schema) should be rejected with appropriate error messages, and valid data should be accepted.

**Validates: Requirements 5.11, 26.5**

### Property 10: Booking State Preservation

_For any_ booking wizard navigation (forward or backward between steps), all previously entered data should be preserved and displayed when returning to a step.

**Validates: Requirements 5.12**

### Property 11: Payment Completion Creates Booking

_For any_ successful payment completion, the platform should create a confirmed booking record with all booking details stored in the database.

**Validates: Requirements 5.13**

### Property 12: Payment Initialization

_For any_ valid booking data and selected payment provider, payment initialization should return a valid payment reference or authorization URL.

**Validates: Requirements 6.4**

### Property 13: Webhook Signature Verification

_For any_ incoming webhook, the platform should accept webhooks with valid signatures and reject webhooks with invalid signatures.

**Validates: Requirements 6.6**

### Property 14: Webhook Confirmation Updates Booking

_For any_ verified payment webhook, the platform should update the corresponding booking status to confirmed and store the webhook event in the webhooks table.

**Validates: Requirements 6.7, 6.8**

### Property 15: Loyalty Points Award Calculation

_For any_ confirmed booking, the platform should award loyalty points equal to exactly 2% of the total booking amount (rounded appropriately).

**Validates: Requirements 6.12, 9.1, 9.2**

### Property 16: Review Submission and Storage

_For any_ completed booking, a customer should be able to submit a review with rating (1-5) and comment, which should be stored in the reviews table with all required fields.

**Validates: Requirements 8.2, 8.3, 8.4**

### Property 17: Average Rating Calculation

_For any_ vehicle with reviews, the calculated average rating should equal the sum of all ratings divided by the number of reviews.

**Validates: Requirements 8.7**

### Property 18: Review Validation

_For any_ review submission, reviews with invalid data (rating outside 1-5 range, missing required fields) should be rejected.

**Validates: Requirements 8.9, 30.13**

### Property 19: Duplicate Review Prevention

_For any_ booking, attempting to submit a second review should be rejected, ensuring only one review exists per booking.

**Validates: Requirements 8.10**

### Property 20: Loyalty Transaction Recording

_For any_ loyalty points change (earned, redeemed, adjusted), a transaction record should be created with timestamp, points change amount, and transaction type.

**Validates: Requirements 9.6**

### Property 21: Non-Negative Loyalty Balance

_For any_ loyalty points operation, the resulting balance should never be negative—operations that would result in negative balances should be rejected.

**Validates: Requirements 9.8**

### Property 22: Chauffeur Fee Addition

_For any_ booking with chauffeur service selected, the total price should include the base vehicle price plus the chauffeur fee.

**Validates: Requirements 11.2**

### Property 23: Chauffeur Request Storage

_For any_ booking with chauffeur service requested, the booking record should store the chauffeur_requested flag as true.

**Validates: Requirements 11.3**

### Property 24: Blocked Dates Calculation

_For any_ vehicle, the blocked dates should include all dates that fall within the date range of any confirmed or active booking for that vehicle.

**Validates: Requirements 19.6**

### Property 25: Double Booking Prevention

_For any_ vehicle, attempting to create a booking with dates that overlap with an existing confirmed or active booking should be rejected.

**Validates: Requirements 19.7, 45.2**

### Property 26: Booking Confirmation Email Content

_For any_ confirmed booking, the confirmation email should contain the booking reference number, start date, end date, vehicle details, and total amount.

**Validates: Requirements 21.1, 21.6**

### Property 27: Booking Cancellation Email

_For any_ cancelled booking, a cancellation email should be sent to the customer.

**Validates: Requirements 21.2**

### Property 28: Booking Confirmation SMS Content

_For any_ confirmed booking, the confirmation SMS should contain the booking reference number.

**Validates: Requirements 22.1, 22.4**

### Property 29: Chauffeur Assignment SMS

_For any_ booking with assigned chauffeur, an SMS containing driver details should be sent to the customer.

**Validates: Requirements 22.3**

### Property 30: Customer Booking Access Control

_For any_ customer, they should be able to access only their own bookings and not bookings belonging to other customers.

**Validates: Requirements 26.2**

### Property 31: XSS Sanitization

_For any_ user-generated content (review comments, support ticket descriptions), XSS payloads should be sanitized before storage and display.

**Validates: Requirements 26.6**

### Property 32: Past Date Rejection

_For any_ booking date selection, selecting a start date in the past should be rejected.

**Validates: Requirements 35.3**

### Property 33: Date Range Validation

_For any_ booking date selection, the end date must be equal to or after the start date, otherwise the selection should be rejected.

**Validates: Requirements 35.8**

### Property 34: Rental Days Calculation

_For any_ booking with start date and end date, the number of rental days should equal the difference between end date and start date (inclusive or exclusive based on business rules).

**Validates: Requirements 35.6**

### Property 35: Booking Extras Price Addition

_For any_ booking with selected extras, the total price should equal the base price plus the sum of all extra prices plus any seasonal multiplier minus any loyalty discount.

**Validates: Requirements 41.6, 41.7**

### Property 36: Unique Booking Reference

_For any_ two bookings, their reference numbers should be unique—no two bookings should have the same reference number.

**Validates: Requirements 42.2**

### Property 37: Cancellation Refund Calculation

_For any_ booking cancellation, the refund amount should be calculated based on the cancellation timing: full refund if within allowed timeframe, reduced refund with fees if outside timeframe.

**Validates: Requirements 47.4, 47.5, 47.6**

### Property 38: Loyalty Points Refund on Cancellation

_For any_ cancelled booking where loyalty points were redeemed, the redeemed points should be refunded back to the customer's balance.

**Validates: Requirements 47.9**

### Property 39: Maintenance Blocks Availability

_For any_ vehicle with an active maintenance record, the vehicle should be marked as unavailable and should not be bookable for dates within the maintenance period.

**Validates: Requirements 48.4**

### Property 40: Maintenance Booking Conflict Prevention

_For any_ vehicle, attempting to schedule maintenance for dates that overlap with existing confirmed bookings should be rejected.

**Validates: Requirements 48.8**

### Property 41: Authentication Rate Limiting

_For any_ user, attempting more than 5 authentication attempts within 15 minutes should result in rate limit rejection.

**Validates: Requirements 53.1**

### Property 42: Booking Creation Rate Limiting

_For any_ customer, attempting to create more than 3 bookings within 1 hour should result in rate limit rejection.

**Validates: Requirements 53.2**

## Error Handling

### Error Handling Strategy

The platform implements comprehensive error handling at multiple layers to ensure graceful degradation and clear user feedback.

#### Client-Side Error Handling

**Form Validation Errors**

- React Hook Form captures validation errors before submission
- Zod schemas provide type-safe validation with custom error messages
- Errors display inline below form fields with red text and icons
- Submit buttons remain disabled until all validation passes

**Network Errors**

- TanStack Query automatically retries failed requests (3 attempts with exponential backoff)
- Network errors display toast notifications with retry options
- Offline detection shows banner with "You're offline" message
- Failed mutations preserve form data for retry after reconnection

**Component Errors**

- React Error Boundaries catch component rendering errors
- Error boundaries display fallback UI with error message and reset button
- Errors log to monitoring service for admin review
- Development mode shows detailed error stack traces

#### Server-Side Error Handling

**Server Action Errors**

- All Server Actions return ActionResult type with success/error states
- Database errors map to user-friendly messages
- Validation errors include field-specific details
- Authentication errors redirect to login with return URL

**API Route Errors**

- Webhook endpoints validate signatures before processing
- Invalid webhooks return 401 with error details logged
- Payment provider errors map to user-friendly messages
- Rate limit errors return 429 with retry-after header

**Database Errors**

- RLS policy violations return 403 Forbidden
- Unique constraint violations return specific error messages
- Foreign key violations prevent orphaned records
- Check constraint violations provide validation feedback

#### Error Response Format

```typescript
// Standardized error response
interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    field?: string;
    details?: Record<string, any>;
  };
}
```

#### Error Categories

**Authentication Errors**

- Invalid credentials: "Email or password is incorrect"
- Expired session: Redirect to login with return URL
- Insufficient permissions: "You don't have permission to access this resource"
- Rate limit exceeded: "Too many login attempts. Please try again in 15 minutes"

**Booking Errors**

- Vehicle unavailable: "This vehicle is not available for the selected dates"
- Invalid dates: "End date must be after start date"
- Past dates: "Cannot book dates in the past"
- Double booking: "This vehicle is already booked for these dates"

**Payment Errors**

- Payment failed: "Payment was declined. Please try a different payment method"
- Webhook verification failed: Log error, don't update booking
- Network timeout: "Payment is processing. We'll send confirmation when complete"

**Data Validation Errors**

- Missing required fields: "This field is required"
- Invalid format: "Please enter a valid email address"
- Out of range: "Rating must be between 1 and 5"
- Duplicate entry: "A review already exists for this booking"

## Testing Strategy

### Testing Approach

The Hilton-Rides platform implements a comprehensive testing strategy combining unit tests, integration tests, property-based tests, and end-to-end tests.

### Property-Based Testing

**Library Selection**

- Use `fast-check` for JavaScript/TypeScript property-based testing
- Integrates seamlessly with Vitest test runner
- Provides generators for common data types and custom generators

**Configuration**

- Minimum 100 iterations per property test (due to randomization)
- Seed-based reproducibility for failed test cases
- Shrinking to find minimal failing examples

**Property Test Tag Format**

Each property test MUST include a comment tag referencing the design document property:

```
Feature: hilton-rides, Property {number}: {property_text}
```

**Example Property Tests**

```typescript
import { describe, it, expect } from "vitest";
import { fc } from "fast-check";

describe("Property Tests", () => {
  it("Property 15: Loyalty Points Award Calculation - Feature: hilton-rides, Property 15: For any confirmed booking, the platform should award loyalty points equal to exactly 2% of the total booking amount", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.float({ min: 100, max: 100000, noNaN: true }),
        async (bookingAmount) => {
          const expectedPoints = Math.floor(bookingAmount * 0.02);
          const awardedPoints = await awardLoyaltyPoints(bookingAmount);
          expect(awardedPoints).toBe(expectedPoints);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("Property 25: Double Booking Prevention - Feature: hilton-rides, Property 25: For any vehicle, attempting to create a booking with dates that overlap with an existing confirmed or active booking should be rejected", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.date({
          min: new Date(),
          max: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        }),
        fc.integer({ min: 1, max: 30 }),
        async (vehicleId, startDate, duration) => {
          const endDate = new Date(
            startDate.getTime() + duration * 24 * 60 * 60 * 1000,
          );

          const firstBooking = await createBooking({
            vehicleId,
            startDate,
            endDate,
          });

          expect(firstBooking.success).toBe(true);

          const overlapStart = new Date(
            startDate.getTime() + 1 * 24 * 60 * 60 * 1000,
          );
          const overlapEnd = new Date(
            endDate.getTime() + 1 * 24 * 60 * 60 * 1000,
          );

          const secondBooking = await createBooking({
            vehicleId,
            startDate: overlapStart,
            endDate: overlapEnd,
          });

          expect(secondBooking.success).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });
});
```

### Unit Testing

**Scope**

- Utility functions (date calculations, currency formatting, validation)
- Service layer methods (loyalty calculations, availability checks)
- Component logic (form validation, state management)
- Database functions and triggers

**Testing Library**

- Vitest for test runner (fast, ESM-native)
- Testing Library for React component testing
- MSW (Mock Service Worker) for API mocking

**Unit Test Balance**

- Focus on specific examples and edge cases
- Avoid writing too many unit tests - property tests handle comprehensive input coverage
- Unit tests complement property tests by testing concrete scenarios

### Integration Testing

**Scope**

- Server Actions with database interactions
- Payment provider integrations
- Email and SMS sending
- Webhook processing
- Real-time subscriptions

**Test Database**

- Use Supabase local development instance
- Reset database between test suites
- Seed test data for consistent scenarios

### End-to-End Testing

**Library Selection**

- Playwright for E2E testing (fast, reliable, multi-browser)
- Test against local development environment
- Run in CI/CD pipeline before deployment

**Critical User Flows**

1. User registration and login
2. Vehicle browsing and filtering
3. Complete booking flow (5 steps)
4. Payment processing
5. Booking confirmation and email receipt
6. Review submission
7. Admin vehicle management
8. Admin booking approval

### Test Coverage Goals

**Coverage Targets**

- Overall code coverage: 70% minimum
- Critical paths (booking, payment): 90% minimum
- Server Actions: 80% minimum
- Utility functions: 95% minimum

**Coverage Exclusions**

- UI component styling
- Third-party library code
- Generated types
- Configuration files

### Continuous Integration

**CI Pipeline**

1. Run linting (ESLint, TypeScript)
2. Run unit tests
3. Run integration tests
4. Run property-based tests
5. Run E2E tests (on main branch only)
6. Generate coverage report
7. Deploy to preview environment

**Test Execution Time**

- Unit tests: < 30 seconds
- Integration tests: < 2 minutes
- Property tests: < 5 minutes
- E2E tests: < 10 minutes
- Total CI time: < 20 minutes

### Dual Testing Approach

The platform uses both unit tests and property-based tests as complementary strategies:

**Unit Tests**

- Verify specific examples and edge cases
- Test integration points between components
- Validate error conditions with known inputs
- Provide concrete documentation of expected behavior

**Property-Based Tests**

- Verify universal properties across all inputs
- Provide comprehensive input coverage through randomization
- Catch edge cases that developers might not think of
- Validate correctness properties from the design document

Together, unit tests catch concrete bugs while property tests verify general correctness, ensuring comprehensive test coverage.
