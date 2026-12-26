"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBookingStore, type CreatedBooking } from "@/lib/stores/booking-store";
import { Button } from "@/components/ui/button";
import { HoldTimer } from "@/components/customer/hold-timer";
import { QuoteSummary } from "@/components/customer/quote-summary";
import { GUEST_RETURN_KEY } from "@/lib/booking/ui";
import { formatKobo } from "@/lib/utils/currency";
import { createBooking, createGuestBooking, type AlternativeVehicle } from "@/lib/actions/bookings";
import { initializePayment } from "@/lib/actions/payments";
import { toast } from "sonner";
import { CreditCard, Lock, Wallet } from "lucide-react";

type Provider = "paystack" | "flutterwave";

const paymentProviders = [
  {
    id: "paystack" as const,
    name: "Paystack",
    description: "Fast and secure payment with cards, bank transfer, or USSD",
    icon: CreditCard,
    recommended: true,
  },
  {
    id: "flutterwave" as const,
    name: "Flutterwave",
    description: "Multiple payment options including mobile money",
    icon: Wallet,
    recommended: false,
  },
];



interface BookingStep5Props {
  /** Signed-in customer. */
  isSignedIn?: boolean;
  /** Signed out and guest checkout is enabled. */
  guestCheckout?: boolean;
  /** Loyalty points the quote was requested with (server limits them). */
  loyaltyPoints?: number;
}

