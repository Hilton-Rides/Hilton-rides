/**
 * Support Ticket Server Actions
 *
 * Server-side actions for support ticket management.
 * Requirements: 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 26.6
 */

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { sanitizeSupportTicket } from "@/lib/utils/sanitize";
import { contactFormRateLimit } from "@/lib/utils/rate-limit";
import {
  sendNewTicketNotificationToAdmin,
  EmailService,
} from "@/lib/services/email.service";
import type {
  SupportTicket,
  SupportTicketInsert,
  SupportTicketStatus,
  SupportTicketPriority,
} from "@/types/database.types";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Support ticket with customer details
 */
export interface SupportTicketWithDetails extends SupportTicket {
  customer?: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
  };
}

/**
 * Get All Support Tickets (Admin Only)
 * Retrieves all support tickets with filtering
 * Requirements: 18.2, 18.8
 */
export async function getAllSupportTickets(filters?: {
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  searchTerm?: string;
}): Promise<ActionResult<{ tickets: SupportTicketWithDetails[] }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("support.respond", "getAllSupportTickets");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Build query
    let query = supabase
      .from("support_tickets")
      .select(
        `
        *,
        customer:profiles!support_tickets_customer_id_fkey(id, full_name, email, phone)
      `,
      )
      .order("created_at", { ascending: false });

    // Apply status filter
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    // Apply priority filter
    if (filters?.priority) {
      query = query.eq("priority", filters.priority);
    }

    const { data: tickets, error: ticketsError } = await query;

    if (ticketsError) {
      console.error("Error fetching support tickets:", ticketsError);
      return {
        success: false,
        error: "Failed to fetch support tickets",
      };
    }

    // Apply search filter on client side if provided
    let filteredTickets = (tickets as any) || [];
    if (filters?.searchTerm && filteredTickets) {
      const searchLower = filters.searchTerm.toLowerCase();
      filteredTickets = filteredTickets.filter(
        (ticket: SupportTicketWithDetails) =>
          ticket.subject?.toLowerCase().includes(searchLower) ||
          ticket.description?.toLowerCase().includes(searchLower) ||
          ticket.customer?.full_name?.toLowerCase().includes(searchLower) ||
          ticket.customer?.email?.toLowerCase().includes(searchLower),
      );
    }

    return {
      success: true,
      data: { tickets: filteredTickets },
    };
  } catch (error) {
    console.error("Unexpected error in getAllSupportTickets:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching support tickets",
    };
  }
}

/**
 * Get Support Ticket Details (Admin Only)
 * Retrieves detailed support ticket information
 * Requirements: 18.5
 */
export async function getSupportTicketDetails(
  ticketId: string,
): Promise<ActionResult<{ ticket: SupportTicketWithDetails }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("support.respond", "getSupportTicketDetails");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Fetch ticket with customer details
    const { data: ticket, error: ticketError } = await supabase
      .from("support_tickets")
      .select(
        `
        *,
        customer:profiles!support_tickets_customer_id_fkey(id, full_name, email, phone)
      `,
      )
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      return {
        success: false,
        error: "Support ticket not found",
      };
    }

    return {
      success: true,
      data: { ticket: ticket as any },
    };
  } catch (error) {
    console.error("Unexpected error in getSupportTicketDetails:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error:
        "An unexpected error occurred while fetching support ticket details",
    };
  }
}

/**
 * Create Support Ticket (Customer)
 * Creates a new support ticket
 * Requirements: 18.3, 18.4, 26.6
 */
export async function createSupportTicket(
  data: Omit<
    SupportTicketInsert,
    "id" | "customer_id" | "created_at" | "updated_at"
  >,
): Promise<ActionResult<{ ticket: SupportTicket }>> {
  try {
    const supabase = await createClient();

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "Authentication required",
      };
    }

    // Sanitize description to prevent XSS attacks (Requirement: 26.6)
    const sanitizedDescription = sanitizeSupportTicket(data.description);

    // Create ticket
    const { data: ticket, error: createError } = await (supabase as any)
      .from("support_tickets")
      .insert({
        ...data,
        description: sanitizedDescription,
        customer_id: user.id,
      })
      .select()
      .single();

    if (createError || !ticket) {
      console.error("Error creating support ticket:", createError);
      return {
        success: false,
        error: "Failed to create support ticket",
      };
    }

    revalidatePath("/admin/support");

    return {
      success: true,
      data: { ticket },
    };
  } catch (error) {
    console.error("Unexpected error in createSupportTicket:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while creating the support ticket",
    };
  }
}

const contactFormSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional(),
  subject: z.string().trim().min(5).max(200),
  message: z.string().trim().min(10).max(5000),
});

