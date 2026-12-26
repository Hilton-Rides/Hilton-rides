/**
 * Rating Display Component
 *
 * Displays aggregated star rating with total review count.
 * Requirements: 8.5, 8.6
 */

import { Star } from "lucide-react";

interface RatingDisplayProps {
  averageRating: number;
  totalReviews: number;
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
}

export function RatingDisplay({
  averageRating,
  totalReviews,
  size = "md",
  showCount = true,
}: RatingDisplayProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-5 w-5",
    lg: "h-6 w-6",
  };

  const textSizeClasses = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg",
  };

  const starSize = sizeClasses[size];
  const textSize = textSizeClasses[size];

  // Round to nearest 0.5 for display
  const displayRating = Math.round(averageRating * 2) / 2;

  return (
    <div className="flex items-center gap-2">
      {/* Stars */}
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= Math.floor(displayRating);
          const isHalf =
            star === Math.ceil(displayRating) && displayRating % 1 !== 0;

          return (
            <div key={star} className="relative">
              {isHalf ? (
                <>
                  {/* Half-filled star */}
                  <Star className={`${starSize} text-text-muted`} />
                  <div className="absolute inset-0 overflow-hidden w-1/2">
                    <Star
                      className={`${starSize} fill-accent-gold text-accent-gold`}
                    />
                  </div>
                </>
              ) : (
                <Star
                  className={`${starSize} ${
                    isFilled
                      ? "fill-accent-gold text-accent-gold"
                      : "text-text-muted"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Rating Number */}
      <span className={`${textSize} font-semibold text-text-primary`}>
        {averageRating.toFixed(1)}
      </span>

      {/* Review Count */}
      {showCount && (
        <span className={`${textSize} text-text-muted`}>
          ({totalReviews} {totalReviews === 1 ? "review" : "reviews"})
        </span>
      )}
    </div>
  );
}
