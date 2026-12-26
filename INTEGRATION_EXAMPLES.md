# Error Handling Integration Examples

This document provides practical examples of integrating the error handling and monitoring system into existing components.

## Example 1: Booking Form with Error Handling

```tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ErrorBoundary } from "@/components/shared/error-boundary";
import {
  displayErrorToast,
  preserveFormData,
  restoreFormData,
  clearFormData,
  withRetry,
} from "@/lib/utils/error-handling";
import { toast } from "@/lib/utils/toast";
import { createBooking } from "@/lib/actions/bookings";
import {
  BookingSchema,
  type BookingInput,
} from "@/lib/validations/booking.schema";

export function BookingForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<BookingInput>({
    resolver: zodResolver(BookingSchema),
    defaultValues: restoreFormData("booking-form") || {},
  });

  const onSubmit = async (data: BookingInput) => {
    setIsSubmitting(true);

    // Preserve form data in case of error
    preserveFormData("booking-form", data);

    try {
      // Retry logic for network errors
      const result = await withRetry(() => createBooking(data), {
        maxAttempts: 3,
        delayMs: 1000,
        backoff: true,
        onRetry: (attempt) => {
          toast.info(`Retrying... (Attempt ${attempt})`);
        },
      });

      if (!result.success) {
        throw new Error(result.error);
      }

      // Success - clear preserved data
      clearFormData("booking-form");
      toast.success("Booking created successfully!");
    } catch (error) {
      // Display user-friendly error
      displayErrorToast(error, "Failed to create booking");
      // Form data is preserved for retry
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ErrorBoundary>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {/* Form fields */}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating..." : "Create Booking"}
        </button>
      </form>
    </ErrorBoundary>
  );
}
```

## Example 2: Server Action with Error Handling

```typescript
"use server";

import { withAuth } from "@/lib/utils/server-action-wrapper";
import { createClient } from "@/lib/supabase/server";
import {
  BookingSchema,
  type BookingInput,
} from "@/lib/validations/booking.schema";
import { AppError, ErrorType } from "@/lib/utils/error-handling";

export async function createBooking(data: BookingInput) {
  return withAuth("createBooking", async (userId) => {
    // Validate input
    const validated = BookingSchema.parse(data);

    const supabase = await createClient();

    // Check vehicle availability
    const { data: vehicle, error: vehicleError } = await supabase
      .from("vehicles")
      .select("*")
      .eq("id", validated.vehicleId)
      .single();

    if (vehicleError || !vehicle) {
      throw new AppError("Vehicle not found", ErrorType.NOT_FOUND, 404, false);
    }

    if (!vehicle.is_available) {
      throw new AppError(
        "Vehicle is not available for the selected dates",
        ErrorType.VALIDATION,
        400,
        false,
      );
    }

    // Create booking
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .insert({
        customer_id: userId,
        vehicle_id: validated.vehicleId,
        start_date: validated.startDate,
        end_date: validated.endDate,
        total_amount: validated.totalAmount,
        status: "pending",
      })
      .select()
      .single();

    if (bookingError) {
      throw new AppError(
        "Failed to create booking",
        ErrorType.DATABASE,
        500,
        true, // Retryable
      );
    }

    return booking;
  });
}
```

## Example 3: Payment Processing with Error Handling

```tsx
"use client";

import { useState } from "react";
import { PaymentErrorFallback } from "@/components/shared/error-fallback";
import { handlePaymentError } from "@/lib/utils/error-handling";
import { initializePayment } from "@/lib/actions/payments";

export function PaymentForm({ bookingId, amount }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePayment = async (provider: "paystack" | "flutterwave") => {
    setIsProcessing(true);
    setError(null);

    try {
      const result = await initializePayment(bookingId, provider);

      if (!result.success) {
        throw new Error(result.error);
      }

      // Redirect to payment page
      window.location.href = result.data.authorizationUrl;
    } catch (err) {
      // Extract specific payment error
      const errorMessage =
        err instanceof Error ? err.message : "Payment failed";
      setError(errorMessage);
      handlePaymentError(err);
    } finally {
      setIsProcessing(false);
    }
  };

  if (error) {
    return (
      <PaymentErrorFallback
        error={error}
        onRetry={() => handlePayment("paystack")}
        onCancel={() => setError(null)}
      />
    );
  }

  return (
    <div>
      {/* Payment provider selection */}
      <button onClick={() => handlePayment("paystack")} disabled={isProcessing}>
        Pay with Paystack
      </button>
    </div>
  );
}
```

## Example 4: Image with Error Fallback

```tsx
"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageErrorFallback } from "@/components/shared/error-fallback";

export function VehicleImage({ src, alt }: Props) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return <ImageErrorFallback alt={alt} className="w-full h-64 rounded-lg" />;
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={600}
      className="w-full h-64 object-cover rounded-lg"
      onError={() => setHasError(true)}
    />
  );
}
```

## Example 5: Network Request with Retry