export function BookingStep5Payment({
  isSignedIn = false,
  guestCheckout = false,
  loyaltyPoints = 0,
}: BookingStep5Props) {
  const store = useBookingStore();
  const {
    quote,
    quoteStatus,
    quoteError,
    paymentProvider,
    createdBooking,
    setPaymentProvider,
    setCreatedBooking,
    prevStep,
    resetBooking,
    goToStep,
  } = store;

  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alternatives, setAlternatives] = useState<AlternativeVehicle[]>([]);
  const [guestLink, setGuestLink] = useState<string | null>(null);
  const pathname = usePathname();

  // Guests are paid through the emailed-link API, which uses Paystack.
  const providers = isSignedIn ? paymentProviders : paymentProviders.filter((p) => p.id === "paystack");
  const selected: Provider = isSignedIn ? (paymentProvider ?? "paystack") : "paystack";

  if (!isSignedIn && !guestCheckout) {
    return (
      <div className="space-y-4 text-center">
        <h2 className="text-2xl font-bold text-foreground">Sign in to continue</h2>
        <p className="text-sm text-muted-foreground">
          Please sign in or create an account to pay for your booking.
        </p>
        <div className="flex justify-center gap-3">
          <Button asChild className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90">
            <Link href={`/login?redirectTo=${encodeURIComponent(pathname ?? "/")}`}>
              Sign in
            </Link>
          </Button>
          <Button type="button" variant="outline" onClick={prevStep}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  const restart = () => {
    resetBooking();
    goToStep(1);
  };

  /** Starts the payment for a held booking. */
  async function pay(booking: CreatedBooking) {
    if (isSignedIn) {
      const result = await initializePayment(booking.bookingId, selected);
      if (result.success && result.data?.authorizationUrl) {
        window.location.assign(result.data.authorizationUrl);
        return;
      }
      setErrorMessage(result.error || "Could not start payment. Please try again.");
      return;
    }

    if (!booking.guestAccessToken) {
      setErrorMessage("Open the link we emailed you to pay for this booking.");
      return;
    }
    // Remember the link in this tab so the guest can return to the booking after payment.
    try {
      sessionStorage.setItem(
        GUEST_RETURN_KEY,
        JSON.stringify({ reference: booking.referenceNumber, token: booking.guestAccessToken }),
      );
    } catch {
      // Storage unavailable: the emailed link still works.
    }
    const res = await fetch("/api/guest/booking/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: booking.referenceNumber, token: booking.guestAccessToken }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.authorizationUrl) {
      window.location.assign(json.authorizationUrl);
      return;
    }
    setErrorMessage(json.error ?? "Could not start payment. Please try again.");
  }

  /** Creates the held booking from the customer's choices; the server re-prices it. */
  async function reserve(): Promise<CreatedBooking | null> {
    const s = useBookingStore.getState();
    if (!s.vehicleId || !s.pickupAt || !s.returnAt) {
      setErrorMessage("Booking details are missing. Please go back and complete the earlier steps.");
      return null;
    }
    const input = {
      vehicleId: s.vehicleId,
      serviceType: s.serviceType,
      pickupAt: s.pickupAt,
      returnAt: s.returnAt,
      pickupLocation: s.pickupLocation,
      dropoffLocation: s.dropoffLocation,
      flightNumber: s.flightNumber || null,
      flightArrivalAt: s.flightArrivalAt || null,
      extras: s.extras.map((e) => ({ extraType: e.extraType, quantity: e.quantity })),
      discountCode: s.discountCode.trim() || null,
      redeemLoyaltyPoints: s.redeemLoyalty ? loyaltyPoints : 0,
      guestInfo: {
        roomNumber: s.guestInfo.roomNumber || undefined,
        specialRequests: s.guestInfo.specialRequests || undefined,
      },
    };

    const result = guestCheckout && !isSignedIn
      ? await createGuestBooking({ ...input, guest: s.guestContact })
      : await createBooking(input);

    if (!result.success || !result.data) {
      if (result.code === "VEHICLE_UNAVAILABLE") setAlternatives(result.alternatives ?? []);
      setErrorMessage(
        result.fieldErrors?.length
          ? result.fieldErrors.map((e) => e.message).join(" ")
          : (result.error ?? "Could not create your booking. Please try again."),
      );
      return null;
    }
    return result.data;
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorMessage(null);
    setAlternatives([]);
    try {
      let booking = createdBooking;
      if (!booking) {
        booking = await reserve();
        if (!booking) return;
        setCreatedBooking(booking);
        if (booking.guestAccessToken) {
          setGuestLink(
            `${window.location.origin}/guest/booking?ref=${encodeURIComponent(booking.referenceNumber)}#token=${encodeURIComponent(booking.guestAccessToken)}`,
          );
          // Guests see their link first, then choose to pay.
          toast.success("Booking held. We have emailed you your booking link.");
          return;
        }
      }
      await pay(booking);
    } catch (error) {
      console.error("Payment initialization error:", error);
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const ready = quoteStatus === "ready" && quote !== null;
  const canSubmit = !busy && (Boolean(createdBooking) || ready);
  const dueNow = quote?.amountDueNowKobo;

  const submitLabel = busy
    ? "Processing..."
    : createdBooking
      ? guestLink || !isSignedIn
        ? dueNow !== undefined
          ? `Pay ${formatKobo(dueNow)} now`
          : "Pay now"
        : "Retry payment"
      : dueNow !== undefined
        ? `Reserve and pay ${formatKobo(dueNow)}`
        : "Reserve and pay";

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Payment</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {createdBooking
            ? `Booking ${createdBooking.referenceNumber} is held for you. Complete payment to confirm it.`
            : "We hold the vehicle for you while you pay."}
        </p>
      </div>

      {createdBooking && (
        <HoldTimer
          holdExpiresAt={createdBooking.holdExpiresAt}
          onRestart={restart}
        />
      )}

      {guestLink && (
        <div className="space-y-2 rounded-lg border border-accent-gold bg-accent-gold/10 p-4" role="status">
          <p className="text-sm font-semibold">Your private booking link</p>
          <p className="text-xs text-muted-foreground">
            We emailed this link to you. It is shown once and anyone with it can manage this booking, so
            keep it private.
          </p>
          <p className="break-all rounded bg-surface-raised p-2 font-mono text-xs">{guestLink}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard?.writeText(guestLink);
              toast.success("Link copied");
            }}
          >
            Copy link
          </Button>
        </div>
      )}

      <QuoteSummary
        quote={quote}
        status={quoteStatus}
        error={quoteError}
        showDeposit
        title="Amount to pay"
      />

      {/* Payment Provider Selection */}
      <fieldset className="space-y-3">
        <legend className="text-base font-semibold">Payment Provider</legend>
        {providers.map((provider) => {
          const isSelected = selected === provider.id;
          return (
            <button
              key={provider.id}
              type="button"
              role="radio"
              aria-checked={isSelected ? "true" : "false"}
              onClick={() => setPaymentProvider(provider.id)}
              className={`relative w-full rounded-lg border p-4 text-left transition-[background-color,border-color,box-shadow,transform] duration-(--dur-fast) ease-(--ease) motion-safe:hover:[transform:scale(1.02)] motion-safe:active:[transform:scale(0.98)] ${
                isSelected
                  ? "border-accent-gold bg-accent-gold/10 shadow-md"
                  : "border-border bg-card/50 hover:border-accent-gold/50"
              }`}
            >
              {provider.recommended && (
                <div className="absolute right-4 top-4">
                  <span className="rounded-full bg-accent-gold px-2 py-1 text-xs font-semibold text-accent-gold-foreground">
                    Recommended
                  </span>
                </div>
              )}
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface-muted text-accent-gold">
                  <provider.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">{provider.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{provider.description}</p>
                </div>
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
                    isSelected ? "border-accent-gold bg-accent-gold" : "border-border bg-background"
                  }`}
                />
              </div>
            </button>
          );
        })}
      </fieldset>

      {errorMessage && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p>{errorMessage}</p>
          {alternatives.length > 0 && (
            <div className="mt-2">
              <p className="font-medium">Similar vehicles that are free for your dates:</p>
              <ul className="mt-1 list-disc pl-5">
                {alternatives.map((a) => (
                  <li key={a.id}>
                    <Link
                      className="underline"
                      href={a.slug ? `/fleet/${a.slug}` : `/vehicles/${a.id}`}
                    >
                      {a.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="rounded-lg border border-accent-blue/30 bg-accent-blue/10 p-4">
        <div className="flex gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-accent-blue" aria-hidden="true" />
          <div className="flex-1">
            <p className="text-sm font-medium text-accent-blue">Secure Payment</p>
            <p className="mt-1 text-sm text-text-muted">
              Your payment information is encrypted and secure. We never store your card details.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card/50 p-4">
        <p className="text-xs text-muted-foreground">
          By proceeding with payment, you agree to our{" "}
          <Link href="/legal/terms" className="text-accent-blue underline-offset-4 hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="text-accent-blue underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          . Cancellation policy applies as per our booking terms.
        </p>
      </div>

      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={prevStep}
          disabled={busy || Boolean(createdBooking)}
          className="flex-1 border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-accent-gold-foreground"
        >
          Back
        </Button>
        <Button
          type="submit"
          disabled={!canSubmit}
          className="flex-1 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90 disabled:opacity-50"
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
