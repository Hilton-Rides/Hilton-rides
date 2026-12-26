/**
 * Customer Server Actions
 *
 * Server-side actions for customer management (admin only).
 * Requirements: 15.2, 15.3, 15.4, 15.5, 15.6
 */

"use server";

import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import type { Profile } from "@/types/database.types";
import type { BookingWithDetails } from "@/types/booking.types";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Customer with booking history
 */
export interface CustomerWithDetails extends Profile {
  bookings: BookingWithDetails[];
  totalBookings: number;
  totalSpent: number;
}

/**
 * Get All Customers (Admin Only)
 * Retrieves all customer profiles with filtering
 * Requirements: 15.2, 15.6
 */
export async function getAllCustomers(filters?: {
  searchTerm?: string;
}): Promise<ActionResult<{ customers: Profile[] }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("customers.read", "getAllCustomers");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Build query - fetch all customers (non-admin users)
    let query = supabase
      .from("profiles")
      .select("*")
      .eq("role", "customer")
      .order("created_at", { ascending: false });

    const { data: customers, error: customersError } = await query;

    if (customersError) {
      console.error("Error fetching customers:", customersError);
      return {
        success: false,
        error: "Failed to fetch customers",
      };
    }

    // Apply search filter on client side if provided
    let filteredCustomers = customers || [];
    if (filters?.searchTerm && filteredCustomers) {
      const searchLower = filters.searchTerm.toLowerCase();
      filteredCustomers = filteredCustomers.filter((customer: any) => {
        return (
          customer.full_name?.toLowerCase().includes(searchLower) ||
          customer.email?.toLowerCase().includes(searchLower) ||
          customer.phone?.toLowerCase().includes(searchLower)
        );
      });
    }

    return {
      success: true,
      data: { customers: filteredCustomers },
    };
  } catch (error) {
    console.error("Unexpected error in getAllCustomers:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching customers",
    };
  }
}

/**
 * Get Customer Details (Admin Only)
 * Retrieves detailed customer information including booking history
 * Requirements: 15.3, 15.4, 15.5
 */
export async function getCustomerDetails(
  customerId: string,
): Promise<ActionResult<{ customer: CustomerWithDetails }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("customers.read", "getCustomerDetails");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Fetch customer profile
    const { data: customer, error: customerError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", customerId)
      .single<Profile>();

    if (customerError || !customer) {
      return {
        success: false,
        error: "Customer not found",
      };
    }

    // Fetch customer bookings with related data
    const { data: bookings, error: bookingsError } = await supabase
      .from("bookings")
      .select(
        `
        *,
        vehicle:vehicles(*),
        customer:profiles!bookings_customer_id_fkey(*),
        driver:drivers(*),
        extras:booking_extras(*)
      `,
      )
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    if (bookingsError) {
      console.error("Error fetching customer bookings:", bookingsError);
      return {
        success: false,
        error: "Failed to fetch customer bookings",
      };
    }

    // Calculate total spent
    const totalSpent = (bookings || []).reduce(
      (sum, booking: any) => sum + booking.total_amount,
      0,
    );

    const customerWithDetails: CustomerWithDetails = {
      ...customer,
      bookings: (bookings as any) || [],
      totalBookings: bookings?.length || 0,
      totalSpent,
    };

    return {
      success: true,
      data: { customer: customerWithDetails },
    };
  } catch (error) {
    console.error("Unexpected error in getCustomerDetails:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching customer details",
    };
  }
}
