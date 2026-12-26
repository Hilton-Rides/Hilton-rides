"use client";

/**
 * "Confirm as fleet inventory" form for a Sample_Vehicle (Requirement 13.9).
 * Render it only for samples and only for users holding `vehicles.update`;
 * the server action enforces both again.
 */

import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { confirmSampleVehicle } from "@/lib/actions/sample-vehicles";

interface ConfirmSampleVehicleFormProps {
  vehicleId: string;
  vehicleName: string;
  onConfirmed: () => void;
}

export function ConfirmSampleVehicleForm({
  vehicleId,
  vehicleName,
  onConfirmed,
}: ConfirmSampleVehicleFormProps) {
  const [rate, setRate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const inputId = `${baseId}-rate`;
  const errorId = `${baseId}-error`;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(rate);
    if (rate.trim() === "" || !Number.isFinite(value) || value <= 0) {
      setError("Enter a daily rate greater than 0");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await confirmSampleVehicle(vehicleId, value);
      if (result.success) {
        toast.success(`${vehicleName} is now live fleet inventory`);
        setRate("");
        onConfirmed();
      } else {
        setError(result.fieldErrors?.dailyRate ?? result.error ?? "Failed to confirm vehicle");
      }
    } catch {
      setError("Failed to confirm vehicle");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-border bg-surface-raised p-4 text-text-primary"
    >
      <h3 id={headingId} className="text-base font-semibold">
        Confirm as fleet inventory
      </h3>
      <p className="mt-1 text-sm text-text-muted">
        This is a sample listing. Set its daily rate to make it a bookable fleet
        vehicle. The change is recorded in the audit log.
      </p>

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor={inputId} className="mb-1 block text-sm font-medium">
            Daily rate (₦)
          </label>
          <input
            id={inputId}
            name="dailyRate"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            required
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-10 w-full rounded-md border border-input bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
          />
        </div>
        <Button type="submit" disabled={submitting} className="h-10">
          {submitting ? "Confirming..." : "Confirm as fleet inventory"}
        </Button>
      </form>

      {error && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
