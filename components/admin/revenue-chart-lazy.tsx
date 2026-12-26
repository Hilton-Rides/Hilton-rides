"use client";

import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { RevenueDataPoint } from "@/lib/services/analytics.service";

/**
 * Lazy-loaded Revenue Chart Component
 *
 * Requirements: 24.5, 24.7
 * - Uses next/dynamic for code splitting
 * - Displays skeleton loading state during load
 * - Chart.js is loaded only when component is rendered
 */

interface RevenueChartProps {
  data: RevenueDataPoint[];
  title?: string;
}

// Loading skeleton component
function RevenueChartSkeleton() {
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

// Dynamically import the actual chart component
const RevenueChart = dynamic(
  () =>
    import("./revenue-chart").then((mod) => ({ default: mod.RevenueChart })),
  {
    loading: () => <RevenueChartSkeleton />,
    ssr: false, // Charts require client-side rendering
  },
);

export function RevenueChartLazy(props: RevenueChartProps) {
  return <RevenueChart {...props} />;
}
