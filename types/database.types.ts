/**
 * Database Types for Hilton-Rides Platform
 * Generated from Supabase schema: supabase/migrations/001_initial_schema.sql
 *
 * This file contains TypeScript type definitions for all database tables,
 * enums, and helper types for type-safe database operations.
 *
 * Requirements: 32.2, 32.3, 32.9
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// ============================================================================
// ENUMS
// ============================================================================

export type UserRole = "customer" | "admin";
export type LoyaltyTier = "bronze" | "silver" | "gold" | "platinum";
export type VehicleType = "sedan" | "suv" | "limousine" | "luxury";
export type VehicleStatus = "available" | "reserved" | "rented" | "maintenance" | "inactive";
export type TransmissionType = "automatic" | "manual";
export type BookingStatus =
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled";
export type DriverStatus = "available" | "assigned" | "off_duty";
export type MaintenanceStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "cancelled";
export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "closed";
export type SupportTicketPriority = "low" | "medium" | "high" | "urgent";
export type PaymentProvider = "paystack" | "flutterwave";
export type LoyaltyTransactionType =
  | "earned"
  | "redeemed"
  | "expired"
  | "adjusted";
export type ExtraType =
  | "child_seat"
  | "insurance"
  | "wifi"
  | "gps"
  | "phone_charger";
export type AdminActionType =
  | "create"
  | "update"
  | "delete"
  | "approve"
  | "cancel"
  | "assign"
  | "revoke"
  | "refund";
export type PartnerStatus = "active" | "inactive" | "suspended";

// ============================================================================
// DATABASE INTERFACE
// ============================================================================

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          phone: string | null;
          full_name: string;
          role: UserRole;
          loyalty_points: number;
          loyalty_tier: LoyaltyTier;
          preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          phone?: string | null;
          full_name: string;
          role?: UserRole;
          loyalty_points?: number;
          loyalty_tier?: LoyaltyTier;
          preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          phone?: string | null;
          full_name?: string;
          role?: UserRole;
          loyalty_points?: number;
          loyalty_tier?: LoyaltyTier;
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
          type: VehicleType;
          passengers: number;
          transmission: TransmissionType;
          price_per_day: number;
          description: string | null;
          specifications: Json;
          is_featured: boolean;
          is_available: boolean;
          category_id: string | null;
          status: VehicleStatus;
          luggage_capacity: number | null;
          fuel_type: string | null;
          air_conditioning: boolean;
          features: Json;
          chauffeur_available: boolean;
          self_drive_available: boolean;
          buffer_minutes: number | null;
          current_slug: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          brand: string;
          model: string;
          year: number;
          type: VehicleType;
          passengers: number;
          transmission: TransmissionType;
          price_per_day: number;
          description?: string | null;
          specifications?: Json;
          is_featured?: boolean;
          is_available?: boolean;
          category_id?: string | null;
          status?: VehicleStatus;
          luggage_capacity?: number | null;
          fuel_type?: string | null;
          air_conditioning?: boolean;
          features?: Json;
          chauffeur_available?: boolean;
          self_drive_available?: boolean;
          buffer_minutes?: number | null;
          current_slug?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          brand?: string;
          model?: string;
          year?: number;
          type?: VehicleType;
          passengers?: number;
          transmission?: TransmissionType;
          price_per_day?: number;
          description?: string | null;
          specifications?: Json;
          is_featured?: boolean;
          is_available?: boolean;
          category_id?: string | null;
          status?: VehicleStatus;
          luggage_capacity?: number | null;
          fuel_type?: string | null;
          air_conditioning?: boolean;
          features?: Json;
          chauffeur_available?: boolean;
          self_drive_available?: boolean;
          buffer_minutes?: number | null;
          current_slug?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      vehicle_images: {
        Row: {
          id: string;
          vehicle_id: string;
          image_url: string;
          display_order: number;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          image_url: string;
          display_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          image_url?: string;
          display_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
      };
      vehicle_videos: {
        Row: {
          id: string;
          vehicle_id: string;
          video_url: string;
          thumbnail_url: string | null;
          display_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          video_url: string;
          thumbnail_url?: string | null;
          display_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          video_url?: string;
          thumbnail_url?: string | null;
          display_order?: number;
          created_at?: string;
        };
      };
      vehicle_categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          display_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      vehicle_slugs: {
        Row: {
          slug: string;
          vehicle_id: string;
          is_current: boolean;
          created_at: string;
        };
        Insert: {
          slug: string;
          vehicle_id: string;
          is_current?: boolean;
          created_at?: string;
        };
        Update: {
          slug?: string;
          vehicle_id?: string;
          is_current?: boolean;
          created_at?: string;
        };
      };
      drivers: {
        Row: {
          id: string;
          full_name: string;
          phone: string;
          license_number: string;
          status: DriverStatus;
          availability: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          phone: string;
          license_number: string;
          status?: DriverStatus;
          availability?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          phone?: string;
          license_number?: string;
          status?: DriverStatus;
          availability?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      seasonal_pricing: {
        Row: {
          id: string;
          name: string;
          start_date: string;
          end_date: string;
          multiplier: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          start_date: string;
          end_date: string;
          multiplier: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          start_date?: string;
          end_date?: string;
          multiplier?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      partners: {
        Row: {
          id: string;
          name: string;
          contact_email: string;
          contact_phone: string | null;
          commission_rate: number;
          status: PartnerStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          contact_email: string;
          contact_phone?: string | null;
          commission_rate?: number;
          status?: PartnerStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          contact_email?: string;
          contact_phone?: string | null;
          commission_rate?: number;
          status?: PartnerStatus;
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
          status: BookingStatus;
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
          status?: BookingStatus;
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
          status?: BookingStatus;
          chauffeur_requested?: boolean;
          guest_info?: Json;
          partner_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      booking_extras: {
        Row: {
          id: string;
          booking_id: string;
          extra_type: ExtraType;
          quantity: number;
          price: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          extra_type: ExtraType;
          quantity?: number;
          price: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          extra_type?: ExtraType;
          quantity?: number;
          price?: number;
          created_at?: string;
        };
      };
      reviews: {
        Row: {
          id: string;
          booking_id: string;
          customer_id: string;
          vehicle_id: string;
          rating: number;
          comment: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          customer_id: string;
          vehicle_id: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          customer_id?: string;
          vehicle_id?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
        };
      };
      loyalty_transactions: {
        Row: {
          id: string;
          customer_id: string;
          booking_id: string | null;
          points_change: number;
          transaction_type: LoyaltyTransactionType;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          booking_id?: string | null;
          points_change: number;
          transaction_type: LoyaltyTransactionType;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          booking_id?: string | null;
          points_change?: number;
          transaction_type?: LoyaltyTransactionType;
          description?: string | null;
          created_at?: string;
        };
      };
      maintenance_records: {
        Row: {
          id: string;
          vehicle_id: string;
          start_date: string;
          end_date: string;
          maintenance_type: string;
          notes: string | null;
          status: MaintenanceStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          start_date: string;
          end_date: string;
          maintenance_type: string;
          notes?: string | null;
          status?: MaintenanceStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          start_date?: string;
          end_date?: string;
          maintenance_type?: string;
          notes?: string | null;
          status?: MaintenanceStatus;
          created_at?: string;
          updated_at?: string;
        };
      };
      gps_locations: {
        Row: {
          id: string;
          vehicle_id: string;
          booking_id: string;
          latitude: number;
          longitude: number;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          booking_id: string;
          latitude: number;
          longitude: number;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          booking_id?: string;
          latitude?: number;
          longitude?: number;
          recorded_at?: string;
        };
      };
      support_tickets: {
        Row: {
          id: string;
          customer_id: string;
          subject: string;
          description: string;
          status: SupportTicketStatus;
          priority: SupportTicketPriority;
          internal_notes: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          subject: string;
          description: string;
          status?: SupportTicketStatus;
          priority?: SupportTicketPriority;
          internal_notes?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          subject?: string;
          description?: string;
          status?: SupportTicketStatus;
          priority?: SupportTicketPriority;
          internal_notes?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      webhooks: {
        Row: {
          id: string;
          booking_id: string | null;
          provider: PaymentProvider;
          event_type: string;
          payload: Json;
          verified: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id?: string | null;
          provider: PaymentProvider;
          event_type: string;
          payload: Json;
          verified?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string | null;
          provider?: PaymentProvider;
          event_type?: string;
          payload?: Json;
          verified?: boolean;
          created_at?: string;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          /** Legacy alias of actor_id, populated by getAllActivityLogs. */
          admin_id?: string | null;
          actor_roles: Json;
          action_type: AdminActionType;
          resource_type: string;
          resource_id: string;
          changes: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          actor_roles?: Json;
          action_type: AdminActionType;
          resource_type: string;
          resource_id: string;
          changes?: Json;
          created_at?: string;
        };
        /** audit_logs is immutable (migration 006); updates always fail. */
        Update: Record<string, never>;
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      calculate_loyalty_tier: {
        Args: {
          points: number;
        };
        Returns: LoyaltyTier;
      };
    };
    Enums: {
      [_ in never]: never;
    };
  };
}

