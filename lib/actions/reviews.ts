/**
 * Review Server Actions
 *
 * Server-side actions for review management, submission, and retrieval.
 * Requirements: 8.4, 8.5, 8.7, 26.6
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ReviewSchema } from "@/lib/validations/review.schema";
import { sanitizeReviewComment } from "@/lib/utils/sanitize";
import type { ReviewInput } from "@/lib/validations/review.schema";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Review with customer details
 */
interface ReviewWithCustomer {
  id: string;
  booking_id: string;
  customer_id: string;
  vehicle_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  customer: {
    full_name: string;
  };
}

/**
 * Submit Review Action
 * Creates a new review for a completed booking with duplicate check
 * Requirements: 8.4, 8.10
 */
export async function submitReview(
  input: ReviewInput,
): Promise<ActionResult<{ reviewId: string }>> {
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
        error: "You must be logged in to submit a review",
      };
    }

    // Validate input
    const validation = ReviewSchema.safeParse(input);
    if (!validation.success) {
      return {
        success: false,
        error: validation.error.issues[0]?.message || "Invalid review data",
      };
    }

    const { bookingId, rating, comment } = validation.data;

    // Sanitize comment to prevent XSS attacks (Requirement: 26.6)
    const sanitizedComment = comment ? sanitizeReviewComment(comment) : null;

    // Fetch booking to verify ownership and completion status
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, customer_id, vehicle_id, status")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    // Verify booking belongs to current user
    // @ts-ignore - Supabase type inference issue
    if (booking.customer_id !== user.id) {
      return {
        success: false,
        error: "You can only review your own bookings",
      };
    }

    // Verify booking is completed
    // @ts-ignore - Supabase type inference issue
    if (booking.status !== "completed") {
      return {
        success: false,
        error: "You can only review completed bookings",
      };
    }

    // Check for duplicate review (booking_id is unique in reviews table)
    const { data: existingReview, error: checkError } = await supabase
      .from("reviews")
      .select("id")
      .eq("booking_id", bookingId)
      .maybeSingle();

    if (checkError) {
      console.error("Error checking for existing review:", checkError);
      return {
        success: false,
        error: "Failed to check for existing review",
      };
    }

    if (existingReview) {
      return {
        success: false,
        error: "You have already submitted a review for this booking",
      };
    }

    // Create review record
    const { data: review, error: reviewError } = await supabase
      .from("reviews")
      .insert({
        booking_id: bookingId,
        customer_id: user.id,
        vehicle_id: (booking as any).vehicle_id,
        rating,
        comment: sanitizedComment,
      } as any)
      .select()
      .single();

    if (reviewError || !review) {
      console.error("Error creating review:", reviewError);
      return {
        success: false,
        error: "Failed to submit review. Please try again.",
      };
    }

    // Revalidate relevant paths
    revalidatePath("/dashboard");
    // @ts-ignore - Supabase type inference issue
    revalidatePath(`/vehicles/${booking.vehicle_id}`);

    return {
      success: true,
      data: { reviewId: (review as any).id },
    };
  } catch (error) {
    console.error("Unexpected error in submitReview:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while submitting the review",
    };
  }
}

/**
 * Get Vehicle Reviews Action
 * Retrieves all reviews for a specific vehicle with customer details
 * Requirements: 8.5, 8.6, 8.8
 */
export async function getVehicleReviews(
  vehicleId: string,
): Promise<ActionResult<{ reviews: ReviewWithCustomer[] }>> {
  try {
    const supabase = await createClient();

    // Fetch reviews with customer information
    const { data: reviews, error: reviewsError } = await supabase
      .from("reviews")
      .select(
        `
        id,
        booking_id,
        customer_id,
        vehicle_id,
        rating,
        comment,
        created_at,
        customer:profiles!reviews_customer_id_fkey(full_name)
      `,
      )
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false });

    if (reviewsError) {
      console.error("Error fetching reviews:", reviewsError);
      return {
        success: false,
        error: "Failed to fetch reviews",
      };
    }

    return {
      success: true,
      data: { reviews: reviews as any },
    };
  } catch (error) {
    console.error("Unexpected error in getVehicleReviews:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching reviews",
    };
  }
}

/**
 * Calculate Average Rating Action
 * Calculates the average rating for a specific vehicle
 * Requirements: 8.7
 */
export async function calculateAverageRating(
  vehicleId: string,
): Promise<ActionResult<{ averageRating: number; totalReviews: number }>> {
  try {
    const supabase = await createClient();

    // Fetch all ratings for the vehicle
    const { data: reviews, error: reviewsError } = await supabase
      .from("reviews")
      .select("rating")
      .eq("vehicle_id", vehicleId);

    if (reviewsError) {
      console.error("Error fetching ratings:", reviewsError);
      return {
        success: false,
        error: "Failed to calculate average rating",
      };
    }

    if (!reviews || reviews.length === 0) {
      return {
        success: true,
        data: {
          averageRating: 0,
          totalReviews: 0,
        },
      };
    }

    // Calculate average
    const totalRating = reviews.reduce(
      (sum, review: any) => sum + review.rating,
      0,
    );
    const averageRating = totalRating / reviews.length;

    return {
      success: true,
      data: {
        averageRating: Math.round(averageRating * 10) / 10, // Round to 1 decimal place
        totalReviews: reviews.length,
      },
    };
  } catch (error) {
    console.error("Unexpected error in calculateAverageRating:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while calculating average rating",
    };
  }
}

/**
 * Get Customer Review for Booking
 * Checks if customer has already reviewed a specific booking
 */
export async function getCustomerReviewForBooking(
  bookingId: string,
): Promise<ActionResult<{ review: ReviewWithCustomer | null }>> {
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

    // Fetch review if it exists
    const { data: review, error: reviewError } = await supabase
      .from("reviews")
      .select(
        `
        id,
        booking_id,
        customer_id,
        vehicle_id,
        rating,
        comment,
        created_at,
        customer:profiles!reviews_customer_id_fkey(full_name)
      `,
      )
      .eq("booking_id", bookingId)
      .eq("customer_id", user.id)
      .maybeSingle();

    if (reviewError) {
      console.error("Error fetching review:", reviewError);
      return {
        success: false,
        error: "Failed to fetch review",
      };
    }

    return {
      success: true,
      data: { review: review as any },
    };
  } catch (error) {
    console.error("Unexpected error in getCustomerReviewForBooking:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching review",
    };
  }
}
