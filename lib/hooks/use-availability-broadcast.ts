"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Subscribes to the public availability broadcast for one vehicle.
 *
 * The database sends `availability_changed` on topic `availability:<vehicleId>`
 * (migration 008a) when a blocking booking or blocked period changes. The
 * payload holds only the vehicle id and a change flag, so no identifying data
 * reaches the client.
 *
 * **Validates: Requirement 7.8**
 */
export function useAvailabilityBroadcast(
  vehicleId: string,
  onChange: () => void,
) {
  useEffect(() => {
    if (!vehicleId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`availability:${vehicleId}`)
      .on("broadcast", { event: "availability_changed" }, () => onChange())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId]);
}
