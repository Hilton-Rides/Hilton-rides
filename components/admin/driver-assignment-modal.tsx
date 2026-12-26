"use client";

/**
 * Driver Assignment Modal Component
 * Allows admin to assign drivers to bookings with chauffeur service
 * Requirements: 13.9, 11.6
 */

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { assignDriver, getAvailableDrivers } from "@/lib/actions/bookings";
import { toast } from "sonner";

interface DriverAssignmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  bookingReference: string;
  currentDriverId?: string | null;
  onSuccess: () => void;
}

export function DriverAssignmentModal({
  open,
  onOpenChange,
  bookingId,
  bookingReference,
  currentDriverId,
  onSuccess,
}: DriverAssignmentModalProps) {
  const [drivers, setDrivers] = useState<any[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [fetchingDrivers, setFetchingDrivers] = useState(false);

  // Fetch available drivers when modal opens
  useEffect(() => {
    if (open) {
      fetchDrivers();
      if (currentDriverId) {
        setSelectedDriverId(currentDriverId);
      }
    }
  }, [open, currentDriverId]);

  const fetchDrivers = async () => {
    setFetchingDrivers(true);
    const result = await getAvailableDrivers();
    if (result.success && result.data) {
      setDrivers(result.data.drivers);
    } else {
      toast.error(result.error || "Failed to fetch drivers");
    }
    setFetchingDrivers(false);
  };

  const handleAssign = async () => {
    if (!selectedDriverId) {
      toast.error("Please select a driver");
      return;
    }

    setLoading(true);
    const result = await assignDriver(bookingId, selectedDriverId);

    if (result.success) {
      toast.success("Driver assigned successfully");
      onSuccess();
      onOpenChange(false);
    } else {
      toast.error(result.error || "Failed to assign driver");
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-surface-raised text-text-primary">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-accent-gold">
            Assign Driver
          </DialogTitle>
          <p className="text-sm text-text-muted">
            Booking Reference: {bookingReference}
          </p>
        </DialogHeader>

        <div className="space-y-4">
          {fetchingDrivers ? (
            <div className="py-8 text-center text-text-muted">
              Loading available drivers...
            </div>
          ) : drivers.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface p-4 text-center text-text-muted">
              No available drivers found. All drivers are currently assigned or
              off duty.
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium text-text-primary">
                Select Driver
              </label>
              <div className="space-y-2">
                {drivers.map((driver) => (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => setSelectedDriverId(driver.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      selectedDriverId === driver.id
                        ? "border-accent-gold bg-accent-gold/10"
                        : "border-border bg-surface hover:border-accent-gold/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-text-primary">
                          {driver.full_name}
                        </div>
                        <div className="text-sm text-text-muted">
                          {driver.phone}
                        </div>
                        <div className="text-xs text-text-muted">
                          License: {driver.license_number}
                        </div>
                      </div>
                      <Badge variant="default">Available</Badge>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAssign}
            disabled={loading || !selectedDriverId || drivers.length === 0}
            className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
          >
            {loading ? "Assigning..." : "Assign Driver"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
