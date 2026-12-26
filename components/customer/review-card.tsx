/**
 * Review Card Component
 *
 * Displays individual review with customer name, rating, date, and comment.
 * Requirements: 8.5, 8.6, 8.8
 */

import { Star } from "lucide-react";
import { formatLongDate } from "@/lib/format/locale";

interface ReviewCardProps {
  customerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export function ReviewCard({
  customerName,
  rating,
  comment,
  createdAt,
}: ReviewCardProps) {
  const formattedDate = formatLongDate(createdAt);
  const initials = customerName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="p-6 bg-surface-raised border border-border rounded-lg shadow-sm">
      {/* Header with customer info and rating */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          {/* Customer Avatar */}
          <div className="w-12 h-12 bg-accent-gold rounded-full flex items-center justify-center">
            <span className="text-text-primary font-bold text-sm">{initials}</span>
          </div>

          {/* Customer Name and Date */}
          <div>
            <p className="font-semibold text-text-primary">{customerName}</p>
            <p className="text-sm text-text-muted">{formattedDate}</p>
          </div>
        </div>

        {/* Star Rating */}
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`h-4 w-4 ${
                star <= rating
                  ? "fill-accent-gold text-accent-gold"
                  : "text-text-muted"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Comment */}
      {comment && (
        <p className="text-text-muted leading-relaxed">{comment}</p>
      )}
    </div>
  );
}
