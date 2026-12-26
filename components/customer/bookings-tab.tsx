"use client";

/**
 * Bookings Tab Component
 *
 * Displays customer bookings with status badges, action buttons, and GPS tracking.
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.10
 */

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BookingCard } from "./booking-card";
import { BookingDetailsModal } from "./booking-details-modal";
import { GPSTracker } from "./gps-tracker";
import { ReviewModal } from "./review-modal";
import { getCustomerBookings } from "@/lib/actions/bookings";
import type { BookingWithDetails } from "@/types/booking.types";
import Link from "next/link";
import { CalendarX, Loader2 } from "lucide-react";
import { StateView } from "@/components/ui/state-view";

interface BookingsTabProps {}

export function BookingsTab({}: BookingsTabProps) {
  const [bookings, setBookings] = useState<BookingWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] =
    useState<BookingWithDetails | null>(null);
  const [trackingBooking, setTrackingBooking] =
    useState<BookingWithDetails | null>(null);
  const [reviewBooking, setReviewBooking] = useState<BookingWithDetails | null>(
    null,
  );
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  // Fetch bookings
  const fetchBookings = async () => {
    setIsLoading(true);
    try {
      const result = await getCustomerBookings();
      if (result.success && result.data) {
        setBookings(result.data.bookings);
      } else {
        toast.error("Failed to load bookings", {
          description: result.error || "Please try again.",
        });
      }
    } catch (error) {
      console.error("Error fetching bookings:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // Handle view details
  const handleViewDetails = (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (booking) {
      setSelectedBooking(booking);
      setShowDetailsModal(true);
    }
  };

  // Handle track booking
  const handleTrack = (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (booking) {
      setTrackingBooking(booking);
    }
  };

  // Handle review booking
  const handleReview = (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (booking) {
      setReviewBooking(booking);
    }
  };

  // Handle booking cancelled
  const handleBookingCancelled = () => {
    fetchBookings();
  };

  // Handle review submitted
  const handleReviewSubmitted = () => {
    setReviewBooking(null);
    toast.success("Review submitted successfully", {
      description: "Thank you for your feedback!",
    });
  };

  // Categorize bookings
  const activeBookings = bookings.filter((b) => b.status === "active");
  const upcomingBookings = bookings.filter((b) => b.status === "confirmed");
  const pastBookings = bookings.filter(
    (b) => b.status === "completed" || b.status === "cancelled",
  );

  if (isLoading) {
    return (
      <StateView
        kind="loading"
        title="Loading your bookings"
        icon={<Loader2 className="size-6 animate-spin" />}
      />
    );
  }

  if (bookings.length === 0) {
    return (
      <StateView
        kind="empty"
        title="You don't have any bookings yet."
        description="Browse our luxury vehicles and make your first reservation!"
        icon={<CalendarX className="size-6" />}
        action={
          <Link
            href="/vehicles"
            className="btn-primary inline-flex min-h-11 items-center justify-center rounded-lg px-6 py-3 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Browse the fleet
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* GPS Tracking for Active Booking */}
      {trackingBooking && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-foreground">
              Live Tracking
            </h2>
            <button
              onClick={() => setTrackingBooking(null)}
              className="min-h-11 text-sm text-text-muted hover:text-text-primary"
            >
              Close Tracking
            </button>
          </div>
          <GPSTracker
            bookingId={trackingBooking.id}
            vehicleId={trackingBooking.vehicle_id}
          />
        </div>
      )}

      {/* Active Bookings */}
      {activeBookings.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">
            Active Rentals
          </h2>
          <div className="space-y-4">
            {activeBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onViewDetails={handleViewDetails}
                onTrack={handleTrack}
              />
            ))}
          </div>
        </div>
      )}

      {/* Upcoming Bookings */}
      {upcomingBookings.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">
            Upcoming Bookings
          </h2>
          <div className="space-y-4">
            {upcomingBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onViewDetails={handleViewDetails}
              />
            ))}
          </div>
        </div>
      )}

      {/* Past Bookings */}
      {pastBookings.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">
            Past Bookings
          </h2>
          <div className="space-y-4">
            {pastBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onViewDetails={handleViewDetails}
                onReview={
                  booking.status === "completed" ? handleReview : undefined
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      <BookingDetailsModal
        booking={selectedBooking}
        isOpen={showDetailsModal}
        onClose={() => {
          setShowDetailsModal(false);
          setSelectedBooking(null);
        }}
        onCancelled={handleBookingCancelled}
      />

      {/* Review Modal */}
      {reviewBooking && (
        <ReviewModal
          bookingId={reviewBooking.id}
          vehicleName={`${reviewBooking.vehicle?.brand || ""} ${reviewBooking.vehicle?.model || ""}`}
          isOpen={!!reviewBooking}
          onClose={() => setReviewBooking(null)}
          onSuccess={handleReviewSubmitted}
        />
      )}
    </div>
  );
}
