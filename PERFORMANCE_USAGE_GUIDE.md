# Performance Optimization Usage Guide

This guide shows how to use the performance optimizations implemented in Task 32.

## 1. Using Lazy-Loaded Components

### Vehicle Gallery

**Before:**

```tsx
import { VehicleGallery } from "@/components/customer/vehicle-gallery";

export default function VehicleDetailsPage() {
  return <VehicleGallery images={vehicleImages} vehicleName={vehicle.name} />;
}
```

**After:**

```tsx
import { VehicleGalleryLazy } from "@/components/customer/vehicle-gallery-lazy";

export default function VehicleDetailsPage() {
  return (
    <VehicleGalleryLazy images={vehicleImages} vehicleName={vehicle.name} />
  );
}
```

### GPS Tracker

**Before:**

```tsx
import { GPSTracker } from "@/components/customer/gps-tracker";

export default function DashboardPage() {
  return <GPSTracker bookingId={booking.id} vehicleId={booking.vehicle_id} />;
}
```

**After:**

```tsx
import { GPSTrackerLazy } from "@/components/customer/gps-tracker-lazy";

export default function DashboardPage() {
  return (
    <GPSTrackerLazy bookingId={booking.id} vehicleId={booking.vehicle_id} />
  );
}
```

### Admin Charts

**Before:**

```tsx
import { RevenueChart } from "@/components/admin/revenue-chart";
import { OccupancyHeatmap } from "@/components/admin/occupancy-heatmap";

export default function AnalyticsPage() {
  return (
    <>
      <RevenueChart data={revenueData} />
      <OccupancyHeatmap data={occupancyData} />
    </>
  );
}
```

**After:**

```tsx
import { RevenueChartLazy } from "@/components/admin/revenue-chart-lazy";
import { OccupancyHeatmapLazy } from "@/components/admin/occupancy-heatmap-lazy";

export default function AnalyticsPage() {
  return (
    <>
      <RevenueChartLazy data={revenueData} />
      <OccupancyHeatmapLazy data={occupancyData} />
    </>
  );
}
```

## 2. Using Skeleton Loaders

### Vehicle Listing Page

```tsx
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "@/components/providers/query-provider";
import { VehicleGridSkeleton } from "@/components/shared/skeleton-loaders";
import { getVehicles } from "@/lib/actions/vehicles";

export default function VehiclesPage() {
  const { data: vehicles, isLoading } = useQuery({
    queryKey: queryKeys.vehicles.list(),
    queryFn: () => getVehicles(),
    staleTime: staleTimes.standard, // 5 minutes
  });

  if (isLoading) {
    return <VehicleGridSkeleton count={6} />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {vehicles?.map((vehicle) => (
        <VehicleCard key={vehicle.id} vehicle={vehicle} />
      ))}
    </div>
  );
}
```

### Dashboard Bookings

```tsx
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "@/components/providers/query-provider";
import { BookingCardSkeleton } from "@/components/shared/skeleton-loaders";
import { getCustomerBookings } from "@/lib/actions/bookings";

export default function DashboardPage() {
  const { data: bookings, isLoading } = useQuery({
    queryKey: queryKeys.bookings.customer(userId),
    queryFn: () => getCustomerBookings(userId),
    staleTime: staleTimes.frequent, // 1 minute
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <BookingCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {bookings?.map((booking) => (
        <BookingCard key={booking.id} booking={booking} />
      ))}
    </div>
  );
}
```

### Admin Data Table

```tsx
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "@/components/providers/query-provider";
import { DataTableSkeleton } from "@/components/shared/skeleton-loaders";
import { getAllBookings } from "@/lib/actions/bookings";

export default function AdminBookingsPage() {
  const { data: bookings, isLoading } = useQuery({
    queryKey: queryKeys.bookings.list(),
    queryFn: () => getAllBookings(),
    staleTime: staleTimes.frequent, // 1 minute
  });

  if (isLoading) {
    return <DataTableSkeleton rows={10} columns={6} />;
  }

  return <BookingsDataTable data={bookings} />;
}
```

## 3. Using TanStack Query with Optimized Caching

### Basic Query with Appropriate Stale Time

