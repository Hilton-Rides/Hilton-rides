"use client";

/**
 * Driver Form Modal Component
 * Requirements: 16.4, 16.6, 16.7
 */

import { useState, useEffect } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createDriver, updateDriver } from "@/lib/actions/drivers";
import type { Driver, DriverStatus } from "@/types/database.types";
import { z } from "zod";

// Validation schema
const driverSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().min(10, "Phone number must be at least 10 characters"),
  license_number: z
    .string()
    .min(5, "License number must be at least 5 characters"),
  status: z.enum(["available", "assigned", "off_duty"]),
});

type DriverFormData = z.infer<typeof driverSchema>;

interface DriverFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver: Driver | null;
  onSuccess: () => void;
}

export function DriverFormModal({
  open,
  onOpenChange,
  driver,
  onSuccess,
}: DriverFormModalProps) {
  const [formData, setFormData] = useState<DriverFormData>({
    full_name: "",
    phone: "",
    license_number: "",
    status: "available",
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof DriverFormData, string>>
  >({});
  const [submitting, setSubmitting] = useState(false);

  // Reset form when modal opens/closes or driver changes
  useEffect(() => {
    if (open) {
      if (driver) {
        setFormData({
          full_name: driver.full_name,
          phone: driver.phone,
          license_number: driver.license_number,
          status: driver.status,
        });
      } else {
        setFormData({
          full_name: "",
          phone: "",
          license_number: "",
          status: "available",
        });
      }
      setErrors({});
    }
  }, [open, driver]);

  // Handle input change
  const handleChange = (field: keyof DriverFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate form
    const validation = driverSchema.safeParse(formData);
    if (!validation.success) {
      const fieldErrors: Partial<Record<keyof DriverFormData, string>> = {};
      validation.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          fieldErrors[issue.path[0] as keyof DriverFormData] = issue.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);

    try {
      let result;
      if (driver) {
        // Update existing driver
        result = await updateDriver(driver.id, formData);
      } else {
        // Create new driver
        result = await createDriver(formData);
      }

      if (result.success) {
        toast.success(
          driver
            ? "Driver updated successfully"
            : "Driver created successfully",
        );
        onSuccess();
      } else {
        toast.error(result.error || "Failed to save driver");
      }
    } catch (error) {
      console.error("Error saving driver:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-inverse/60 p-4">
        <div className="w-full max-w-md rounded-lg border border-border bg-surface-raised shadow-lg">
          {/* Header */}
          <div className="border-b border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-text-primary">
                  {driver ? "Edit Driver" : "Add New Driver"}
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  {driver
                    ? "Update driver information"
                    : "Create a new driver profile"}
                </p>
              </div>
              <button
                onClick={() => onOpenChange(false)}
                className="text-text-muted hover:text-text-primary"
                type="button"
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Full Name */}
            <div>
              <Label htmlFor="full_name" className="text-text-primary">
                Full Name *
              </Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => handleChange("full_name", e.target.value)}
                className="mt-1 border-input bg-surface text-text-primary"
                placeholder="Enter driver's full name"
              />
              {errors.full_name && (
                <p className="mt-1 text-sm text-destructive">{errors.full_name}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <Label htmlFor="phone" className="text-text-primary">
                Phone Number *
              </Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                className="mt-1 border-input bg-surface text-text-primary"
                placeholder="Enter phone number"
              />
              {errors.phone && (
                <p className="mt-1 text-sm text-destructive">{errors.phone}</p>
              )}
            </div>

            {/* License Number */}
            <div>
              <Label htmlFor="license_number" className="text-text-primary">
                License Number *
              </Label>
              <Input
                id="license_number"
                value={formData.license_number}
                onChange={(e) => handleChange("license_number", e.target.value)}
                className="mt-1 border-input bg-surface text-text-primary"
                placeholder="Enter license number"
              />
              {errors.license_number && (
                <p className="mt-1 text-sm text-destructive">
                  {errors.license_number}
                </p>
              )}
            </div>

            {/* Status */}
            <div>
              <Label htmlFor="status" className="text-text-primary">
                Availability Status *
              </Label>
              <select
                id="status"
                value={formData.status}
                onChange={(e) =>
                  handleChange("status", e.target.value as DriverStatus)
                }
                className="mt-1 w-full rounded-md border border-input bg-surface px-3 py-2 text-sm text-text-primary"
                aria-label="Driver availability status"
              >
                <option value="available">Available</option>
                <option value="assigned">Assigned</option>
                <option value="off_duty">Off Duty</option>
              </select>
              {errors.status && (
                <p className="mt-1 text-sm text-destructive">{errors.status}</p>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
                className="border-accent-gold/40 text-text-primary hover:bg-accent-gold/10"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
              >
                {submitting
                  ? "Saving..."
                  : driver
                    ? "Update Driver"
                    : "Create Driver"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </Dialog>
  );
}
