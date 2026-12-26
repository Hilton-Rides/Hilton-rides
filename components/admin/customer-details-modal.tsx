"use client";

/**
 * Customer Details Modal Component
 * Requirements: 15.3, 15.4, 15.5
 */

import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { LOYALTY_TIER_TONE } from "@/components/admin/status-tone";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  getCustomerDetails,
  type CustomerWithDetails,
} from "@/lib/actions/customers";
import type { Profile } from "@/types/database.types";
import { formatDate, formatNaira, formatNumber } from "@/lib/format/locale";

interface CustomerDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Profile | null;
}

export function CustomerDetailsModal({
  open,
  onOpenChange,
  customer,
}: CustomerDetailsModalProps) {
  const [customerDetails, setCustomerDetails] =
    useState<CustomerWithDetails | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && customer) {
      fetchCustomerDetails();
    }
  }, [open, customer]);

  const fetchCustomerDetails = async () => {
    if (!customer) return;

    setLoading(true);
    const result = await getCustomerDetails(customer.id);

    if (result.success && result.data) {
      setCustomerDetails(result.data.customer);
    } else {
      toast.error(result.error || "Failed to fetch customer details");
    }
    setLoading(false);
  };

  if (!customer) return null;

  // Get loyalty tier badge
  const getLoyaltyTierBadge = (tier: string) => {
    const colors = LOYALTY_TIER_TONE;

    return (
      <Badge variant="outline" className={`capitalize ${colors[tier] || ""}`}>
        {tier}
      </Badge>
    );
  };

  // Get booking status badge
  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      { variant: "default" | "secondary" | "destructive" | "success"; label: string }
    > = {
      pending: { variant: "secondary", label: "Pending" },
      confirmed: { variant: "success", label: "Confirmed" },
      active: { variant: "default", label: "Active" },
      completed: { variant: "secondary", label: "Completed" },
      cancelled: { variant: "destructive", label: "Cancelled" },
    };

    const config = variants[status] || {
      variant: "secondary" as const,
      label: status,
    };
    return (
      <Badge variant={config.variant} className="capitalize">
        {config.label}
      </Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-inverse/60 p-4">
        <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg border border-border bg-surface-raised shadow-lg">
          {/* Header */}
          <div className="sticky top-0 z-10 border-b border-border bg-surface-raised p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-text-primary">
                  Customer Details
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  View customer profile and booking history
                </p>
              </div>
              <button
                onClick={() => onOpenChange(false)}
                className="text-text-muted hover:text-text-primary"
                type="button"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {loading ? (
              <div className="py-8 text-center text-text-muted">
                Loading customer details...
              </div>
            ) : customerDetails ? (
              <>
                {/* Profile Information */}
                <div className="rounded-lg border border-border bg-surface p-6">
                  <h3 className="mb-4 text-lg font-semibold text-text-primary">
                    Profile Information
                  </h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <div className="text-sm text-text-muted">Full Name</div>
                      <div className="mt-1 font-medium text-text-primary">
                        {customerDetails.full_name}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-text-muted">Email</div>
                      <div className="mt-1 font-medium text-text-primary">
                        {customerDetails.email}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-text-muted">Phone</div>
                      <div className="mt-1 font-medium text-text-primary">
                        {customerDetails.phone || "N/A"}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-text-muted">
                        Registration Date
                      </div>
                      <div className="mt-1 font-medium text-text-primary">
                        {formatDate(customerDetails.created_at)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Loyalty Information */}
                <div className="rounded-lg border border-border bg-surface p-6">
                  <h3 className="mb-4 text-lg font-semibold text-text-primary">
                    Loyalty Program
                  </h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div>
                      <div className="text-sm text-text-muted">
                        Loyalty Tier
                      </div>
                      <div className="mt-2">
                        {getLoyaltyTierBadge(customerDetails.loyalty_tier)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-text-muted">
                        Points Balance
                      </div>
                      <div className="mt-1 text-2xl font-bold text-accent-gold">
                        {formatNumber(customerDetails.loyalty_points)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-text-muted">
                        Total Spent
                      </div>
                      <div className="mt-1 text-2xl font-bold text-accent-gold">
                        {formatNaira(customerDetails.totalSpent)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Booking History */}
                <div className="rounded-lg border border-border bg-surface p-6">
                  <h3 className="mb-4 text-lg font-semibold text-text-primary">
                    Booking History ({customerDetails.totalBookings} bookings)
                  </h3>

                  {customerDetails.bookings.length === 0 ? (
                    <div className="py-8 text-center text-text-muted">
                      No bookings found
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {customerDetails.bookings.map((booking) => (
                        <div
                          key={booking.id}
                          className="rounded-lg border border-border bg-surface-raised p-4"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3">
                                <span className="font-mono text-sm text-accent-gold">
                                  {booking.reference_number}
                                </span>
                                {getStatusBadge(booking.status)}
                              </div>
                              <div className="mt-2 text-sm text-text-primary">
                                {booking.vehicle?.brand}{" "}
                                {booking.vehicle?.model}
                              </div>
                              <div className="mt-1 text-xs text-text-muted">
                                {formatDate(booking.start_date)}{" "}
                                -{" "}
                                {formatDate(booking.end_date)}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold text-accent-gold">
                                {formatNaira(booking.total_amount)}
                              </div>
                              {booking.chauffeur_requested && (
                                <div className="mt-1 text-xs text-text-muted">
                                  With Chauffeur
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-text-muted">
                Failed to load customer details
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 border-t border-border bg-surface-raised p-6">
            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="border-accent-gold/40 text-text-primary hover:bg-accent-gold/10"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
