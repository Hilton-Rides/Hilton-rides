/**
 * Failed-payment recovery (platform-foundation Requirement 18.5).
 * Shows the booking reference, the hold expiry and a retry action. Reads use
 * the customer's session, so RLS limits them to their own bookings.
 */
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HOLD_STATUSES, isExpiredHold } from "@/lib/booking/holds";
import { RetryPaymentButton } from "@/components/customer/retry-payment-button";
import { HoldTimer } from "@/components/customer/hold-timer";
import { BookingStatusTimeline } from "@/components/customer/booking-status-timeline";
import type { StatusHistoryEntry } from "@/lib/booking/ui";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RetryPaymentPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  if (!UUID_RE.test(bookingId)) notFound();

  const supabase = (await createClient()) as any;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirectTo=/booking/payment/${bookingId}`);

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, reference_number, status, hold_expires_at")
    .eq("id", bookingId)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (!booking) notFound();

  // Recorded transitions; RLS limits them to the customer's own bookings.
  const { data: historyRows } = await supabase
    .from("booking_status_history")
    .select("from_status, to_status, reason, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });
  const history = (historyRows ?? []) as StatusHistoryEntry[];

  const { data: latest } = await supabase
    .from("payments")
    .select("status")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const expired = isExpiredHold(
    { id: booking.id, status: booking.status, hold_expires_at: booking.hold_expires_at },
    new Date(),
  );
  const canRetry =
    HOLD_STATUSES.includes(booking.status) && !expired && latest?.status !== "success";

  const expiry = booking.hold_expires_at
    ? new Intl.DateTimeFormat("en-NG", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Lagos",
      }).format(new Date(booking.hold_expires_at))
    : null;

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-16 text-text-primary">
      <h1 className="font-display text-3xl font-bold">
        {latest?.status === "success" ? "Payment received" : "Payment not completed"}
      </h1>
      <dl className="space-y-2 rounded-xl border border-border bg-surface-raised p-6 shadow-sm">
        <div className="flex justify-between">
          <dt className="text-text-muted">Booking reference</dt>
          <dd className="font-mono">{booking.reference_number}</dd>
        </div>
        {expiry && (
          <div className="flex justify-between">
            <dt className="text-text-muted">Vehicle held until</dt>
            <dd>{expiry}</dd>
          </div>
        )}
      </dl>
      {canRetry && booking.hold_expires_at && (
        <HoldTimer holdExpiresAt={booking.hold_expires_at} />
      )}
      {canRetry ? (
        <RetryPaymentButton bookingId={booking.id} />
      ) : latest?.status === "success" ? (
        <p>Your payment was received. We will confirm your booking shortly.</p>
      ) : (
        <p>
          The hold on this vehicle has ended or the booking can no longer be paid for. Please
          start a new booking.
        </p>
      )}
      <section aria-labelledby="timeline-heading" className="space-y-3">
        <h2 id="timeline-heading" className="text-lg font-semibold">
          Booking status
        </h2>
        <BookingStatusTimeline history={history} currentStatus={booking.status} />
      </section>
    </div>
  );
}