/**
 * Submit Contact Form (Authenticated Customer)
 * Validates the contact form input on the server and creates a support ticket.
 * Applies rate limiting to prevent spam (3 submissions per hour per user).
 * Requirements: 58.1-58.7, 18.3, 26.6, 53.1, 53.2, 53.3, 53.4
 */
export async function submitContactForm(
  input: z.infer<typeof contactFormSchema>,
): Promise<ActionResult<{ ticketId: string }>> {
  const parsed = contactFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid form data",
    };
  }

  const { name, email, phone, subject, message } = parsed.data;

  // Rate limiting check - 3 submissions per hour per user
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const identifier = user?.id || email;
  const { success: rateLimitSuccess, remaining } =
    await contactFormRateLimit.limit(identifier);

  if (!rateLimitSuccess) {
    return {
      success: false,
      error: `Too many submissions. You can submit ${remaining} more message(s) this hour.`,
    };
  }

  const description = [
    message,
    "",
    "--- Contact details ---",
    `Name: ${name}`,
    `Email: ${email}`,
    phone ? `Phone: ${phone}` : null,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const result = await createSupportTicket({
    subject,
    description,
    status: "open",
    priority: "medium",
  } as Parameters<typeof createSupportTicket>[0]);

  if (!result.success || !result.data) {
    return { success: false, error: result.error };
  }

  // Send admin notification email
  try {
    await sendNewTicketNotificationToAdmin({
      ticketId: result.data.ticket.id,
      subject,
      description,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      priority: "medium",
    });
  } catch (emailError) {
    // Don't fail the request if email fails - ticket was already created
    console.error("Failed to send admin notification:", emailError);
  }

  return { success: true, data: { ticketId: result.data.ticket.id } };
}

/**
 * Update Support Ticket Status (Admin Only)
 * Updates the status of a support ticket and sends email notification
 * Requirements: 18.5, 18.7
 */
export async function updateSupportTicketStatus(
  ticketId: string,
  status: SupportTicketStatus,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("support.manage", "updateSupportTicketStatus");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Get ticket with customer details before updating
    const { data: ticket, error: ticketError } = await supabase
      .from("support_tickets")
      .select(
        `
        *,
        customer:profiles!support_tickets_customer_id_fkey(id, full_name, email, phone)
      `,
      )
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      return {
        success: false,
        error: "Support ticket not found",
      };
    }

    // Update ticket status
    const { error: updateError } = await supabase
      .from("support_tickets")
      // @ts-ignore - Supabase type inference issue
      .update({ status })
      .eq("id", ticketId);

    if (updateError) {
      console.error("Error updating support ticket status:", updateError);
      return {
        success: false,
        error: "Failed to update support ticket status",
      };
    }

    // Send email notification to customer
    try {
      const ticketWithCustomer = ticket as any;
      if (ticketWithCustomer.customer?.email) {
        await EmailService.sendTicketStatusUpdate(
          ticketWithCustomer.customer.email,
          ticketWithCustomer.customer.full_name,
          ticketWithCustomer.subject,
          status,
        );
      }
    } catch (emailError) {
      console.error("Error sending ticket status email:", emailError);
      // Don't fail the request if email fails
    }

    revalidatePath("/admin/support");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in updateSupportTicketStatus:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error:
        "An unexpected error occurred while updating the support ticket status",
    };
  }
}

/**
 * Add Internal Note to Support Ticket (Admin Only)
 * Adds an internal note to a support ticket
 * Requirements: 18.6
 */
export async function addSupportTicketNote(
  ticketId: string,
  note: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("support.respond", "addSupportTicketNote");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", guard.userId)
      .single();

    // Get current ticket
    const { data: ticket, error: ticketError } = await supabase
      .from("support_tickets")
      .select("internal_notes")
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      return {
        success: false,
        error: "Support ticket not found",
      };
    }

    // Append new note to internal notes
    const currentNotes = ((ticket as any).internal_notes as any) || {
      notes: [],
    };
    const newNote = {
      note,
      admin_name: (profile as any)?.full_name,
      admin_id: guard.userId,
      created_at: new Date().toISOString(),
    };

    const updatedNotes = {
      notes: [...(currentNotes.notes || []), newNote],
    };

    // Update ticket with new note
    const { error: updateError } = await supabase
      .from("support_tickets")
      // @ts-ignore - Supabase type inference issue
      .update({ internal_notes: updatedNotes })
      .eq("id", ticketId);

    if (updateError) {
      console.error("Error adding support ticket note:", updateError);
      return {
        success: false,
        error: "Failed to add note to support ticket",
      };
    }

    revalidatePath("/admin/support");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in addSupportTicketNote:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while adding the note",
    };
  }
}
