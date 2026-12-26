/**
 * Pure helpers for the booking UI (no I/O, no price maths).
 */
import { ALLOWED_TRANSITIONS } from "./status";
import type { BookingStatus } from "./types";

/** Africa/Lagos is UTC+1 all year (no DST). */
const LAGOS_OFFSET = "+01:00";

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Local calendar date of `d` as YYYY-MM-DD (the calendar returns local-midnight dates). */
export function toYmd(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** ISO instant for a Lagos wall-clock date and time, or null when either is malformed. */
export function lagosInstant(ymd: string, hm: string): string | null {
  if (!YMD.test(ymd) || !HM.test(hm)) return null;
  const d = new Date(`${ymd}T${hm}:00${LAGOS_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export interface Countdown {
  expired: boolean;
  minutes: number;
  seconds: number;
  /** mm:ss */
  label: string;
}

/** Time left until `expiresAt` (ISO) as of `now`. Invalid or past expiry counts as expired. */
export function holdCountdown(expiresAt: string | null | undefined, now: Date): Countdown {
  const end = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const ms = end - now.getTime();
  if (Number.isNaN(ms) || ms <= 0) return { expired: true, minutes: 0, seconds: 0, label: "00:00" };
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return {
    expired: false,
    minutes,
    seconds,
    label: `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
  };
}

export interface StatusHistoryEntry {
  from_status: BookingStatus | null;
  to_status: BookingStatus;
  reason?: string | null;
  created_at: string;
}

export interface TimelineView {
  /** Recorded transitions, oldest first. */
  done: StatusHistoryEntry[];
  /** Statuses still reachable on the normal path (empty once the booking is terminal). */
  upcoming: BookingStatus[];
}

const HAPPY_PATH: BookingStatus[] = ["pending", "awaiting_payment", "confirmed", "active", "completed"];

/**
 * Timeline from recorded history plus the state machine: the upcoming steps are
 * the normal-path statuses after the current one that the machine still permits
 * to be reached.
 */
export function buildStatusTimeline(history: StatusHistoryEntry[], current: BookingStatus): TimelineView {
  const done = [...history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const idx = HAPPY_PATH.indexOf(current);
  const upcoming =
    idx < 0 || (ALLOWED_TRANSITIONS[current] ?? []).length === 0 ? [] : HAPPY_PATH.slice(idx + 1);
  return { done, upcoming };
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  awaiting_payment: "Awaiting payment",
  confirmed: "Confirmed",
  assigned: "Driver assigned",
  active: "Active",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  no_show: "No show",
};

/** sessionStorage key that lets a guest return to their booking after paying in the same tab. */
export const GUEST_RETURN_KEY = "hilton-rides-guest-return";
