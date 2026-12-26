"use client";

/**
 * Partner Form Modal Component
 * Requirements: 46.2, 46.3, 46.7
 */

import { useEffect } from "react";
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
import { toast } from "sonner";
import { createPartner, updatePartner } from "@/lib/actions/partners";
import type { Partner } from "@/types/database.types";
import { useState } from "react";

const partnerSchema = z.object({
  name: z.string().min(1, "Partner name is required"),
  contact_email: z.string().email("Invalid email address"),
  contact_phone: z.string().optional(),
  commission_rate: z
    .number()
    .min(0, "Commission rate must be at least 0")
    .max(100, "Commission rate cannot exceed 100"),
  status: z.enum(["active", "inactive", "suspended"]),
});

type PartnerFormData = z.infer<typeof partnerSchema>;

interface PartnerFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partner?: Partner | null;
  onSuccess: () => void;
}

export function PartnerFormModal({
  open,
  onOpenChange,
  partner,
  onSuccess,
}: PartnerFormModalProps) {
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PartnerFormData>({
    resolver: zodResolver(partnerSchema),
    defaultValues: {
      name: partner?.name || "",
      contact_email: partner?.contact_email || "",
      contact_phone: partner?.contact_phone || "",
      commission_rate: partner?.commission_rate || 0,
      status: partner?.status || "active",
    },
  });

  // Reset form when partner changes
  useEffect(() => {
    if (partner) {
      reset({
        name: partner.name,
        contact_email: partner.contact_email,
        contact_phone: partner.contact_phone || "",
        commission_rate: partner.commission_rate,
        status: partner.status,
      });
    } else {
      reset({
        name: "",
        contact_email: "",
        contact_phone: "",
        commission_rate: 0,
        status: "active",
      });
    }
  }, [partner, reset]);

  const onSubmit = async (data: PartnerFormData) => {
    setLoading(true);

    try {
      let result;
      if (partner) {
        // Update existing partner
        result = await updatePartner(partner.id, data);
      } else {
        // Create new partner
        result = await createPartner(data);
      }

      if (result.success) {
        toast.success(
          partner
            ? "Partner updated successfully"
            : "Partner created successfully",
        );
        onSuccess();
      } else {
        toast.error(result.error || "Failed to save partner");
      }
    } catch (error) {
      console.error("Error saving partner:", error);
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
            {partner ? "Edit Partner" : "Add New Partner"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Partner Name */}
          <div>
            <Label htmlFor="name" className="text-text-primary">
              Partner Name *
            </Label>
            <Input
              id="name"
              {...register("name")}
              placeholder="Enter partner name"
              className="mt-1 border-input bg-surface text-text-primary"
              disabled={loading}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          {/* Contact Email */}
          <div>
            <Label htmlFor="contact_email" className="text-text-primary">
              Contact Email *
            </Label>
            <Input
              id="contact_email"
              type="email"
              {...register("contact_email")}
              placeholder="partner@example.com"
              className="mt-1 border-input bg-surface text-text-primary"
              disabled={loading}
            />
            {errors.contact_email && (
              <p className="mt-1 text-sm text-destructive">
                {errors.contact_email.message}
              </p>
            )}
          </div>

          {/* Contact Phone */}
          <div>
            <Label htmlFor="contact_phone" className="text-text-primary">
              Contact Phone
            </Label>
            <Input
              id="contact_phone"
              {...register("contact_phone")}
              placeholder="+234 XXX XXX XXXX"
              className="mt-1 border-input bg-surface text-text-primary"
              disabled={loading}
            />
            {errors.contact_phone && (
              <p className="mt-1 text-sm text-destructive">
                {errors.contact_phone.message}
              </p>
            )}
          </div>

          {/* Commission Rate */}
          <div>
            <Label htmlFor="commission_rate" className="text-text-primary">
              Commission Rate (%) *
            </Label>
            <Input
              id="commission_rate"
              type="number"
              step="0.01"
              {...register("commission_rate", { valueAsNumber: true })}
              placeholder="0.00"
              className="mt-1 border-input bg-surface text-text-primary"
              disabled={loading}
            />
            {errors.commission_rate && (
              <p className="mt-1 text-sm text-destructive">
                {errors.commission_rate.message}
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
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
            {errors.status && (
              <p className="mt-1 text-sm text-destructive">
                {errors.status.message}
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
              {loading ? "Saving..." : partner ? "Update" : "Create"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
