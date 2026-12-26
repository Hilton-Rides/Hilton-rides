"use client";
/** Starts a fresh payment attempt (Requirement 18.5). The amount is decided server-side. */
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { initializePayment } from "@/lib/actions/payments";

export function RetryPaymentButton({ bookingId }: { bookingId: string }) {
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    const result = await initializePayment(bookingId, "paystack");
    if (result.success && result.data?.authorizationUrl) {
      window.location.assign(result.data.authorizationUrl);
      return;
    }
    toast.error(result.error || "Could not restart payment. Please try again.");
    setBusy(false);
  }

  return (
    <Button onClick={retry} disabled={busy}>
      {busy ? "Redirecting..." : "Retry payment"}
    </Button>
  );
}
