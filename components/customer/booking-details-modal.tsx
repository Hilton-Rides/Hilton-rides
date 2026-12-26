"use client";

/**
 * Booking Details Modal Component
 *
 * Displays complete booking information with itemized pricing, receipt download, and cancel option.
 * Requirements: 7.10, 7.11
 */

import { useState } from "react";
import {
  Calendar,
  Car,
  MapPin,
  User,
  CreditCard,
  Download,
  XCircle,
  Package,
  Clock,
  CalendarPlus,
  FileText,
} from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import type { BookingWithDetails } from "@/types/booking.types";
import { formatCurrency } from "@/lib/utils/currency";
import { formatDateTime, formatLongDate } from "@/lib/format/locale";
import { cancelBooking } from "@/lib/actions/bookings";
import {
  generatePDFReceipt,
  downloadICSFile,
  getCancellationPolicy,
} from "@/lib/utils/booking-export";

interface BookingDetailsModalProps {
  booking: BookingWithDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onCancelled?: () => void;
}

export function BookingDetailsModal({
  booking,
  isOpen,
  onClose,
  onCancelled,
}: BookingDetailsModalProps) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showCancellationPolicy, setShowCancellationPolicy] = useState(false);

  if (!booking) return null;

  const canCancel =
    booking.status === "confirmed" || booking.status === "pending";

  const handleDownloadReceipt = () => {
    try {
      generatePDFReceipt(booking);
      toast.success("Receipt opened in new window");
    } catch (error) {
      toast.error("Failed to generate receipt");
    }
  };

  const handleAddToCalendar = () => {
    try {
      downloadICSFile(booking);
      toast.success("Calendar file downloaded");
    } catch (error) {
      toast.error("Failed to generate calendar file");
    }
  };

  const handleCancelBooking = async () => {
    setIsCancelling(true);

    try {
      const result = await cancelBooking(
        booking.id,
        "Cancelled by customer via dashboard",
      );

      if (result.success) {
        toast.success("Booking cancelled successfully", {
          description: `Refund amount: ${formatCurrency(result.data?.refundAmount || 0)} (${result.data?.refundPercentage}%)`,
        });
        onCancelled?.();
        onClose();
      } else {
        toast.error("Failed to cancel booking", {
          description: result.error || "Please try again.",
        });
      }
    } catch (error) {
      console.error("Error cancelling booking:", error);
      toast.error("An unexpected error occurred", {
        description: "Please try again later.",
      });
    } finally {
      setIsCancelling(false);
      setShowCancelConfirm(false);
    }
  };

  // Calculate rental days
  const startDate = new Date(booking.start_date);
  const endDate = new Date(booking.end_date);
  const rentalDays = Math.ceil(
    (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-accent-gold">
            Booking Details
          </DialogTitle>
          <DialogDescription className="text-text-muted">
            Reference: {booking.reference_number}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Vehicle Information */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Car className="h-5 w-5 text-accent-gold" />
              Vehicle Information
            </h3>
            <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2">
              <p className="text-lg font-semibold">
                {booking.vehicle.brand} {booking.vehicle.model}
              </p>
              <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                <p>Type: {booking.vehicle.type}</p>
                <p>Year: {booking.vehicle.year}</p>
                <p>Passengers: {booking.vehicle.passengers}</p>
                <p>Transmission: {booking.vehicle.transmission}</p>
              </div>
            </div>
          </div>

          {/* Rental Period */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Calendar className="h-5 w-5 text-accent-gold" />
              Rental Period
            </h3>
            <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Start Date:</span>
                <span className="font-medium">{formatLongDate(booking.start_date)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">End Date:</span>
                <span className="font-medium">{formatLongDate(booking.end_date)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Duration:</span>
                <span className="font-medium">{rentalDays} day(s)</span>
              </div>
            </div>
          </div>

          {/* Guest Information */}
          {booking.guest_info && Object.keys(booking.guest_info).length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                <User className="h-5 w-5 text-accent-gold" />
                Guest Information
              </h3>
              <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2 text-sm">
                {(booking.guest_info as any).roomNumber && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Room Number:</span>
                    <span className="font-medium">
                      {(booking.guest_info as any).roomNumber}
                    </span>
                  </div>
                )}
                {(booking.guest_info as any).flightNumber && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Flight Number:
                    </span>
                    <span className="font-medium">
                      {(booking.guest_info as any).flightNumber}
                    </span>
                  </div>
                )}
                {(booking.guest_info as any).arrivalTime && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Arrival Time:</span>
                    <span className="font-medium">
                      {(booking.guest_info as any).arrivalTime}
                    </span>
                  </div>
                )}
                {(booking.guest_info as any).specialRequests && (
                  <div>
                    <p className="text-muted-foreground mb-1">
                      Special Requests:
                    </p>
                    <p className="font-medium">
                      {(booking.guest_info as any).specialRequests}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Chauffeur Service */}
          {booking.chauffeur_requested && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                <MapPin className="h-5 w-5 text-accent-gold" />
                Chauffeur Service
              </h3>
              <div className="rounded-lg border border-border bg-muted/50 p-4">
                {booking.driver ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Driver Name:
                      </span>
                      <span className="font-medium">
                        {booking.driver.full_name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Phone:</span>
                      <span className="font-medium">
                        {booking.driver.phone}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Driver will be assigned soon
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Extras */}
          {booking.extras && booking.extras.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                <Package className="h-5 w-5 text-accent-gold" />
                Extras
              </h3>
              <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2">
                {booking.extras.map((extra) => (
                  <div key={extra.id} className="flex justify-between text-sm">
                    <span className="text-muted-foreground capitalize">
                      {extra.extra_type.replace("_", " ")} x{extra.quantity}
                    </span>
                    <span className="font-medium">
                      {formatCurrency(extra.price)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pricing Breakdown */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <CreditCard className="h-5 w-5 text-accent-gold" />
              Pricing Breakdown
            </h3>
            <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Base Price:</span>
                <span className="font-medium">
                  {formatCurrency(booking.base_price)}
                </span>
              </div>
              {booking.extras_price > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Extras:</span>
                  <span className="font-medium">
                    {formatCurrency(booking.extras_price)}
                  </span>
                </div>
              )}
              {booking.seasonal_multiplier !== 1 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Seasonal Adjustment ({booking.seasonal_multiplier}x):
                  </span>
                  <span className="font-medium">
                    {formatCurrency(
                      (booking.base_price + booking.extras_price) *
                        (booking.seasonal_multiplier - 1),
                    )}
                  </span>
                </div>
              )}
              {booking.loyalty_discount > 0 && (
                <div className="flex justify-between text-sm text-accent-blue">
                  <span>Loyalty Discount:</span>
                  <span className="font-medium">
                    -{formatCurrency(booking.loyalty_discount)}
                  </span>
                </div>
              )}
              <div className="border-t border-border pt-2 mt-2">
                <div className="flex justify-between">
                  <span className="text-lg font-semibold">Total Amount:</span>
                  <span className="text-2xl font-bold text-accent-gold">
                    {formatCurrency(booking.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Booking Status */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Clock className="h-5 w-5 text-accent-gold" />
              Status
            </h3>
            <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Current Status:</span>
                <Badge
                  variant={
                    booking.status === "confirmed" ||
                    booking.status === "active"
                      ? "success"
                      : booking.status === "pending"
                        ? "warning"
                        : booking.status === "cancelled"
                          ? "destructive"
                          : "secondary"
                  }
                >
                  {booking.status}
                </Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Booked On:</span>
                <span className="font-medium">
                  {formatDateTime(booking.created_at)}
                </span>
              </div>
            </div>
          </div>

          {/* Cancellation Policy */}
          {canCancel && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                <FileText className="h-5 w-5 text-accent-gold" />
                Cancellation Policy
              </h3>
              <div className="rounded-lg border border-border bg-muted/50 p-4">
                {showCancellationPolicy ? (
                  <div className="space-y-2 text-sm text-muted-foreground whitespace-pre-line">
                    {getCancellationPolicy()}
                    <button
                      onClick={() => setShowCancellationPolicy(false)}
                      className="mt-2 text-accent-blue underline-offset-4 hover:underline"
                    >
                      Hide policy
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCancellationPolicy(true)}
                    className="text-sm text-accent-blue underline-offset-4 hover:underline"
                  >
                    View cancellation policy
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {canCancel && !showCancelConfirm && (
            <Button
              variant="destructive"
              onClick={() => setShowCancelConfirm(true)}
              disabled={isCancelling}
            >
              <XCircle className="mr-2 h-4 w-4" />
              Cancel Booking
            </Button>
          )}

          {showCancelConfirm && (
            <div className="flex w-full flex-col gap-2 sm:flex-row">
              <Button
                variant="outline"
                onClick={() => setShowCancelConfirm(false)}
                disabled={isCancelling}
                className="flex-1"
              >
                No, Keep It
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancelBooking}
                disabled={isCancelling}
                className="flex-1"
              >
                {isCancelling ? "Cancelling..." : "Yes, Cancel"}
              </Button>
            </div>
          )}

          {!showCancelConfirm && (
            <>
              <Button
                variant="outline"
                onClick={handleDownloadReceipt}
                className="border-accent-gold/20 bg-transparent text-text-primary hover:bg-accent-gold/10"
              >
                <Download className="mr-2 h-4 w-4" />
                Download Receipt
              </Button>
              <Button
                variant="outline"
                onClick={handleAddToCalendar}
                className="border-accent-gold/20 bg-transparent text-text-primary hover:bg-accent-gold/10"
              >
                <CalendarPlus className="mr-2 h-4 w-4" />
                Add to Calendar
              </Button>
              <Button
                onClick={onClose}
                className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
              >
                Close
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
