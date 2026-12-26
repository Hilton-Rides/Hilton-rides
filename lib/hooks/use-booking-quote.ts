"use client";

/**
 * Keeps the store's quote in step with the wizard inputs by asking the server
 * (`getBookingQuote`). Input changes are debounced, and a response is ignored
 * if the inputs changed while it was in flight. No price maths happens here.
 */
import { useEffect, useRef } from "react";
import { useBookingStore } from "@/lib/stores/booking-store";
import { getBookingQuote } from "@/lib/actions/quote";

const DEBOUNCE_MS = 400;

export function useBookingQuote(options: { enabled?: boolean; loyaltyPoints?: number } = {}) {
  const { enabled = true, loyaltyPoints = 0 } = options;
  const vehicleId = useBookingStore((s) => s.vehicleId);
  const serviceType = useBookingStore((s) => s.serviceType);
  const pickupAt = useBookingStore((s) => s.pickupAt);
  const returnAt = useBookingStore((s) => s.returnAt);
  const extras = useBookingStore((s) => s.extras);
  const discountCode = useBookingStore((s) => s.discountCode);
  const redeemLoyalty = useBookingStore((s) => s.redeemLoyalty);
  const setQuoteState = useBookingStore((s) => s.setQuoteState);
  const quote = useBookingStore((s) => s.quote);
  const quoteStatus = useBookingStore((s) => s.quoteStatus);
  const quoteError = useBookingStore((s) => s.quoteError);
  const latest = useRef(0);

  const extrasKey = JSON.stringify(extras.map((e) => [e.extraType, e.quantity]));

  useEffect(() => {
    if (!enabled || !vehicleId || !pickupAt || !returnAt) {
      latest.current += 1;
      setQuoteState({ quote: null, quoteStatus: "idle", quoteError: null });
      return;
    }

    const requestId = ++latest.current;
    setQuoteState({ quote: useBookingStore.getState().quote, quoteStatus: "loading", quoteError: null });

    const timer = setTimeout(async () => {
      try {
        const result = await getBookingQuote({
          vehicleId,
          serviceType,
          pickupAt,
          returnAt,
          extras: (JSON.parse(extrasKey) as [string, number][]).map(([extraType, quantity]) => ({
            extraType,
            quantity,
          })),
          discountCode: discountCode.trim() || null,
          redeemLoyaltyPoints: redeemLoyalty ? loyaltyPoints : 0,
        });
        if (requestId !== latest.current) return;
        setQuoteState(
          result.ok
            ? { quote: result.quote, quoteStatus: "ready", quoteError: null }
            : { quote: null, quoteStatus: "error", quoteError: result.message },
        );
      } catch {
        if (requestId !== latest.current) return;
        setQuoteState({
          quote: null,
          quoteStatus: "error",
          quoteError: "Could not load the price. Please try again.",
        });
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [
    enabled,
    vehicleId,
    serviceType,
    pickupAt,
    returnAt,
    extrasKey,
    discountCode,
    redeemLoyalty,
    loyaltyPoints,
    setQuoteState,
  ]);

  return { quote, quoteStatus, quoteError };
}
