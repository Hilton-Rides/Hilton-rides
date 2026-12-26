"use client";

/**
 * After paying as a guest the customer returns signed out, so the confirmation
 * page cannot load the booking. If this tab started the guest payment, offer a
 * link back to the booking (the same link we emailed). In another browser the
 * emailed link is the way back.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GUEST_RETURN_KEY } from "@/lib/booking/ui";



export function GuestReturnLink() {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(GUEST_RETURN_KEY);
      if (!raw) return;
      const { reference, token } = JSON.parse(raw) as { reference?: string; token?: string };
      if (reference && token) {
        setHref(`/guest/booking?ref=${encodeURIComponent(reference)}#token=${encodeURIComponent(token)}`);
      }
    } catch {
      // Ignore unreadable storage.
    }
  }, []);

  return (
    <div className="mt-4 text-sm text-muted-foreground">
      {href ? (
        <Button asChild>
          <Link href={href}>View my booking</Link>
        </Button>
      ) : (
        <p>Booked as a guest? Open the booking link in your confirmation email to see your booking.</p>
      )}
    </div>
  );
}
