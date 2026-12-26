"use client";

/**
 * Countdown to the end of the vehicle hold (Requirement 9). When it reaches
 * zero the hold is gone (the server cancels it as `hold_expired`), so the
 * customer is asked to start again.
 */
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { holdCountdown } from "@/lib/booking/ui";

interface HoldTimerProps {
  holdExpiresAt: string;
  /** Called once when the hold expires. */
  onExpire?: () => void;
  /** Called when the customer chooses to start a new booking. */
  onRestart?: () => void;
}

export function HoldTimer({ holdExpiresAt, onExpire, onRestart }: HoldTimerProps) {
  // The clock starts after hydration so the server and first client render
  // match (Req 23.3); until then the timer shows a neutral placeholder.
  const [now, setNow] = useState<Date | null>(null);
  const countdown = now ? holdCountdown(holdExpiresAt, now) : null;
  const expired = countdown?.expired ?? false;

  useEffect(() => {
    setNow(new Date());
    if (expired) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [expired]);

  useEffect(() => {
    if (expired) onExpire?.();
    // onExpire is intentionally not a dependency: it fires once on expiry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  if (expired) {
    return (
      <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4">
        <p className="font-medium text-destructive">Your hold on this vehicle has expired.</p>
        <p className="mt-1 text-sm text-destructive">
          The vehicle has been released. Please start a new booking to check availability again.
        </p>
        {onRestart && (
          <Button type="button" onClick={onRestart} className="mt-3 bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90">
            Start a new booking
          </Button>
        )}
      </div>
    );
  }

  const urgent = countdown !== null && countdown.minutes < 5;
  return (
    <div
      role="timer"
      aria-live="off"
      className={`flex items-center gap-3 rounded-lg border p-4 ${
        urgent ? "border-warning/60 bg-warning/10" : "border-accent-gold/60 bg-accent-gold/10"
      }`}
    >
      <Clock className={`size-5 ${urgent ? "text-warning" : ""}`} aria-hidden="true" />
      <div>
        <p className="text-sm font-medium">Vehicle held for you</p>
        <p className="text-xs text-muted-foreground">Complete payment before the timer runs out.</p>
      </div>
      <span className="ml-auto font-mono text-xl font-bold" data-testid="hold-countdown">
        {countdown ? countdown.label : "--:--"}
      </span>
    </div>
  );
}
