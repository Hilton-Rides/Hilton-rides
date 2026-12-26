/**
 * Booking status timeline: recorded transitions from `booking_status_history`
 * followed by the steps still ahead on the normal path (state machine in
 * lib/booking/status.ts). Presentational; works in server or client trees.
 */
import { buildStatusTimeline, STATUS_LABELS, type StatusHistoryEntry } from "@/lib/booking/ui";
import type { BookingStatus } from "@/lib/booking/types";

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

export function BookingStatusTimeline({
  history,
  currentStatus,
}: {
  history: StatusHistoryEntry[];
  currentStatus: BookingStatus;
}) {
  const { done, upcoming } = buildStatusTimeline(history, currentStatus);

  return (
    <ol className="space-y-3" aria-label="Booking status timeline">
      {done.map((entry, i) => {
        const isCurrent = i === done.length - 1;
        return (
          <li key={`${entry.to_status}-${entry.created_at}`} className="flex gap-3">
            <span
              className={`mt-1 size-3 shrink-0 rounded-full ${isCurrent ? "bg-accent-gold" : "bg-accent-gold/50"}`}
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium">
                {STATUS_LABELS[entry.to_status] ?? entry.to_status}
                {isCurrent && <span className="ml-2 text-xs text-accent-gold">Current</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {dateFormat.format(new Date(entry.created_at))}
                {entry.reason ? ` · ${entry.reason.replace(/_/g, " ")}` : ""}
              </p>
            </div>
          </li>
        );
      })}
      {upcoming.map((status) => (
        <li key={status} className="flex gap-3 text-muted-foreground">
          <span className="mt-1 size-3 shrink-0 rounded-full border border-border" aria-hidden="true" />
          <p className="text-sm">{STATUS_LABELS[status]}</p>
        </li>
      ))}
    </ol>
  );
}
