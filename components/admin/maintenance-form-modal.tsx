"use client";

/**
 * Maintenance Form Modal Component
 * Requirements: 48.3, 48.4, 48.6, 48.7, 48.8
 */

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  createMaintenanceRecord,
  updateMaintenanceRecord,
} from "@/lib/actions/maintenance";
import { getVehicles } from "@/lib/actions/vehicles";
import type { MaintenanceRecord, Vehicle } from "@/types/database.types";

const maintenanceSchema = z
  .object({
    vehicle_id: z.string().min(1, "Vehicle is required"),
    start_date: z.string().min(1, "Start date is required"),
    end_date: z.string().min(1, "End date is required"),
    maintenance_type: z.string().min(1, "Maintenance type is required"),
    notes: z.string().optional(),
    status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]),
  })
  .refine((data) => new Date(data.end_date) >= new Date(data.start_date), {
    message: "End date must be after or equal to start date",
    path: ["end_date"],
  });

type MaintenanceFormData = z.infer<typeof maintenanceSchema>;

interface MaintenanceFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: MaintenanceRecord | null;
  onSuccess: () => void;
}

export function MaintenanceFormModal({
  open,
  onOpenChange,
  record,
  onSuccess,
}: MaintenanceFormModalProps) {
  const [loading, setLoading] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MaintenanceFormData>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      vehicle_id: record?.vehicle_id || "",
      start_date: record?.start_date || "",
      end_date: record?.end_date || "",
      maintenance_type: record?.maintenance_type || "",
      notes: record?.notes || "",
      status: record?.status || "scheduled",
    },
  });

  // Fetch vehicles
  useEffect(() => {
    const fetchVehicles = async () => {
      const result = await getVehicles();
      if (result.success && result.data) {
        setVehicles(result.data);
      }
    };
    fetchVehicles();
  }, []);

  // Reset form when record changes
  useEffect(() => {
    if (record) {
      reset({
        vehicle_id: record.vehicle_id,
        start_date: record.start_date,
        end_date: record.end_date,
        maintenance_type: record.maintenance_type,
        notes: record.notes || "",
        status: record.status,
      });
    } else {
      reset({
        vehicle_id: "",
        start_date: "",
        end_date: "",
        maintenance_type: "",
        notes: "",
        status: "scheduled",
      });
    }
  }, [record, reset]);

  const onSubmit = async (data: MaintenanceFormData) => {
    setLoading(true);

    try {
      let result;
      if (record) {
        // Update existing record
        result = await updateMaintenanceRecord(record.id, data);
      } else {
        // Create new record
        result = await createMaintenanceRecord(data);
      }

      if (result.success) {
        toast.success(
          record
            ? "Maintenance record updated successfully"
            : "Maintenance scheduled successfully",
        );
        onSuccess();
      } else {
        toast.error(result.error || "Failed to save maintenance record");
      }
    } catch (error) {
      console.error("Error saving maintenance record:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl border-border bg-surface-raised text-text-primary">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-accent-gold">
            {record ? "Edit Maintenance Record" : "Schedule Maintenance"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Vehicle Selection */}
          <div>
            <Label htmlFor="vehicle_id" className="text-text-primary">
              Vehicle *
            </Label>
            <select
              id="vehicle_id"
              {...register("vehicle_id")}
              className="mt-1 w-full rounded-md border border-input bg-surface px-3 py-2 text-text-primary"
              disabled={loading}
            >
              <option value="">Select a vehicle</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.brand} {vehicle.model} ({vehicle.year})
                </option>
              ))}
            </select>
            {errors.vehicle_id && (
              <p className="mt-1 text-sm text-destructive">
                {errors.vehicle_id.message}
              </p>
            )}
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="start_date" className="text-text-primary">
                Start Date *
              </Label>
              <Input
                id="start_date"
                type="date"
                {...register("start_date")}
                className="mt-1 border-input bg-surface text-text-primary"
                disabled={loading}
              />
              {errors.start_date && (
                <p className="mt-1 text-sm text-destructive">
                  {errors.start_date.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="end_date" className="text-text-primary">
                End Date *
              </Label>
              <Input
                id="end_date"
                type="date"
                {...register("end_date")}
                className="mt-1 border-input bg-surface text-text-primary"
                disabled={loading}
              />
              {errors.end_date && (
                <p className="mt-1 text-sm text-destructive">
                  {errors.end_date.message}
                </p>
              )}
            </div>
          </div>

          {/* Maintenance Type */}
          <div>
            <Label htmlFor="maintenance_type" className="text-text-primary">
              Maintenance Type *
            </Label>
            <Input
              id="maintenance_type"
              {...register("maintenance_type")}
              placeholder="e.g., Oil Change, Tire Rotation, Inspection"
              className="mt-1 border-input bg-surface text-text-primary"
              disabled={loading}
            />
            {errors.maintenance_type && (
              <p className="mt-1 text-sm text-destructive">
                {errors.maintenance_type.message}
              </p>
            )}
          </div>

          {/* Status */}
          <div>
            <Label htmlFor="status" className="text-text-primary">
              Status *
            </Label>
            <select
              id="status"
              {...register("status")}
              className="mt-1 w-full rounded-md border border-input bg-surface px-3 py-2 text-text-primary"
              disabled={loading}
            >
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            {errors.status && (
              <p className="mt-1 text-sm text-destructive">
                {errors.status.message}
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <Label htmlFor="notes" className="text-text-primary">
              Notes
            </Label>
            <Textarea
              id="notes"
              {...register("notes")}
              placeholder="Additional notes about the maintenance..."
              className="mt-1 min-h-[100px] border-input bg-surface text-text-primary"
              disabled={loading}
            />
            {errors.notes && (
              <p className="mt-1 text-sm text-destructive">
                {errors.notes.message}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
              disabled={loading}
            >
              {loading ? "Saving..." : record ? "Update" : "Schedule"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