```tsx
"use client";

import { useState } from "react";
import { NetworkErrorFallback } from "@/components/shared/error-fallback";
import {
  withRetry,
  ErrorType,
  detectErrorType,
} from "@/lib/utils/error-handling";

export function VehicleList() {
  const [vehicles, setVehicles] = useState([]);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchVehicles = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await withRetry(
        async () => {
          const response = await fetch("/api/vehicles");
          if (!response.ok) throw new Error("Failed to fetch");
          return response.json();
        },
        {
          maxAttempts: 3,
          delayMs: 1000,
          backoff: true,
        },
      );

      setVehicles(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Unknown error"));
    } finally {
      setIsLoading(false);
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchVehicles();
  }, []);

  if (error && detectErrorType(error) === ErrorType.NETWORK) {
    return <NetworkErrorFallback onRetry={fetchVehicles} />;
  }

  if (error) {
    return <ErrorFallback error={error} reset={fetchVehicles} />;
  }

  // Render vehicles...
}
```

## Example 6: Admin Action with Logging

```typescript
"use server";

import { withAdminAuth } from "@/lib/utils/server-action-wrapper";
import { createClient } from "@/lib/supabase/server";
import { ErrorLoggingService } from "@/lib/services/error-logging.service";

export async function deleteVehicle(vehicleId: string) {
  return withAdminAuth("deleteVehicle", async (adminId) => {
    const supabase = await createClient();

    // Check for active bookings
    const { data: bookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("vehicle_id", vehicleId)
      .in("status", ["pending", "confirmed", "active"]);

    if (bookings && bookings.length > 0) {
      // Log the attempt
      await ErrorLoggingService.logError({
        level: "warn",
        message: "Attempted to delete vehicle with active bookings",
        context: {
          vehicleId,
          adminId,
          activeBookings: bookings.length,
        },
        userId: adminId,
        timestamp: new Date(),
      });

      throw new Error("Cannot delete vehicle with active bookings");
    }

    // Delete vehicle
    const { error } = await supabase
      .from("vehicles")
      .delete()
      .eq("id", vehicleId);

    if (error) {
      throw error;
    }

    // Log successful deletion
    await ErrorLoggingService.logError({
      level: "info",
      message: "Vehicle deleted successfully",
      context: {
        vehicleId,
        adminId,
      },
      userId: adminId,
      timestamp: new Date(),
    });

    return { success: true };
  });
}
```

## Example 7: API Route with Monitoring

```typescript
import { NextRequest, NextResponse } from "next/server";
import { MonitoringService } from "@/lib/services/monitoring.service";
import { ErrorLoggingService } from "@/lib/services/error-logging.service";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  return MonitoringService.trackRequest("/api/vehicles", "GET", async () => {
    try {
      const supabase = await createClient();

      const { data, error } = await supabase
        .from("vehicles")
        .select("*")
        .eq("is_available", true);

      if (error) {
        throw error;
      }

      return NextResponse.json({ vehicles: data });
    } catch (error) {
      await ErrorLoggingService.logError({
        level: "error",
        message: "Failed to fetch vehicles",
        error: error instanceof Error ? error : new Error(String(error)),
        context: {
          endpoint: "/api/vehicles",
          method: "GET",
        },
        timestamp: new Date(),
      });

      return NextResponse.json(
        { error: "Failed to fetch vehicles" },
        { status: 500 },
      );
    }
  });
}
```

## Example 8: Form Validation Error Handling

```tsx
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { handleValidationError } from "@/lib/utils/error-handling";

export function ProfileForm() {
  const form = useForm({
    resolver: zodResolver(ProfileSchema),
  });

  const onSubmit = async (data: ProfileInput) => {
    try {
      const result = await updateProfile(data);

      if (!result.success) {
        // Handle validation errors
        if (result.error?.includes("validation")) {
          handleValidationError(new Error(result.error), form.setError);
          return;
        }
        throw new Error(result.error);
      }

      toast.success("Profile updated!");
    } catch (error) {
      displayErrorToast(error);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* Form fields with error display */}
      {form.formState.errors.email && (
        <p className="text-sm text-destructive">
          {form.formState.errors.email.message}
        </p>
      )}
    </form>
  );
}
```

## Best Practices Summary

1. **Always wrap components in ErrorBoundary** for React error catching
2. **Use withRetry for network requests** to handle transient failures
3. **Preserve form data** before submission for retry capability
4. **Use Server Action wrappers** for consistent error handling
5. **Display user-friendly errors** via toast notifications
6. **Log errors with context** for debugging and monitoring
7. **Handle specific error types** (payment, network, validation) appropriately
8. **Provide fallback UI** for failed images and components
9. **Track performance** of critical operations
10. **Monitor health** via the health check endpoint

## Testing Integration

```typescript
import { describe, it, expect, vi } from "vitest";
import { withRetry } from "@/lib/utils/error-handling";

describe("Error Handling Integration", () => {
  it("should retry failed operations", async () => {
    let attempts = 0;
    const fn = vi.fn(async () => {
      attempts++;
      if (attempts < 3) throw new Error("Network error");
      return "success";
    });

    const result = await withRetry(fn, {
      maxAttempts: 3,
      delayMs: 10,
    });

    expect(result).toBe("success");
    expect(attempts).toBe(3);
  });
});
```

These examples demonstrate how to integrate the error handling and monitoring system throughout the application for robust error management and user experience.
