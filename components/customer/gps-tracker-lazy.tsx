"use client";

import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Lazy-loaded GPS Tracker Component
 *
 * Requirements: 24.5, 24.7
 * - Uses next/dynamic for code splitting
 * - Displays skeleton loading state during load
 * - Google Maps API is loaded only when component is rendered
 */

interface GPSTrackerProps {
  bookingId: string;
  vehicleId: string;
}

// Loading skeleton component
function GPSTrackerSkeleton() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Skeleton className="h-5 w-5 rounded-full" />
          <Skeleton className="h-6 w-32" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Skeleton className="w-full h-[400px] rounded-lg" />
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </CardContent>
    </Card>
  );
}

// Dynamically import the actual GPS tracker component
const GPSTracker = dynamic(
  () => import("./gps-tracker").then((mod) => ({ default: mod.GPSTracker })),
  {
    loading: () => <GPSTrackerSkeleton />,
    ssr: false, // Maps require client-side rendering
  },
);

export function GPSTrackerLazy(props: GPSTrackerProps) {
  return <GPSTracker {...props} />;
}
