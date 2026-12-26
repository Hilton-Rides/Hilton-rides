"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * Generic Realtime Subscription Hook
 *
 * Subscribes to Supabase Realtime channels for database table changes.
 * Supports bookings table for availability updates and gps_locations for live tracking.
 *
 * **Validates: Requirements 19.1-19.5**
 * - 19.1: Subscribe to Supabase Realtime channels for booking updates
 * - 19.2: Broadcast availability change when booking is created
 * - 19.3: Broadcast availability change when booking is cancelled
 * - 19.4: Update Availability_Calendar without page reload
 * - 19.5: Update vehicle listing badges without page reload
 *
 * @template T - The table name from the database schema
 * @param table - The database table to subscribe to
 * @param config - Realtime subscription configuration
 * @param onUpdate - Callback function triggered when data changes
 * @returns Object containing subscription error state
 *
 * @example
 * // Subscribe to bookings for a specific vehicle
 * useRealtimeSubscription(
 *   "bookings",
 *   {
 *     event: "*",
 *     schema: "public",
 *     filter: `vehicle_id=eq.${vehicleId}`,
 *   },
 *   (payload) => {
 *     // Refetch blocked dates
 *     queryClient.invalidateQueries(['availability', vehicleId]);
 *   }
 * );
 *
 * @example
 * // Subscribe to GPS locations for tracking
 * useRealtimeSubscription(
 *   "gps_locations",
 *   {
 *     event: "INSERT",
 *     schema: "public",
 *     filter: `vehicle_id=eq.${vehicleId}`,
 *   },
 *   (payload) => {
 *     // Update map marker position
 *     setMarkerPosition(payload.new);
 *   }
 * );
 */

type TableName = keyof Database["public"]["Tables"];
type TableRow<T extends TableName> = Database["public"]["Tables"][T]["Row"];

export interface RealtimeSubscriptionConfig {
  event: "INSERT" | "UPDATE" | "DELETE" | "*";
  schema: "public";
  filter?: string;
}

export function useRealtimeSubscription<T extends TableName>(
  table: T,
  config: RealtimeSubscriptionConfig,
  onUpdate: (payload: RealtimePostgresChangesPayload<TableRow<T>>) => void,
) {
  const [error, setError] = useState<Error | null>(null);
  const supabase = createClient();

  useEffect(() => {
    let channel: RealtimeChannel;

    const setupSubscription = async () => {
      try {
        // Create a unique channel name
        const channelName = `${table}_${config.event}_${Date.now()}`;

        // Subscribe to the table changes
        channel = supabase
          .channel(channelName)
          .on(
            "postgres_changes",
            {
              event: config.event,
              schema: config.schema,
              table: table,
              filter: config.filter,
            },
            (payload) => {
              onUpdate(payload as RealtimePostgresChangesPayload<TableRow<T>>);
            },
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              console.log(`[Realtime] Subscribed to ${table} changes`);
            } else if (status === "CHANNEL_ERROR") {
              setError(new Error(`Failed to subscribe to ${table} changes`));
            } else if (status === "TIMED_OUT") {
              setError(new Error(`Subscription to ${table} timed out`));
            }
          });
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Unknown subscription error"),
        );
      }
    };

    setupSubscription();

    // Cleanup subscription on unmount
    return () => {
      if (channel) {
        supabase.removeChannel(channel);
        console.log(`[Realtime] Unsubscribed from ${table} changes`);
      }
    };
  }, [table, config.event, config.schema, config.filter, onUpdate, supabase]);

  return { error };
}

/**
 * Hook for subscribing to booking changes for a specific vehicle
 *
 * **Validates: Requirements 19.1, 19.4, 19.5**
 *
 * @param vehicleId - The vehicle ID to monitor
 * @param onUpdate - Callback when bookings change
 * @returns Object containing subscription error state
 *
 * @example
 * useBookingSubscription(vehicleId, () => {
 *   queryClient.invalidateQueries(['availability', vehicleId]);
 * });
 */
export function useBookingSubscription(
  vehicleId: string,
  onUpdate: (
    payload: RealtimePostgresChangesPayload<
      Database["public"]["Tables"]["bookings"]["Row"]
    >,
  ) => void,
) {
  return useRealtimeSubscription(
    "bookings",
    {
      event: "*",
      schema: "public",
      filter: `vehicle_id=eq.${vehicleId}`,
    },
    onUpdate,
  );
}

/**
 * Hook for subscribing to GPS location updates for a specific vehicle
 *
 * **Validates: Requirement 20.3** (GPS tracking updates)
 *
 * @param vehicleId - The vehicle ID to track
 * @param onUpdate - Callback when GPS location updates
 * @returns Object containing subscription error state
 *
 * @example
 * useGPSSubscription(vehicleId, (payload) => {
 *   setMarkerPosition({
 *     lat: payload.new.latitude,
 *     lng: payload.new.longitude
 *   });
 * });
 */
export function useGPSSubscription(
  vehicleId: string,
  onUpdate: (
    payload: RealtimePostgresChangesPayload<
      Database["public"]["Tables"]["gps_locations"]["Row"]
    >,
  ) => void,
) {
  return useRealtimeSubscription(
    "gps_locations",
    {
      event: "INSERT",
      schema: "public",
      filter: `vehicle_id=eq.${vehicleId}`,
    },
    onUpdate,
  );
}

/**
 * Hook for subscribing to all booking changes (admin use)
 *
 * **Validates: Requirement 19.1**
 *
 * @param onUpdate - Callback when any booking changes
 * @returns Object containing subscription error state
 *
 * @example
 * useAllBookingsSubscription((payload) => {
 *   toast.success('New booking received!');
 *   queryClient.invalidateQueries(['bookings']);
 * });
 */
export function useAllBookingsSubscription(
  onUpdate: (
    payload: RealtimePostgresChangesPayload<
      Database["public"]["Tables"]["bookings"]["Row"]
    >,
  ) => void,
) {
  return useRealtimeSubscription(
    "bookings",
    {
      event: "INSERT",
      schema: "public",
    },
    onUpdate,
  );
}
