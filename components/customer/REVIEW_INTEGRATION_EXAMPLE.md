# Review System Integration Example

## Integrating Review Modal into Customer Dashboard

### Example: Adding Review Button to Completed Bookings

```tsx
"use client";

import { useState } from "react";
import { ReviewModal } from "@/components/customer/review-modal";
import { Button } from "@/components/ui/button";

interface BookingCardProps {
  booking: {
    id: string;
    status: string;
    vehicle: {
      id: string;
      brand: string;
      model: string;
    };
  };
}

export function BookingCard({ booking }: BookingCardProps) {
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const isCompleted = booking.status === "completed";

  return (
    <div className="booking-card">
      {/* Booking details... */}

      {isCompleted && (
        <>
          <Button
            onClick={() => setIsReviewModalOpen(true)}
            className="bg-[#D4AF37] text-black hover:bg-[#D4AF37]/90"
          >
            Write a Review
          </Button>

          <ReviewModal
            bookingId={booking.id}
            vehicleName={`${booking.vehicle.brand} ${booking.vehicle.model}`}
            isOpen={isReviewModalOpen}
            onClose={() => setIsReviewModalOpen(false)}
            onSuccess={() => {
              // Optionally refresh booking data or show success message
              console.log("Review submitted successfully!");
            }}
          />
        </>
      )}
    </div>
  );
}
```

## Integrating Reviews Section into Vehicle Details Page

### Example: Replace existing reviews section

```tsx
// In app/(customer)/vehicles/[id]/page.tsx

import { ReviewsSection } from "@/components/customer/reviews-section";

export default function VehicleDetailsPage() {
  const vehicleId = params.id as string;

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Vehicle details... */}

      {/* Replace the existing reviews section with: */}
      <div className="mb-12">
        <ReviewsSection vehicleId={vehicleId} />
      </div>
    </div>
  );
}
```

## Checking if User Has Already Reviewed

```tsx
"use client";

import { useEffect, useState } from "react";
import { getCustomerReviewForBooking } from "@/lib/actions/reviews";

export function BookingReviewStatus({ bookingId }: { bookingId: string }) {
  const [hasReviewed, setHasReviewed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkReview() {
      const result = await getCustomerReviewForBooking(bookingId);
      if (result.success && result.data?.review) {
        setHasReviewed(true);
      }
      setLoading(false);
    }
    checkReview();
  }, [bookingId]);

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      {hasReviewed ? (
        <p className="text-green-600">✓ You've reviewed this booking</p>
      ) : (
        <Button onClick={() => openReviewModal()}>Write a Review</Button>
      )}
    </div>
  );
}
```

## Server-Side Review Fetching

```tsx
// Server Component example
import {
  getVehicleReviews,
  calculateAverageRating,
} from "@/lib/actions/reviews";

export default async function VehicleReviewsServer({
  vehicleId,
}: {
  vehicleId: string;
}) {
  const reviewsResult = await getVehicleReviews(vehicleId);
  const ratingResult = await calculateAverageRating(vehicleId);

  if (!reviewsResult.success || !ratingResult.success) {
    return <div>Failed to load reviews</div>;
  }

  const { reviews } = reviewsResult.data!;
  const { averageRating, totalReviews } = ratingResult.data!;

  return (
    <div>
      <h2>
        Average Rating: {averageRating.toFixed(1)} ({totalReviews} reviews)
      </h2>
      {reviews.map((review) => (
        <div key={review.id}>{/* Render review */}</div>
      ))}
    </div>
  );
}
```

## Triggering Review Modal After Booking Completion

```tsx
// In a booking completion flow or webhook handler
import { toast } from "sonner";

async function handleBookingCompletion(bookingId: string) {
  // Update booking status to completed
  await updateBookingStatus(bookingId, "completed");

  // Show toast notification with review prompt
  toast.success("Booking completed!", {
    description: "How was your experience? Leave a review!",
    action: {
      label: "Review",
      onClick: () => {
        // Open review modal
        setReviewModalOpen(true);
      },
    },
  });
}
```

## Real-time Review Updates

```tsx
"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { ReviewsSection } from "@/components/customer/reviews-section";

export function LiveReviewsSection({ vehicleId }: { vehicleId: string }) {
  const supabase = createClient();

  useEffect(() => {
    // Subscribe to new reviews for this vehicle
    const channel = supabase
      .channel(`reviews:${vehicleId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "reviews",
          filter: `vehicle_id=eq.${vehicleId}`,
        },
        (payload) => {
          console.log("New review added:", payload);
          // Trigger re-fetch or update state
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [vehicleId, supabase]);

  return <ReviewsSection vehicleId={vehicleId} />;
}
```

## Best Practices

1. **Always check booking status** before showing review button
2. **Verify review doesn't exist** to prevent duplicate submission attempts
3. **Show loading states** during review submission
4. **Provide feedback** with toast notifications
5. **Refresh data** after successful review submission
6. **Handle errors gracefully** with user-friendly messages
7. **Use optimistic updates** for better UX when possible
