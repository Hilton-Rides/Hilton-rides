"use server";

/**
 * Partners Server Actions
 * Requirements: 46.1-46.7
 */

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type {
  Partner,
  PartnerInsert,
  PartnerUpdate,
} from "@/types/database.types";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Get all partners with optional filtering
 * Requirements: 46.1, 46.2
 */
export async function getAllPartners(filters?: {
  status?: string;
  searchTerm?: string;
}): Promise<ActionResult<{ partners: Partner[] }>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from("partners")
      .select("*")
      .order("created_at", { ascending: false });

    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    if (filters?.searchTerm) {
      query = query.or(
        `name.ilike.%${filters.searchTerm}%,contact_email.ilike.%${filters.searchTerm}%`,
      );
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching partners:", error);
      return { success: false, error: error.message };
    }

    return { success: true, data: { partners: data || [] } };
  } catch (error) {
    console.error("Error in getAllPartners:", error);
    return { success: false, error: "Failed to fetch partners" };
  }
}

/**
 * Get partner by ID with booking statistics
 * Requirements: 46.4, 46.5, 46.6
 */
export async function getPartnerById(id: string): Promise<
  ActionResult<{
    partner: Partner;
    bookingCount: number;
    totalCommission: number;
  }>
> {
  try {
    const supabase = await createClient();

    // Get partner
    const { data: partner, error: partnerError } = await supabase
      .from("partners")
      .select("*")
      .eq("id", id)
      .single();

    if (partnerError || !partner) {
      return { success: false, error: "Partner not found" };
    }

    // Get booking statistics
    const { data: bookings, error: bookingsError } = await supabase
      .from("bookings")
      .select("total_amount")
      .eq("partner_id", id)
      .in("status", ["confirmed", "active", "completed"]);

    if (bookingsError) {
      console.error("Error fetching partner bookings:", bookingsError);
      return { success: false, error: "Failed to fetch booking statistics" };
    }

    const bookingCount = bookings?.length || 0;
    const totalCommission =
      bookings?.reduce((sum, booking: any) => {
        return (
          sum + (booking.total_amount * (partner as any).commission_rate) / 100
        );
      }, 0) || 0;

    return {
      success: true,
      data: {
        partner,
        bookingCount,
        totalCommission,
      },
    };
  } catch (error) {
    console.error("Error in getPartnerById:", error);
    return { success: false, error: "Failed to fetch partner details" };
  }
}

/**
 * Create a new partner
 * Requirements: 46.2, 46.3, 46.7
 */
export async function createPartner(
  data: Omit<PartnerInsert, "id" | "created_at" | "updated_at">,
): Promise<ActionResult<Partner>> {
  try {
    const supabase = await createClient();

    // Check if email already exists
    const { data: existing } = await supabase
      .from("partners")
      .select("id")
      .eq("contact_email", data.contact_email)
      .single();

    if (existing) {
      return {
        success: false,
        error: "A partner with this email already exists",
      };
    }

    const { data: partner, error } = await supabase
      .from("partners")
      // @ts-ignore - Supabase type inference issue
      .insert(data)
      .select()
      .single();

    if (error) {
      console.error("Error creating partner:", error);
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/partners");

    return { success: true, data: partner };
  } catch (error) {
    console.error("Error in createPartner:", error);
    return { success: false, error: "Failed to create partner" };
  }
}

/**
 * Update a partner
 * Requirements: 46.2, 46.3, 46.7
 */
export async function updatePartner(
  id: string,
  data: PartnerUpdate,
): Promise<ActionResult<Partner>> {
  try {
    const supabase = await createClient();

    // If email is being updated, check for duplicates
    if (data.contact_email) {
      const { data: existing } = await supabase
        .from("partners")
        .select("id")
        .eq("contact_email", data.contact_email)
        .neq("id", id)
        .single();

      if (existing) {
        return {
          success: false,
          error: "A partner with this email already exists",
        };
      }
    }

    const { data: partner, error } = await supabase
      .from("partners")
      // @ts-ignore - Supabase type inference issue
      .update(data)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Error updating partner:", error);
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/partners");

    return { success: true, data: partner };
  } catch (error) {
    console.error("Error in updatePartner:", error);
    return { success: false, error: "Failed to update partner" };
  }
}

/**
 * Delete a partner
 * Requirements: 46.2
 */
export async function deletePartner(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Check if partner has associated bookings
    const { data: bookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("partner_id", id)
      .limit(1);

    if (bookings && bookings.length > 0) {
      return {
        success: false,
        error:
          "Cannot delete partner with existing bookings. Consider marking as inactive instead.",
      };
    }

    const { error } = await supabase.from("partners").delete().eq("id", id);

    if (error) {
      console.error("Error deleting partner:", error);
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/partners");

    return { success: true };
  } catch (error) {
    console.error("Error in deletePartner:", error);
    return { success: false, error: "Failed to delete partner" };
  }
}
