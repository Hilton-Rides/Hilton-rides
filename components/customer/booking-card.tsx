"use client";

/**
 * Booking Card Component
 *
 * Displays booking summary with status badge, vehicle details, dates, and action buttons.
 * Requirements: 7.10
 */

import {
  Calendar,
  Car,
  MapPin,
  Clock,
  Eye,
  Navigation,
  Star,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { BookingWithDetails } from "@/types/booking.types";
import { formatCurrency } from "@/lib/utils/currency";
import { formatLongDate } from "@/lib/format/locale";
import type { BookingStatus } from "@/types/database.types";

interface BookingCardProps {
  booking: BookingWithDetails;
  onViewDetails: (bookingId: string) => void;
  onTrack?: (bookingId: string) => void;
  onReview?: (bookingId: string) => void;
}

export function BookingCard({
  booking,
  onViewDetails,
  onTrack,
  onReview,
}: BookingCardProps) {
  const isActive = booking.status === "active";
  const isCompleted = booking.status === "completed";

  // Status badge configuration
  const statusConfig: Record<
    BookingStatus,
    {
      variant: "default" | "success" | "warning" | "destructive" | "secondary";
      label: string;
    }
  > = {
    pending: { variant: "warning", label: "Pending Payment" },
    confirmed: { variant: "success", label: "Confirmed" },
    active: { variant: "success", label: "Active" },
    completed: { variant: "secondary", label: "Completed" },
    cancelled: { variant: "destructive", label: "Cancelled" },
  };

  const status = statusConfig[booking.status];

  return (
    <Card className="overflow-hidden border-border bg-card/50 backdrop-blur-sm transition-all hover:border-accent-gold/50 hover:shadow-lg">
      <CardContent className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          {/* Left Section - Vehicle Info */}
          <div className="flex-1 space-y-3">
            {/* Header with Status */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  {booking.vehicle.brand} {booking.vehicle.model}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Ref: {booking.reference_number}
                </p>
              </div>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>

            {/* Booking Details */}
            <div className="grid gap-2 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>
                  {formatLongDate(booking.start_date)} -{" "}
                  {formatLongDate(booking.end_date)}
                </span>
              </div>

              <div className="flex items-center gap-2 text-muted-foreground">
                <Car className="h-4 w-4" />
                <span>
                  {booking.vehicle.type} • {booking.vehicle.passengers}{" "}
                  passengers
                </span>
              </div>

              {booking.chauffeur_requested && booking.driver && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>Chauffeur: {booking.driver.full_name}</span>
                </div>
              )}

              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>
                  Booked on {formatLongDate(booking.created_at)}
                </span>
              </div>
            </div>

            {/* Total Amount */}
            <div className="pt-2 border-t border-border">
              <p className="text-sm text-muted-foreground">Total Amount</p>
              <p className="text-2xl font-bold text-accent-gold">
                {formatCurrency(booking.total_amount)}
              </p>
            </div>
          </div>

          {/* Right Section - Action Buttons */}
          <div className="flex flex-row gap-2 sm:flex-col sm:items-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onViewDetails(booking.id)}
              className="flex-1 sm:flex-none"
            >
              <Eye className="mr-2 h-4 w-4" />
              View Details
            </Button>

            {isActive && onTrack && (
              <Button
                variant="default"
                size="sm"
                onClick={() => onTrack(booking.id)}
                className="flex-1 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90 sm:flex-none"
              >
                <Navigation className="mr-2 h-4 w-4" />
                Track
              </Button>
            )}

            {isCompleted && onReview && (
              <Button
                variant="default"
                size="sm"
                onClick={() => onReview(booking.id)}
                className="flex-1 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90 sm:flex-none"
              >
                <Star className="mr-2 h-4 w-4" />
                Review
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
