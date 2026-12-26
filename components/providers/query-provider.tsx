"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

/**
 * Query Provider with Optimized Caching Configuration
 *
 * Requirements: 24.6, 37.10, 37.11
 * - Configures appropriate stale times for different data types
 * - Implements cache invalidation strategies
 * - Supports optimistic updates for mutations
 */

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Default stale time: 5 minutes for most data
            staleTime: 5 * 60 * 1000,

            // Cache time: 10 minutes (data stays in cache even when unused)
            gcTime: 10 * 60 * 1000,

            // Refetch on window focus for critical data
            refetchOnWindowFocus: true,

            // Retry failed requests with exponential backoff
            retry: 2,
            retryDelay: (attemptIndex) =>
              Math.min(1000 * 2 ** attemptIndex, 30000),

            // Refetch on reconnect for real-time data
            refetchOnReconnect: true,

            // Refetch interval for real-time data (disabled by default, enabled per query)
            refetchInterval: false,
          },
          mutations: {
            // Retry mutations once on failure
            retry: 1,

            // Default mutation options for optimistic updates
            onMutate: async () => {
              // Can be overridden per mutation
            },
            onError: (error) => {
              console.error("Mutation error:", error);
            },
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

/**
 * Query Key Factory for Consistent Cache Management
 *
 * Provides standardized query keys for cache invalidation
 */
export const queryKeys = {
  // Vehicle queries
  vehicles: {
    all: ["vehicles"] as const,
    lists: () => [...queryKeys.vehicles.all, "list"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.vehicles.lists(), filters] as const,
    details: () => [...queryKeys.vehicles.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.vehicles.details(), id] as const,
    availability: (id: string) =>
      [...queryKeys.vehicles.detail(id), "availability"] as const,
  },

  // Booking queries
  bookings: {
    all: ["bookings"] as const,
    lists: () => [...queryKeys.bookings.all, "list"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.bookings.lists(), filters] as const,
    details: () => [...queryKeys.bookings.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.bookings.details(), id] as const,
    customer: (customerId: string) =>
      [...queryKeys.bookings.lists(), "customer", customerId] as const,
  },

  // Review queries
  reviews: {
    all: ["reviews"] as const,
    lists: () => [...queryKeys.reviews.all, "list"] as const,
    vehicle: (vehicleId: string) =>
      [...queryKeys.reviews.lists(), "vehicle", vehicleId] as const,
  },

  // Loyalty queries
  loyalty: {
    all: ["loyalty"] as const,
    balance: (userId: string) =>
      [...queryKeys.loyalty.all, "balance", userId] as const,
    transactions: (userId: string) =>
      [...queryKeys.loyalty.all, "transactions", userId] as const,
  },

  // Analytics queries (longer stale time)
  analytics: {
    all: ["analytics"] as const,
    revenue: (dateRange?: { start: Date; end: Date }) =>
      [...queryKeys.analytics.all, "revenue", dateRange] as const,
    occupancy: (dateRange?: { start: Date; end: Date }) =>
      [...queryKeys.analytics.all, "occupancy", dateRange] as const,
  },

  // GPS tracking (short stale time for real-time data)
  gps: {
    all: ["gps"] as const,
    location: (vehicleId: string) =>
      [...queryKeys.gps.all, "location", vehicleId] as const,
  },
} as const;

/**
 * Stale Time Configurations for Different Data Types
 *
 * Use these constants when configuring individual queries
 */
export const staleTimes = {
  // Real-time data (30 seconds)
  realtime: 30 * 1000,

  // Frequently changing data (1 minute)
  frequent: 60 * 1000,

  // Standard data (5 minutes)
  standard: 5 * 60 * 1000,

  // Rarely changing data (15 minutes)
  stable: 15 * 60 * 1000,

  // Static data (1 hour)
  static: 60 * 60 * 1000,
} as const;
