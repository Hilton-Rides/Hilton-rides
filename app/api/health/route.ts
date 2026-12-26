/**
 * Health Check API
 *
 * Provides system health status for monitoring.
 * Requirements: 56.4, 56.5
 */

import { NextResponse } from "next/server";
import { MonitoringService } from "@/lib/services/monitoring.service";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    // Get monitoring stats
    const health = MonitoringService.getHealthStatus();

    // Check database connectivity
    const supabase = await createClient();
    const { error: dbError } = await supabase
      .from("profiles")
      .select("id")
      .limit(1);

    const databaseHealthy = !dbError;

    // Overall health status
    const overallStatus =
      health.status === "unhealthy" || !databaseHealthy
        ? "unhealthy"
        : health.status === "degraded"
          ? "degraded"
          : "healthy";

    return NextResponse.json({
      status: overallStatus,
      timestamp: health.timestamp,
      checks: {
        api: {
          status: health.status,
          stats: health.stats,
        },
        database: {
          status: databaseHealthy ? "healthy" : "unhealthy",
        },
      },
    });
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json(
      {
        status: "unhealthy",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 503 },
    );
  }
}
