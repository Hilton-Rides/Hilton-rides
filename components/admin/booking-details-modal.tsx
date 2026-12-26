"use client";

/**
 * Booking Details Modal Component
 * Displays complete booking information for admin review
 * Requirements: 13.8
 */

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import type { BookingWithDetails } from "@/types/booking.types";
import type { BookingStatus } from "@/types/database.types";
import { formatDateTime, formatLongDate, formatNaira } from "@/lib/format/locale";

interface BookingDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: BookingWithDetails | null;
}

export function BookingDetailsModal({
  open,
  onOpenChange,
  booking,
}: BookingDetailsModalProps) {
  if (!booking) return null;

  const getStatusBadge = (status: BookingStatus) => {
    const variants: Record<
      BookingStatus,
      { variant: "default" | "secondary" | "destructive" | "success"; label: string }
    > = {
      pending: { variant: "secondary", label: "Pending" },
      confirmed: { variant: "success", label: "Confirmed" },
      active: { variant: "default", label: "Active" },
      completed: { variant: "secondary", label: "Completed" },
      cancelled: { variant: "destructive", label: "Cancelled" },
    };

    const config = variants[status];
    return (
      <Badge variant={config.variant} className="capitalize">
        {config.label}
      </Badge>
    );
  };

  const guestInfo = booking.guest_info as any;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-border bg-surface-raised text-text-primary">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-accent-gold">
            Booking Details
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Reference and Status */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-text-muted">Reference Number</div>
              <div className="font-mono text-lg font-semibold text-accent-gold">
                {booking.reference_number}
              </div>
            </div>
            <div>{getStatusBadge(booking.status)}</div>
          </div>

          {/* Customer Information */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-lg font-semibold text-accent-gold">
              Customer Information
            </h3>
            <div className="grid gap-2">
              <div className="flex justify-between">
                <span className="text-text-muted">Name:</span>
                <span className="font-medium">
                  {booking.customer?.full_name || "N/A"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Email:</span>
                <span className="font-medium">
                  {booking.customer?.email || "N/A"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Phone:</span>
                <span className="font-medium">
                  {booking.customer?.phone || "N/A"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Loyalty Tier:</span>
                <Badge variant="outline" className="capitalize">
                  {booking.customer?.loyalty_tier || "bronze"}
                </Badge>
              </div>
            </div>
          </div>

          {/* Vehicle Information */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-lg font-semibold text-accent-gold">
              Vehicle Information
            </h3>
            <div className="grid gap-2">
              <div className="flex justify-between">
                <span className="text-text-muted">Vehicle:</span>
                <span className="font-medium">
                  {booking.vehicle?.brand} {booking.vehicle?.model}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Year:</span>
                <span className="font-medium">{booking.vehicle?.year}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Type:</span>
                <Badge variant="outline" className="capitalize">
                  {booking.vehicle?.type}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Transmission:</span>
                <span className="capitalize">
                  {booking.vehicle?.transmission}
                </span>
              </div>
            </div>
          </div>

          {/* Booking Details */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-lg font-semibold text-accent-gold">
              Booking Details
            </h3>
            <div className="grid gap-2">
              <div className="flex justify-between">
                <span className="text-text-muted">Start Date:</span>
                <span className="font-medium">
                  {formatLongDate(booking.start_date)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">End Date:</span>
                <span className="font-medium">
                  {formatLongDate(booking.end_date)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Chauffeur Service:</span>
                <Badge
                  variant={
                    booking.chauffeur_requested ? "default" : "secondary"
                  }
                >
                  {booking.chauffeur_requested ? "Yes" : "No"}
                </Badge>
              </div>
              {booking.chauffeur_requested && booking.driver && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Driver:</span>
                  <span className="font-medium">
                    {booking.driver.full_name}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Guest Information */}
          {guestInfo && Object.keys(guestInfo).length > 0 && (
            <div className="rounded-lg border border-border bg-surface p-4">
              <h3 className="mb-3 text-lg font-semibold text-accent-gold">
                Guest Information
              </h3>
              <div className="grid gap-2">
                {guestInfo.roomNumber && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">Room Number:</span>
                    <span className="font-medium">{guestInfo.roomNumber}</span>
                  </div>
                )}
                {guestInfo.flightNumber && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">Flight Number:</span>
                    <span className="font-medium">
                      {guestInfo.flightNumber}
                    </span>
                  </div>
                )}
                {guestInfo.arrivalTime && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">Arrival Time:</span>
                    <span className="font-medium">{guestInfo.arrivalTime}</span>
                  </div>
                )}
                {guestInfo.specialRequests && (
                  <div>
                    <div className="mb-1 text-text-muted">
                      Special Requests:
                    </div>
                    <div className="rounded bg-surface p-2 text-sm">
                      {guestInfo.specialRequests}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Extras */}
          {booking.extras && booking.extras.length > 0 && (
            <div className="rounded-lg border border-border bg-surface p-4">
              <h3 className="mb-3 text-lg font-semibold text-accent-gold">
                Extras & Add-ons
              </h3>
              <div className="space-y-2">
                {booking.extras.map((extra: any, index: number) => (
                  <div key={index} className="flex justify-between text-sm">
                    <span className="capitalize text-text-muted">
                      {extra.extra_type.replace("_", " ")} x{extra.quantity}
                    </span>
                    <span className="font-medium text-accent-gold">
                      {formatNaira(extra.price)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pricing Breakdown */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-lg font-semibold text-accent-gold">
              Pricing Breakdown
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">Base Price:</span>
                <span className="font-medium">
                  {formatNaira(booking.base_price)}
                </span>
              </div>
              {booking.extras_price > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-text-muted">Extras:</span>
                  <span className="font-medium">
                    {formatNaira(booking.extras_price)}
                  </span>
                </div>
              )}
              {booking.seasonal_multiplier !== 1 && (
                <div className="flex justify-between text-sm">
                  <span className="text-text-muted">
                    Seasonal Multiplier:
                  </span>
                  <span className="font-medium">
                    {booking.seasonal_multiplier}x
                  </span>
                </div>
              )}
              {booking.loyalty_discount > 0 && (
                <div className="flex justify-between text-sm text-accent-blue">
                  <span>Loyalty Discount:</span>
                  <span className="font-medium">
                    -{formatNaira(booking.loyalty_discount)}
                  </span>
                </div>
              )}
              <div className="border-t border-border pt-2">
                <div className="flex justify-between">
                  <span className="text-lg font-semibold text-text-primary">
                    Total Amount:
                  </span>
                  <span className="text-xl font-bold text-accent-gold">
                    {formatNaira(booking.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Status */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-lg font-semibold text-accent-gold">
              Payment Status
            </h3>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Status:</span>
              <Badge
                variant={
                  booking.status === "confirmed" ||
                  booking.status === "active" ||
                  booking.status === "completed"
                    ? "default"
                    : "secondary"
                }
              >
                {booking.status === "confirmed" ||
                booking.status === "active" ||
                booking.status === "completed"
                  ? "Paid"
                  : "Pending"}
              </Badge>
            </div>
          </div>

          {/* Timestamps */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-lg font-semibold text-accent-gold">
              Timestamps
            </h3>
            <div className="grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-text-muted">Created:</span>
                <span className="font-medium">
                  {formatDateTime(booking.created_at)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Last Updated:</span>
                <span className="font-medium">
                  {formatDateTime(booking.updated_at)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
