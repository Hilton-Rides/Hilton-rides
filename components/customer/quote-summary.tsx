"use client";

/**
 * Displays a server-computed quote. Every figure is read from the quote
 * (integer kobo); nothing is calculated here (Requirements 12.1, 12.2).
 */
import { Loader2 } from "lucide-react";
import type { Quote } from "@/lib/pricing/types";
import type { QuoteStatus } from "@/lib/stores/booking-store";
import { formatKobo } from "@/lib/utils/currency";

interface QuoteSummaryProps {
  quote: Quote | null;
  status: QuoteStatus;
  error: string | null;
  /** Show the amount-due-now / deposit block (payment step). */
  showDeposit?: boolean;
  title?: string;
}

export function QuoteSummary({
  quote,
  status,
  error,
  showDeposit = false,
  title = "Pricing Breakdown",
}: QuoteSummaryProps) {
  if (status === "idle" && !quote) {
    return (
      <div className="rounded-lg border border-border bg-card/50 p-4 text-sm text-muted-foreground">
        Choose your pickup and return times to see the price.
      </div>
    );
  }

  if (status === "error") {
    return (
      <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {error ?? "Pricing is unavailable. Please try again or contact us."}
      </div>
    );
  }

  if (!quote) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-lg border border-border bg-card/50 p-4 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Calculating price...
      </div>
    );
  }

  const loading = status === "loading";
  const hasDeposit = quote.amountDueNowKobo < quote.totalKobo;
  // Tax and security deposit are display lines; the rest are additive items.
  const items = quote.lineItems.filter((i) => i.kind !== "tax" && i.kind !== "security_deposit");

  return (
    <div
      className={`rounded-lg border border-accent-gold bg-card p-4 transition-opacity ${loading ? "opacity-60" : ""}`}
      aria-busy={loading}
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-semibold text-foreground">{title}</h3>
        {loading && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status">
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
            Updating...
          </span>
        )}
      </div>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            Vehicle rental ({quote.billableDays} {quote.billableDays === 1 ? "day" : "days"})
          </span>
          <span className="font-medium">{formatKobo(quote.baseKobo)}</span>
        </div>

        {items.map((item, i) => (
          <div key={`${item.kind}-${i}`} className="flex justify-between">
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-medium">{formatKobo(item.amountKobo)}</span>
          </div>
        ))}

        {quote.discountKobo > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">Discount</span>
            <span className="font-medium text-accent-blue">-{formatKobo(quote.discountKobo)}</span>
          </div>
        )}
        {quote.loyaltyDiscountKobo > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">Loyalty points</span>
            <span className="font-medium text-accent-blue">-{formatKobo(quote.loyaltyDiscountKobo)}</span>
          </div>
        )}
        {quote.taxKobo > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tax</span>
            <span className="font-medium">{formatKobo(quote.taxKobo)}</span>
          </div>
        )}

        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold">Total</span>
            <span className="text-2xl font-bold text-accent-gold" data-testid="quote-total">
              {formatKobo(quote.totalKobo)}
            </span>
          </div>
        </div>

        {quote.securityDepositKobo > 0 && (
          <p className="text-xs text-muted-foreground">
            A refundable security deposit of {formatKobo(quote.securityDepositKobo)} is held separately and is
            not part of the total above.
          </p>
        )}

        {showDeposit && hasDeposit && (
          <div className="rounded-md border border-accent-gold/60 bg-accent-gold/10 p-3" data-testid="deposit-option">
            <div className="flex justify-between font-semibold">
              <span>Deposit due now</span>
              <span className="text-accent-gold">{formatKobo(quote.amountDueNowKobo)}</span>
            </div>
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>Remaining balance, due later</span>
              <span>{formatKobo(quote.totalKobo - quote.amountDueNowKobo)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