// ============================================================================
// HELPER TYPES
// ============================================================================

// Table row types
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Vehicle = Database["public"]["Tables"]["vehicles"]["Row"];
export type VehicleImage =
  Database["public"]["Tables"]["vehicle_images"]["Row"];
export type VehicleVideo =
  Database["public"]["Tables"]["vehicle_videos"]["Row"];
export type VehicleCategory =
  Database["public"]["Tables"]["vehicle_categories"]["Row"];
export type VehicleSlug =
  Database["public"]["Tables"]["vehicle_slugs"]["Row"];
export type Driver = Database["public"]["Tables"]["drivers"]["Row"];
export type SeasonalPricing =
  Database["public"]["Tables"]["seasonal_pricing"]["Row"];
export type Partner = Database["public"]["Tables"]["partners"]["Row"];
export type Booking = Database["public"]["Tables"]["bookings"]["Row"];
export type BookingExtra =
  Database["public"]["Tables"]["booking_extras"]["Row"];
export type Review = Database["public"]["Tables"]["reviews"]["Row"];
export type LoyaltyTransaction =
  Database["public"]["Tables"]["loyalty_transactions"]["Row"];
export type MaintenanceRecord =
  Database["public"]["Tables"]["maintenance_records"]["Row"];
export type GPSLocation = Database["public"]["Tables"]["gps_locations"]["Row"];
export type SupportTicket =
  Database["public"]["Tables"]["support_tickets"]["Row"];