```tsx
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "@/components/providers/query-provider";

// Real-time data (GPS location)
const { data: location } = useQuery({
  queryKey: queryKeys.gps.location(vehicleId),
  queryFn: () => fetchGPSLocation(vehicleId),
  staleTime: staleTimes.realtime, // 30 seconds
  refetchInterval: 30000, // Refetch every 30 seconds
});

// Frequently changing data (bookings)
const { data: bookings } = useQuery({
  queryKey: queryKeys.bookings.customer(userId),
  queryFn: () => getCustomerBookings(userId),
  staleTime: staleTimes.frequent, // 1 minute
});

// Standard data (vehicles)
const { data: vehicles } = useQuery({
  queryKey: queryKeys.vehicles.list(),
  queryFn: () => getVehicles(),
  staleTime: staleTimes.standard, // 5 minutes
});

// Stable data (reviews)
const { data: reviews } = useQuery({
  queryKey: queryKeys.reviews.vehicle(vehicleId),
  queryFn: () => getVehicleReviews(vehicleId),
  staleTime: staleTimes.stable, // 15 minutes
});

// Static data (analytics)
const { data: analytics } = useQuery({
  queryKey: queryKeys.analytics.revenue({ start, end }),
  queryFn: () => getRevenueData(start, end),
  staleTime: staleTimes.static, // 1 hour
});
```

### Mutation with Cache Invalidation

```tsx
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/components/providers/query-provider";
import { createBooking } from "@/lib/actions/bookings";

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createBooking,
    onSuccess: (data) => {
      // Invalidate related queries
      queryClient.invalidateQueries({
        queryKey: queryKeys.bookings.all,
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.vehicles.availability(data.vehicle_id),
      });
    },
  });
}
```

### Optimistic Update

```tsx
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/components/providers/query-provider";
import { updateProfile } from "@/lib/actions/profile";

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateProfile,
    onMutate: async (newProfile) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.profile.detail(userId),
      });

      // Snapshot previous value
      const previousProfile = queryClient.getQueryData(
        queryKeys.profile.detail(userId),
      );

      // Optimistically update cache
      queryClient.setQueryData(queryKeys.profile.detail(userId), newProfile);

      // Return context with previous value
      return { previousProfile };
    },
    onError: (err, newProfile, context) => {
      // Rollback on error
      queryClient.setQueryData(
        queryKeys.profile.detail(userId),
        context?.previousProfile,
      );
    },
    onSettled: () => {
      // Refetch after mutation
      queryClient.invalidateQueries({
        queryKey: queryKeys.profile.detail(userId),
      });
    },
  });
}
```

### Supabase Realtime Integration

```tsx
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "@/components/providers/query-provider";
import { createClient } from "@/lib/supabase/client";

export function useVehicleAvailability(vehicleId: string) {
  const queryClient = useQueryClient();
  const supabase = createClient();

  // Query for blocked dates
  const { data: blockedDates } = useQuery({
    queryKey: queryKeys.vehicles.availability(vehicleId),
    queryFn: () => getBlockedDates(vehicleId),
    staleTime: staleTimes.realtime, // 30 seconds
  });

  // Subscribe to real-time updates
  useEffect(() => {
    const channel = supabase
      .channel(`vehicle-${vehicleId}-availability`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookings",
          filter: `vehicle_id=eq.${vehicleId}`,
        },
        () => {
          // Invalidate cache when booking changes
          queryClient.invalidateQueries({
            queryKey: queryKeys.vehicles.availability(vehicleId),
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [vehicleId, queryClient, supabase]);

  return blockedDates;
}
```

## 4. Image Optimization

### Using next/image

```tsx
import Image from "next/image";

// Above-the-fold image (use priority)
<Image
  src={vehicle.image_url}
  alt={vehicle.name}
  width={800}
  height={600}
  priority
  className="rounded-lg"
/>

// Below-the-fold image (lazy load by default)
<Image
  src={vehicle.image_url}
  alt={vehicle.name}
  width={400}
  height={300}
  className="rounded-lg"
/>

// Fill container (responsive)
<div className="relative aspect-video">
  <Image
    src={vehicle.image_url}
    alt={vehicle.name}
    fill
    className="object-cover rounded-lg"
    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
  />
</div>
```

## 5. Route-Based Code Splitting

Next.js automatically code-splits by route. To further optimize:

### Dynamic Imports for Heavy Components

