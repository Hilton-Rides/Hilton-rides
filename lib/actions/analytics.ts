"use server";

/**
 * Analytics Server Actions
 * Requirements: 14.1-14.10
 */

import { AnalyticsService } from "@/lib/services/analytics.service";
import type {
  RevenueDataPoint,
  VehicleOccupancy,
  TopVehicle,
  MonthlyStats,
  YearOverYearMetrics,
} from "@/lib/services/analytics.service";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Get revenue trend data
 */
export async function getRevenueTrends(
  startDate: string,
  endDate: string,
): Promise<ActionResult<RevenueDataPoint[]>> {
  try {
    const data = await AnalyticsService.getRevenueTrends(
      new Date(startDate),
      new Date(endDate),
    );
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching revenue trends:", error);
    return { success: false, error: "Failed to fetch revenue trends" };
  }
}

/**
 * Get vehicle occupancy data
 */
export async function getVehicleOccupancy(
  startDate: string,
  endDate: string,
): Promise<ActionResult<VehicleOccupancy[]>> {
  try {
    const data = await AnalyticsService.getVehicleOccupancy(
      new Date(startDate),
      new Date(endDate),
    );
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching vehicle occupancy:", error);
    return { success: false, error: "Failed to fetch vehicle occupancy" };
  }
}

/**
 * Get top performing vehicles
 */
export async function getTopVehicles(
  startDate: string,
  endDate: string,
  limit: number = 10,
): Promise<ActionResult<TopVehicle[]>> {
  try {
    const data = await AnalyticsService.getTopVehicles(
      new Date(startDate),
      new Date(endDate),
      limit,
    );
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching top vehicles:", error);
    return { success: false, error: "Failed to fetch top vehicles" };
  }
}

/**
 * Get monthly statistics
 */
export async function getMonthlyStats(
  startDate: string,
  endDate: string,
): Promise<ActionResult<MonthlyStats>> {
  try {
    const data = await AnalyticsService.getMonthlyStats(
      new Date(startDate),
      new Date(endDate),
    );
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching monthly stats:", error);
    return { success: false, error: "Failed to fetch monthly stats" };
  }
}

/**
 * Get year-over-year metrics
 */
export async function getYearOverYearMetrics(
  startDate: string,
  endDate: string,
): Promise<ActionResult<YearOverYearMetrics>> {
  try {
    const data = await AnalyticsService.getYearOverYearMetrics(
      new Date(startDate),
      new Date(endDate),
    );
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching YoY metrics:", error);
    return { success: false, error: "Failed to fetch year-over-year metrics" };
  }
}

/**
 * Get customer lifetime value
 */
export async function getCustomerLifetimeValue(): Promise<
  ActionResult<number>
> {
  try {
    const data = await AnalyticsService.getCustomerLifetimeValue();
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching customer LTV:", error);
    return { success: false, error: "Failed to fetch customer lifetime value" };
  }
}
