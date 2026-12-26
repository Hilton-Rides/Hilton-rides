"use client";

import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { VehicleOccupancy } from "@/lib/services/analytics.service";

/**
 * Lazy-loaded Occupancy Heatmap Component
 *
 * Requirements: 24.5, 24.7
 * - Uses next/dynamic for code splitting
 * - Displays skeleton loading state during load
 * - Chart.js is loaded only when component is rendered
 */

interface OccupancyHeatmapProps {
  data: VehicleOccupancy[];
  title?: string;
}

// Loading skeleton component
function OccupancyHeatmapSkeleton() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Skeleton className="h-6 w-48" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Skeleton className="w-full h-[300px] rounded-lg" />
      </CardContent>
    </Card>
  );
}

// Dynamically import the actual heatmap component
const OccupancyHeatmap = dynamic(
  () =>
    import("./occupancy-heatmap").then((mod) => ({
      default: mod.OccupancyHeatmap,
    })),
  {
    loading: () => <OccupancyHeatmapSkeleton />,
    ssr: false, // Charts require client-side rendering
  },
);

export function OccupancyHeatmapLazy(props: OccupancyHeatmapProps) {
  return <OccupancyHeatmap {...props} />;
}
