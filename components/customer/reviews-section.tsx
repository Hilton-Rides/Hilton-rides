/**
 * Reviews Section Component
 *
 * Displays aggregated rating and list of individual reviews for a vehicle.
 * Requirements: 8.5, 8.6, 8.8
 */

"use client";

import { useEffect, useState } from "react";
import { RatingDisplay } from "./rating-display";
import { ReviewCard } from "./review-card";
import {
  getVehicleReviews,
  calculateAverageRating,
} from "@/lib/actions/reviews";

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  customer: {
    full_name: string;
  };
}

interface ReviewsSectionProps {
  vehicleId: string;
}

export function ReviewsSection({ vehicleId }: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchReviews() {
      setLoading(true);

      // Fetch reviews
      const reviewsResult = await getVehicleReviews(vehicleId);
      if (reviewsResult.success && reviewsResult.data) {
        setReviews(reviewsResult.data.reviews as any);
      }

      // Calculate average rating
      const ratingResult = await calculateAverageRating(vehicleId);
      if (ratingResult.success && ratingResult.data) {
        setAverageRating(ratingResult.data.averageRating);
        setTotalReviews(ratingResult.data.totalReviews);
      }

      setLoading(false);
    }

    fetchReviews();
  }, [vehicleId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-surface-muted rounded animate-pulse w-48" />
        <div className="h-32 bg-surface-muted rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Aggregated Rating */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-text-primary">Reviews & Ratings</h2>
        {totalReviews > 0 && (
          <RatingDisplay
            averageRating={averageRating}
            totalReviews={totalReviews}
            size="lg"
          />
        )}
      </div>

      {/* Reviews List */}
      {reviews.length > 0 ? (
        <div className="space-y-4">
          {reviews.map((review) => (
            <ReviewCard
              key={review.id}
              customerName={review.customer.full_name}
              rating={review.rating}
              comment={review.comment}
              createdAt={review.created_at}
            />
          ))}
        </div>
      ) : (
        <div className="p-8 bg-surface-raised border border-border rounded-lg shadow-sm text-center">
          <p className="text-text-muted">No reviews yet</p>
          <p className="text-sm text-text-muted mt-2">
            Be the first to review this vehicle
          </p>
        </div>
      )}
    </div>
  );
}