export type Webhook = Database["public"]["Tables"]["webhooks"]["Row"];
export type ActivityLog = Database["public"]["Tables"]["audit_logs"]["Row"];

// Insert types
export type ProfileInsert = Database["public"]["Tables"]["profiles"]["Insert"];
export type VehicleInsert = Database["public"]["Tables"]["vehicles"]["Insert"];
export type VehicleImageInsert =
  Database["public"]["Tables"]["vehicle_images"]["Insert"];
export type VehicleVideoInsert =
  Database["public"]["Tables"]["vehicle_videos"]["Insert"];
export type VehicleCategoryInsert =
  Database["public"]["Tables"]["vehicle_categories"]["Insert"];
export type VehicleSlugInsert =
  Database["public"]["Tables"]["vehicle_slugs"]["Insert"];
export type DriverInsert = Database["public"]["Tables"]["drivers"]["Insert"];
export type SeasonalPricingInsert =
  Database["public"]["Tables"]["seasonal_pricing"]["Insert"];
export type PartnerInsert = Database["public"]["Tables"]["partners"]["Insert"];
export type BookingInsert = Database["public"]["Tables"]["bookings"]["Insert"];
export type BookingExtraInsert =
  Database["public"]["Tables"]["booking_extras"]["Insert"];
export type ReviewInsert = Database["public"]["Tables"]["reviews"]["Insert"];
export type LoyaltyTransactionInsert =
  Database["public"]["Tables"]["loyalty_transactions"]["Insert"];
export type MaintenanceRecordInsert =
  Database["public"]["Tables"]["maintenance_records"]["Insert"];
export type GPSLocationInsert =
  Database["public"]["Tables"]["gps_locations"]["Insert"];
export type SupportTicketInsert =
  Database["public"]["Tables"]["support_tickets"]["Insert"];
export type WebhookInsert = Database["public"]["Tables"]["webhooks"]["Insert"];
export type ActivityLogInsert =
  Database["public"]["Tables"]["audit_logs"]["Insert"];

// Update types
export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];
export type VehicleUpdate = Database["public"]["Tables"]["vehicles"]["Update"];
export type VehicleImageUpdate =
  Database["public"]["Tables"]["vehicle_images"]["Update"];
export type VehicleVideoUpdate =
  Database["public"]["Tables"]["vehicle_videos"]["Update"];
export type VehicleCategoryUpdate =
  Database["public"]["Tables"]["vehicle_categories"]["Update"];
export type VehicleSlugUpdate =
  Database["public"]["Tables"]["vehicle_slugs"]["Update"];
export type DriverUpdate = Database["public"]["Tables"]["drivers"]["Update"];
export type SeasonalPricingUpdate =
  Database["public"]["Tables"]["seasonal_pricing"]["Update"];
export type PartnerUpdate = Database["public"]["Tables"]["partners"]["Update"];
export type BookingUpdate = Database["public"]["Tables"]["bookings"]["Update"];
export type BookingExtraUpdate =
  Database["public"]["Tables"]["booking_extras"]["Update"];
export type ReviewUpdate = Database["public"]["Tables"]["reviews"]["Update"];
export type LoyaltyTransactionUpdate =
  Database["public"]["Tables"]["loyalty_transactions"]["Update"];
export type MaintenanceRecordUpdate =
  Database["public"]["Tables"]["maintenance_records"]["Update"];
export type GPSLocationUpdate =
  Database["public"]["Tables"]["gps_locations"]["Update"];
export type SupportTicketUpdate =
  Database["public"]["Tables"]["support_tickets"]["Update"];
export type WebhookUpdate = Database["public"]["Tables"]["webhooks"]["Update"];
export type ActivityLogUpdate =
  Database["public"]["Tables"]["audit_logs"]["Update"];

// ============================================================================
// EXTENDED TYPES
// ============================================================================

/**
 * Vehicle with associated media (images and videos)
 * Used for displaying comprehensive vehicle information with galleries
 */
export interface VehicleWithMedia extends Vehicle {
  images: VehicleImage[];
  videos: VehicleVideo[];
  reviews?: Review[];
  averageRating?: number;
  reviewCount?: number;
}
