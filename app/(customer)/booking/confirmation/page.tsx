/**
 * Booking payment result page.
 * The payment callback route (app/api/payments/callback) redirects here with
 * `?result=<kind>&booking=<id>`. The query string only selects which message
 * to show. Booking details are loaded server-side with the signed-in user's
 * session, so RLS limits them to the user's own bookings.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { GuestReturnLink } from "@/components/customer/guest-return-link";
import { BookingStatusTimeline } from "@/components/customer/booking-status-timeline";
import type { BookingStatus } from "@/lib/booking/types";
import type { StatusHistoryEntry } from "@/lib/booking/ui";

export const metadata: Metadata = {
  title: "Payment Result | Hilton Rides",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const RESULTS = [
  "confirmed",
  "refund_requested",
  "retry",
  "under_review",
  "not_found",
  "error",
] as const;
type Result = (typeof RESULTS)[number];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseResult(value: string | undefined): Result {
  return (RESULTS as readonly string[]).includes(value ?? "")
    ? (value as Result)
    : "error";
}

type BookingSummary = {
  id: string;
  reference_number: string;
  vehicle_id: string;
  status: BookingStatus;
  history: StatusHistoryEntry[];
};

async function loadBooking(id: string | undefined): Promise<BookingSummary | null> {
  if (!id || !UUID_RE.test(id)) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("bookings")
      .select("id, reference_number, vehicle_id, status")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const { data: history } = await supabase
      .from("booking_status_history")
      .select("from_status, to_status, reason, created_at")
      .eq("booking_id", id)
      .order("created_at", { ascending: true });
    return { ...(data as Omit<BookingSummary, "history">), history: (history ?? []) as StatusHistoryEntry[] };
  } catch {
    return null;
  }
}

export default async function BookingConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const result = parseResult(first(params.result));
  const booking = await loadBooking(first(params.booking));

  const reference = booking?.reference_number;
  // Retry the held booking (its hold timer and status are on the payment page).
  const retryHref = booking ? `/booking/payment/${booking.id}` : "/vehicles";

  const refBlock = reference ? (
    <p className="mt-4 text-sm text-muted-foreground">
      Booking reference:{" "}
      <span className="font-mono font-semibold text-foreground">{reference}</span>
    </p>
  ) : null;

  const support = (
    <p className="mt-4 text-sm text-muted-foreground">
      Need help? Contact us at{" "}
      <a className="text-accent-blue underline underline-offset-4" href="mailto:support@hilton-rides.com">
        support@hilton-rides.com
      </a>
      {reference ? ` and quote reference ${reference}.` : "."}
    </p>
  );

  let icon = <XCircle className="size-12 text-destructive" aria-hidden="true" />;
  let title = "We couldn't complete your payment";
  let body: React.ReactNode = (
    <>
      <p className="mt-2 text-muted-foreground">
        Something went wrong while processing your payment, or we couldn&apos;t find
        the transaction. If you were charged, you will not lose your money. Please
        contact support.
      </p>
      {support}
    </>
  );
  let actions: React.ReactNode = (
    <Button asChild>
      <Link href="/dashboard">Go to my bookings</Link>
    </Button>
  );

  switch (result) {
    case "confirmed":
      icon = <CheckCircle2 className="size-12 text-success" aria-hidden="true" />;
      title = "Booking confirmed";
      body = (
        <>
          <p className="mt-2 text-muted-foreground">
            Thank you. Your payment was received and your booking is confirmed.
          </p>
          {refBlock}
        </>
      );
      actions = (
        <Button asChild>
          <Link href="/dashboard">View my bookings</Link>
        </Button>
      );
      break;
    case "refund_requested":
      icon = <ShieldAlert className="size-12 text-accent-gold" aria-hidden="true" />;
      title = "Vehicle no longer available";
      body = (
        <>
          <p className="mt-2 text-muted-foreground">
            Your payment arrived after your reservation hold expired, and the vehicle
            is no longer available for your dates. We have requested a full refund.
          </p>
          {refBlock}
          {support}
        </>
      );
      actions = (
        <Button asChild>
          <Link href="/vehicles">Browse other vehicles</Link>
        </Button>
      );
      break;
    case "retry":
      icon = <RefreshCw className="size-12 text-accent-gold" aria-hidden="true" />;
      title = "Payment not completed";
      body = (
        <>
          <p className="mt-2 text-muted-foreground">
            Your payment did not go through and you have not been charged. You can
            try again.
          </p>
          {refBlock}
        </>
      );
      actions = (
        <Button asChild>
          <Link href={retryHref}>Retry payment</Link>
        </Button>
      );
      break;
    case "under_review":
      icon = <Clock className="size-12 text-accent-gold" aria-hidden="true" />;
      title = "Payment under review";
      body = (
        <>
          <p className="mt-2 text-muted-foreground">
            Our staff are reviewing your payment. We will update your booking once
            the review is complete. You don&apos;t need to pay again.
          </p>
          {refBlock}
          {support}
        </>
      );
      break;
    case "not_found":
    case "error":
      break;
  }

  // Rendered inside the customer layout, which supplies the navbar and <main id="main-content">.
  return (
    <div className="container mx-auto flex min-h-[60vh] max-w-xl items-center bg-surface px-4 py-16 text-text-primary">
      <section
        className="w-full rounded-xl border border-border bg-surface-raised p-8 text-center shadow-sm"
        role={result === "confirmed" ? "status" : "alert"}
      >
        <div className="flex justify-center">{icon}</div>
        <h1 className="mt-4 font-display text-3xl font-bold">{title}</h1>
        {body}
        {booking ? (
          <div className="mt-6 text-left">
            <h2 className="mb-2 text-sm font-semibold">Booking status</h2>
            <BookingStatusTimeline history={booking.history} currentStatus={booking.status} />
          </div>
        ) : (
          result !== "error" && <GuestReturnLink />
        )}
        <div className="mt-6 flex justify-center gap-3">{actions}</div>
      </section>
    </div>
  );
}
