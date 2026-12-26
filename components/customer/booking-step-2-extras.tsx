"use client";

import { useEffect, useState } from "react";
import { useBookingStore } from "@/lib/stores/booking-store";
import type { BookingExtraInput } from "@/lib/validations/booking.schema";
import { Button } from "@/components/ui/button";
import { QuoteSummary } from "@/components/customer/quote-summary";
import { formatKobo } from "@/lib/utils/currency";
import { getExtrasCatalog, type ExtraOption } from "@/lib/actions/quote";
import { Baby, Map as MapIcon, Plug, Plus, ShieldCheck, Wifi, type LucideIcon } from "lucide-react";

// Presentation only. Names and prices come from the server catalogue.
const EXTRA_META: Record<string, { description: string; icon: LucideIcon }> = {
  child_seat: { description: "Safety-certified child seat for young passengers", icon: Baby },
  insurance: { description: "Comprehensive coverage with zero deductible", icon: ShieldCheck },
  wifi: { description: "High-speed internet hotspot for the journey", icon: Wifi },
  gps: { description: "Premium GPS device with real-time traffic", icon: MapIcon },
  phone_charger: { description: "Multi-device charging station", icon: Plug },
};

export function BookingStep2Extras() {
  const {
    extras,
    quote,
    quoteStatus,
    quoteError,
    addExtra,
    removeExtra,
    nextStep,
    prevStep,
  } = useBookingStore();

  const [catalog, setCatalog] = useState<ExtraOption[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getExtrasCatalog()
      .then((c) => !cancelled && setCatalog(c))
      .catch(() => !cancelled && setCatalogError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const quantityOf = (type: string) =>
    extras.find((e) => e.extraType === type)?.quantity ?? 0;

  const toggle = (type: BookingExtraInput["extraType"]) => {
    if (quantityOf(type) > 0) removeExtra(type);
    else addExtra({ extraType: type, quantity: 1 });
  };

  const change = (type: BookingExtraInput["extraType"], delta: number) => {
    const next = Math.max(1, Math.min(10, quantityOf(type) + delta));
    if (next !== quantityOf(type)) addExtra({ extraType: type, quantity: next });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    nextStep();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Add Extras</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enhance your experience with optional extras.
        </p>
      </div>

      {catalogError && (
        <p role="alert" className="text-sm text-destructive">
          Extras could not be loaded. You can continue without extras.
        </p>
      )}
      {!catalog && !catalogError && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading extras...
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(catalog ?? []).map((extra) => {
          const type = extra.type as BookingExtraInput["extraType"];
          const meta = EXTRA_META[extra.type] ?? { description: "", icon: Plus };
          const quantity = quantityOf(extra.type);
          const isSelected = quantity > 0;

          return (
            <div
              key={extra.type}
              className={`rounded-lg border p-4 transition-all ${
                isSelected
                  ? "border-accent-gold bg-accent-gold/10"
                  : "border-border bg-card/50 hover:border-accent-gold/50"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <meta.icon className="h-6 w-6 text-accent-gold" aria-hidden="true" />
                    <h3 className="font-semibold text-foreground">{extra.name}</h3>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{meta.description}</p>
                  <p className="mt-2 text-sm font-medium text-accent-gold">
                    {formatKobo(extra.unitPriceKobo)}
                    {extra.perDay ? "/day" : ""}
                  </p>
                </div>

                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected ? "true" : "false"}
                  aria-label={`Add ${extra.name}`}
                  onClick={() => toggle(type)}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    isSelected
                      ? "border-accent-gold bg-accent-gold"
                      : "border-border bg-background"
                  }`}
                >
                  {isSelected && (
                    <svg
                      className="h-4 w-4 text-accent-gold-foreground"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </button>
              </div>

              {isSelected && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">Quantity:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Decrease ${extra.name} quantity`}
                      onClick={() => change(type, -1)}
                      disabled={quantity <= 1}
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background hover:bg-accent disabled:opacity-50"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-medium">{quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${extra.name} quantity`}
                      onClick={() => change(type, 1)}
                      disabled={quantity >= 10}
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background hover:bg-accent disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <QuoteSummary
        quote={quote}
        status={quoteStatus}
        error={quoteError}
        title="Price Preview"
      />

      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={prevStep}
          className="flex-1 border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-accent-gold-foreground"
        >
          Back
        </Button>
        <Button
          type="submit"
          disabled={quoteStatus === "error"}
          className="flex-1 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
        >
          Continue to Review
        </Button>
      </div>
    </form>
  );
}
