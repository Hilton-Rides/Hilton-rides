"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBookingSubscription } from "./use-realtime";
import { useAvailabilityBroadcast } from "./use-availability-broadcast";
import { getPublicBusyIntervals } from "@/lib/actions/availability";

/**
 * Real-Time Availability Hook
 *
 * Combines availability service with realtime subscriptions to provide
 * automatically updating blocked dates for a vehicle. Integrates with
 * TanStack Query for efficient caching and invalidation.
 *
 * **Validates: Requirements 19.4, 19.5**
 * - 19.4: Update Availability_Calendar without page reload
 * - 19.5: Update vehicle listing badges without page reload
 *
 * @param vehicleId - The vehicle ID to monitor availability for
 * @returns Object containing blocked dates, loading state, error, and refetch function
 *
 * @example
 * // In AvailabilityCalendar component
 * const { busyIntervals, isLoading, error } = useAvailability(vehicleId);
 *
 * @example
 * // In VehicleCard component for availability badge
 * const { busyIntervals } = useAvailability(vehicleId);
 * const now = new Date();
 * const isAvailableToday = !busyIntervals.some(i => i.start <= now && now < i.end);
 */
export function useAvailability(vehicleId: string) {
  const queryClient = useQueryClient();

  // Fetch blocked dates using TanStack Query
  const {
    data: busyIntervals = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["availability", vehicleId],
    // Only start/end/kind leave the server (Requirement 7.7)
    queryFn: () => getPublicBusyIntervals(vehicleId),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
  });

  // Subscribe to booking changes for this vehicle
  const { error: subscriptionError } = useBookingSubscription(
    vehicleId,
    (payload) => {
      console.log(
        `[useAvailability] Booking change detected for vehicle ${vehicleId}:`,
        payload.eventType,
      );

      // Invalidate and refetch blocked dates when bookings change
      queryClient.invalidateQueries({
        queryKey: ["availability", vehicleId],
      });

      // Also invalidate vehicle list queries to update badges
      queryClient.invalidateQueries({
        queryKey: ["vehicles"],
      });
    },
  );

  // Public broadcast from the DB (blocking bookings and blocked periods, 7.8)
  useAvailabilityBroadcast(vehicleId, () => {
    queryClient.invalidateQueries({ queryKey: ["availability", vehicleId] });
    queryClient.invalidateQueries({ queryKey: ["vehicles"] });
  });

  return {
    busyIntervals,
    isLoading,
    error: error || subscriptionError,
    refetch,
  };
}
