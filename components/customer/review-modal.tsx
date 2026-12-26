"use client";

/**
 * Review Modal Component
 *
 * Modal for submitting reviews for completed bookings.
 * Requirements: 8.1, 8.2, 8.3
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Star } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ReviewSchema,
  type ReviewInput,
} from "@/lib/validations/review.schema";
import { submitReview } from "@/lib/actions/reviews";

interface ReviewModalProps {
  bookingId: string;
  vehicleName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ReviewModal({
  bookingId,
  vehicleName,
  isOpen,
  onClose,
  onSuccess,
}: ReviewModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ReviewInput>({
    resolver: zodResolver(ReviewSchema),
    defaultValues: {
      bookingId,
      rating: 0,
      comment: "",
    },
  });

  const currentRating = watch("rating");

  const handleRatingClick = (rating: number) => {
    setValue("rating", rating, { shouldValidate: true });
  };

  const onSubmit = async (data: ReviewInput) => {
    setIsSubmitting(true);

    try {
      const result = await submitReview(data);

      if (result.success) {
        toast.success("Review submitted successfully!", {
          description: "Thank you for your feedback.",
        });
        onSuccess?.();
        onClose();
      } else {
        toast.error("Failed to submit review", {
          description: result.error || "Please try again.",
        });
      }
    } catch (error) {
      console.error("Error submitting review:", error);
      toast.error("An unexpected error occurred", {
        description: "Please try again later.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-accent-gold">
            Rate Your Experience
          </DialogTitle>
          <DialogDescription className="text-text-muted">
            Share your experience with {vehicleName}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Star Rating Input */}
          <div className="space-y-2">
            <Label htmlFor="rating" className="text-text-primary">
              Rating <span className="text-destructive">*</span>
            </Label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleRatingClick(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(null)}
                  className="transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-accent-gold rounded"
                  aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                >
                  <Star
                    className={`h-10 w-10 transition-colors ${
                      star <= (hoveredRating || currentRating)
                        ? "fill-accent-gold text-accent-gold"
                        : "text-text-muted"
                    }`}
                  />
                </button>
              ))}
            </div>
            {errors.rating && (
              <p className="text-sm text-destructive">{errors.rating.message}</p>
            )}
          </div>

          {/* Comment Textarea */}
          <div className="space-y-2">
            <Label htmlFor="comment" className="text-text-primary">
              Comment (Optional)
            </Label>
            <Textarea
              id="comment"
              placeholder="Share your thoughts about the vehicle and service..."
              rows={5}
              {...register("comment")}
              className="resize-none"
            />
            {errors.comment && (
              <p className="text-sm text-destructive">{errors.comment.message}</p>
            )}
            <p className="text-xs text-text-muted">Maximum 1000 characters</p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="border-accent-gold/20 bg-transparent text-text-primary hover:bg-accent-gold/10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || currentRating === 0}
              className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
            >
              {isSubmitting ? "Submitting..." : "Submit Review"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
