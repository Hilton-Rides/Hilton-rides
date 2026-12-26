/**
 * Payment Server Actions
 *
 * Server-side actions for payment initialization, verification, and processing.
 * Requirements: 6.4, 6.9
 */

"use server";

import { createClient } from "@/lib/supabase/server";
import { PaymentService } from "@/lib/services/payment.service";
import { initializePaymentForBooking } from "@/lib/payments/initialize";
import type { PaymentProvider, WebhookInsert } from "@/types/database.types";
import type {
  PaymentInitResponse,
  PaymentVerificationResponse,
} from "@/types/payment.types";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Initialize Payment Action
 *
 * The amount is read on the server from the booking's immutable price
 * snapshot (amount due now under the booking's payment plan); no client
 * amount is accepted. Requirements: 9.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.10
 */
export async function initializePayment(
  bookingId: string,
  provider: PaymentProvider = "paystack",
): Promise<ActionResult<PaymentInitResponse>> {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { success: false, error: "Authentication required" };
    }

    // Ownership is enforced by the customer_id filter (and RLS).
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*, customer:profiles!bookings_customer_id_fkey(email)")
      .eq("id", bookingId)
      .eq("customer_id", user.id)
      .single();

    if (bookingError || !booking) {
      return { success: false, error: "Booking not found" };
    }
    const b = booking as any;
    const customerEmail = b.customer?.email || user.email || "";

    const result = await initializePaymentForBooking({
      booking: b,
      customerEmail,
      customerId: user.id,
      provider: provider || "paystack",
    });
    if (!result.success) return { success: false, error: result.error };
    return { success: true, data: result.data };
  } catch (error) {
    console.error("Unexpected error in initializePayment:", error);
    return {
      success: false,
      error: "An unexpected error occurred while initializing payment",
    };
  }
}

/**
 * Verify Payment Action
 * Calls provider API to verify transaction status
 * Requirements: 6.9
 */
export async function verifyPayment(
  reference: string,
  provider: PaymentProvider,
): Promise<ActionResult<PaymentVerificationResponse>> {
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

    // Verify payment with provider
    const verificationResponse = await PaymentService.verifyPayment(
      provider,
      reference,
    );

    if (!verificationResponse.success) {
      return {
        success: false,
        error:
          verificationResponse.message ||
          "Payment verification failed with provider",
        data: verificationResponse,
      };
    }

    // Find booking by payment reference (payments table; RLS limits to own)
    const { data: paymentRow } = await (supabase as any)
      .from("payments")
      .select("booking_id")
      .eq("reference", reference)
      .maybeSingle();

    const { data: bookings, error: bookingError } = paymentRow
      ? await supabase
          .from("bookings")
          .select("*")
          .eq("customer_id", user.id)
          .eq("id", paymentRow.booking_id)
      : { data: null, error: null };

    if (bookingError || !bookings || bookings.length === 0) {
      return {
        success: false,
        error: "Booking not found for this payment reference",
        data: verificationResponse,
      };
    }

    const booking = bookings[0];

    // Check if booking is already confirmed
    // @ts-ignore - Supabase type inference issue
    if (booking.status === "confirmed") {
      return {
        success: true,
        data: verificationResponse,
      };
    }

    // Server-only confirmation after provider verification
    const { confirmVerifiedBooking } = await import("@/lib/booking/transition");

    // Confirm booking
    // @ts-ignore - Supabase type inference issue
    const confirmResult = await confirmVerifiedBooking(booking.id);

    if (!confirmResult.ok) {
      return {
        success: false,
        error: "Failed to confirm booking",
        data: verificationResponse,
      };
    }

    return {
      success: true,
      data: verificationResponse,
    };
  } catch (error) {
    console.error("Unexpected error in verifyPayment:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while verifying payment",
    };
  }
}

/**
 * Get Payment Status Action
 * Retrieves payment status for a booking
 */
export async function getPaymentStatus(bookingId: string): Promise<
  ActionResult<{
    status: string;
    reference?: string;
    provider?: PaymentProvider;
  }>
> {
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

    // Fetch booking
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .eq("customer_id", user.id)
      .single();

    if (bookingError || !booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    const { data: latest } = await (supabase as any)
      .from("payments")
      .select("reference, provider")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      success: true,
      data: {
        // @ts-ignore - Supabase type inference issue
        status: booking.status,
        reference: latest?.reference,
        provider: latest?.provider,
      },
    };
  } catch (error) {
    console.error("Unexpected error in getPaymentStatus:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching payment status",
    };
  }
}

/**
 * Store Webhook Event Action
 * Stores webhook event in database for audit trail
 * This is called from webhook route handlers
 */
export async function storeWebhookEvent(
  bookingId: string | null,
  provider: PaymentProvider,
  eventType: string,
  payload: Record<string, unknown>,
  verified: boolean,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const webhookData: WebhookInsert = {
      booking_id: bookingId,
      provider,
      event_type: eventType,
      payload: payload as any,
      verified,
    };

    const { error } = await supabase
      .from("webhooks")
      // @ts-ignore - Supabase type inference issue
      .insert(webhookData);

    if (error) {
      console.error("Error storing webhook event:", error);
      return {
        success: false,
        error: "Failed to store webhook event",
      };
    }

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in storeWebhookEvent:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while storing webhook event",
    };
  }
}