```tsx
import dynamic from "next/dynamic";

// Lazy load booking wizard (heavy component)
const BookingWizard = dynamic(
  () => import("@/components/customer/booking-wizard"),
  {
    loading: () => <FormSkeleton fields={5} />,
    ssr: false,
  },
);

// Lazy load admin sidebar (not needed on initial load)
const AdminSidebar = dynamic(() => import("@/components/admin/admin-sidebar"), {
  loading: () => <div className="w-64 h-screen bg-gray-100 animate-pulse" />,
});
```

### Conditional Loading

```tsx
import dynamic from "next/dynamic";
import { useState } from "react";

// Only load review modal when needed
const ReviewModal = dynamic(
  () => import("@/components/customer/review-modal"),
  { ssr: false },
);

export function BookingCard({ booking }) {
  const [showReviewModal, setShowReviewModal] = useState(false);

  return (
    <>
      <button onClick={() => setShowReviewModal(true)}>Write Review</button>

      {showReviewModal && (
        <ReviewModal
          booking={booking}
          onClose={() => setShowReviewModal(false)}
        />
      )}
    </>
  );
}
```

## 6. Performance Monitoring

### Measuring Performance

```tsx
import { useEffect } from "react";

export function usePerformanceMonitor(pageName: string) {
  useEffect(() => {
    // Measure page load time
    if (typeof window !== "undefined" && window.performance) {
      const perfData = window.performance.timing;
      const pageLoadTime = perfData.loadEventEnd - perfData.navigationStart;

      console.log(`${pageName} load time:`, pageLoadTime, "ms");

      // Send to analytics
      // trackPerformance(pageName, pageLoadTime);
    }
  }, [pageName]);
}

// Usage
export default function VehiclesPage() {
  usePerformanceMonitor("Vehicles Page");

  return <div>...</div>;
}
```

### Core Web Vitals

```tsx
import { useEffect } from "react";

export function useCoreWebVitals() {
  useEffect(() => {
    if (typeof window !== "undefined" && "web-vital" in window) {
      // Measure FCP, LCP, CLS, FID, TTFB
      import("web-vitals").then(
        ({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
          getCLS(console.log);
          getFID(console.log);
          getFCP(console.log);
          getLCP(console.log);
          getTTFB(console.log);
        },
      );
    }
  }, []);
}
```

## 7. Checklist for New Features

When adding new features, ensure:

- [ ] Heavy components (>50KB) are lazy-loaded
- [ ] Skeleton loaders are implemented for async content
- [ ] Appropriate stale times are set for queries
- [ ] Cache is invalidated after mutations
- [ ] Images use next/image with proper sizes
- [ ] Above-the-fold images have priority prop
- [ ] Query keys use the standardized factory
- [ ] Real-time updates invalidate cache
- [ ] Optimistic updates for better UX
- [ ] Bundle size is monitored

## 8. Common Pitfalls

### ❌ Don't: Import heavy libraries directly

```tsx
import { Swiper } from "swiper/react";
import { Chart } from "chart.js";
```

### ✅ Do: Use lazy-loaded wrappers

```tsx
import { VehicleGalleryLazy } from "@/components/customer/vehicle-gallery-lazy";
import { RevenueChartLazy } from "@/components/admin/revenue-chart-lazy";
```

### ❌ Don't: Use same stale time for all data

```tsx
staleTime: 60 * 1000, // 1 minute for everything
```

### ✅ Do: Use appropriate stale times

```tsx
import { staleTimes } from "@/components/providers/query-provider";

staleTime: staleTimes.realtime, // For GPS
staleTime: staleTimes.standard, // For vehicles
staleTime: staleTimes.static,   // For analytics
```

### ❌ Don't: Forget to invalidate cache

```tsx
const mutation = useMutation({
  mutationFn: createBooking,
  // No cache invalidation!
});
```

### ✅ Do: Invalidate related queries

```tsx
const mutation = useMutation({
  mutationFn: createBooking,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
  },
});
```

### ❌ Don't: Show blank screen while loading

```tsx
if (isLoading) return null;
```

### ✅ Do: Show skeleton loader

```tsx
if (isLoading) return <VehicleGridSkeleton count={6} />;
```

## Conclusion

Following these patterns ensures optimal performance across the Hilton-Rides platform. The combination of code splitting, smart caching, and skeleton loaders provides a fast, responsive user experience while minimizing bundle size and API calls.
