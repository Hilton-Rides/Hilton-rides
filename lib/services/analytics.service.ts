/**
 * Analytics Service
 * Provides analytics queries for admin dashboard
 * Requirements: 14.6
 */

import { createClient } from "@/lib/supabase/server";

export interface RevenueDataPoint {
  date: string;
  revenue: number;
  bookings: number;
}

export interface VehicleOccupancy {
  vehicle_id: string;
  vehicle_name: string;
  total_days_booked: number;
  occupancy_rate: number;
}

export interface TopVehicle {
  vehicle_id: string;
  brand: string;
  model: string;
  booking_count: number;
  total_revenue: number;
}

export interface MonthlyStats {
  total_bookings: number;
  total_revenue: number;
  new_customers: number;
  average_booking_value: number;
}

export interface YearOverYearMetrics {
  current_period_revenue: number;
  previous_period_revenue: number;
  revenue_change_percent: number;
  current_period_bookings: number;
  previous_period_bookings: number;
  bookings_change_percent: number;
}

export class AnalyticsService {
  /**
   * Get revenue trends over time
   * Requirements: 14.2, 14.6
   */
  static async getRevenueTrends(
    startDate: Date,
    endDate: Date,
  ): Promise<RevenueDataPoint[]> {
    const supabase = await createClient();

    const { data, error } = await (supabase as any).rpc("get_revenue_trends", {
      start_date: startDate.toISOString().split("T")[0],
      end_date: endDate.toISOString().split("T")[0],
    });

    if (error) {
      console.error("Error fetching revenue trends:", error);
      // Fallback to manual query if RPC doesn't exist
      return this.getRevenueTrendsManual(startDate, endDate);
    }

    return data || [];
  }

  /**
   * Manual fallback for revenue trends
   */
  private static async getRevenueTrendsManual(
    startDate: Date,
    endDate: Date,
  ): Promise<RevenueDataPoint[]> {
    const supabase = await createClient();

    const { data: bookings } = await (supabase as any)
      .from("bookings")
      .select("created_at, total_amount")
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .in("status", ["confirmed", "active", "completed"]);

    if (!bookings) return [];

    // Group by date
    const grouped = bookings.reduce(
      (
        acc: Record<string, { revenue: number; count: number }>,
        booking: any,
      ) => {
        const date = new Date(booking.created_at).toISOString().split("T")[0];
        if (!acc[date]) {
          acc[date] = { revenue: 0, count: 0 };
        }
        acc[date].revenue += parseFloat(booking.total_amount);
        acc[date].count += 1;
        return acc;
      },
      {},
    );

    return Object.entries(grouped)
      .map(([date, data]) => ({
        date,
        revenue: (data as { revenue: number; count: number }).revenue,
        bookings: (data as { revenue: number; count: number }).count,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Get vehicle occupancy rates
   * Requirements: 14.3, 14.6
   */
  static async getVehicleOccupancy(
    startDate: Date,
    endDate: Date,
  ): Promise<VehicleOccupancy[]> {
    const supabase = await createClient();

    // Calculate total days in period
    const totalDays = Math.ceil(
      (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
    );

    const { data: bookings } = await (supabase as any)
      .from("bookings")
      .select(
        `
        vehicle_id,
        start_date,
        end_date,
        vehicle:vehicles!vehicle_id(brand, model)
      `,
      )
      .gte("start_date", startDate.toISOString().split("T")[0])
      .lte("end_date", endDate.toISOString().split("T")[0])
      .in("status", ["confirmed", "active", "completed"]);

    if (!bookings) return [];

    // Group by vehicle and calculate days booked
    const vehicleMap = new Map<
      string,
      { name: string; days: number; vehicle: any }
    >();

    bookings.forEach((booking: any) => {
      const vehicleId = booking.vehicle_id;
      const start = new Date(booking.start_date);
      const end = new Date(booking.end_date);
      const daysBooked = Math.ceil(
        (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (!vehicleMap.has(vehicleId)) {
        vehicleMap.set(vehicleId, {
          name: `${booking.vehicle?.brand} ${booking.vehicle?.model}`,
          days: 0,
          vehicle: booking.vehicle,
        });
      }

      const current = vehicleMap.get(vehicleId)!;
      current.days += daysBooked;
    });

    return Array.from(vehicleMap.entries()).map(([vehicleId, data]) => ({
      vehicle_id: vehicleId,
      vehicle_name: data.name,
      total_days_booked: data.days,
      occupancy_rate: (data.days / totalDays) * 100,
    }));
  }

  /**
   * Get top performing vehicles
   * Requirements: 14.4, 14.6
   */
  static async getTopVehicles(
    startDate: Date,
    endDate: Date,
    limit: number = 10,
  ): Promise<TopVehicle[]> {
    const supabase = await createClient();

    const { data: bookings } = await (supabase as any)
      .from("bookings")
      .select(
        `
        vehicle_id,
        total_amount,
        vehicle:vehicles!vehicle_id(brand, model)
      `,
      )
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .in("status", ["confirmed", "active", "completed"]);

    if (!bookings) return [];

    // Group by vehicle
    const vehicleMap = new Map<
      string,
      { brand: string; model: string; count: number; revenue: number }
    >();

    bookings.forEach((booking: any) => {
      const vehicleId = booking.vehicle_id;
      if (!vehicleMap.has(vehicleId)) {
        vehicleMap.set(vehicleId, {
          brand: booking.vehicle?.brand || "Unknown",
          model: booking.vehicle?.model || "Unknown",
          count: 0,
          revenue: 0,
        });
      }

      const current = vehicleMap.get(vehicleId)!;
      current.count += 1;
      current.revenue += parseFloat(booking.total_amount);
    });

    return Array.from(vehicleMap.entries())
      .map(([vehicleId, data]) => ({
        vehicle_id: vehicleId,
        brand: data.brand,
        model: data.model,
        booking_count: data.count,
        total_revenue: data.revenue,
      }))
      .sort((a, b) => b.booking_count - a.booking_count)
      .slice(0, limit);
  }

  /**
   * Get monthly statistics
   * Requirements: 14.5, 14.6
   */
  static async getMonthlyStats(
    startDate: Date,
    endDate: Date,
  ): Promise<MonthlyStats> {
    const supabase = await createClient();

    // Get bookings
    const { data: bookings } = await (supabase as any)
      .from("bookings")
      .select("total_amount")
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .in("status", ["confirmed", "active", "completed"]);

    const totalBookings = bookings?.length || 0;
    const totalRevenue =
      bookings?.reduce(
        (sum: number, b: any) => sum + parseFloat(b.total_amount || 0),
        0,
      ) || 0;

    // Get new customers
    const { count: newCustomers } = await (supabase as any)
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .eq("role", "customer");

    return {
      total_bookings: totalBookings,
      total_revenue: totalRevenue,
      new_customers: newCustomers || 0,
      average_booking_value:
        totalBookings > 0 ? totalRevenue / totalBookings : 0,
    };
  }

  /**
   * Get year-over-year comparison metrics
   * Requirements: 14.8
   */
  static async getYearOverYearMetrics(
    startDate: Date,
    endDate: Date,
  ): Promise<YearOverYearMetrics> {
    const supabase = await createClient();

    // Calculate previous period dates (same duration, one year ago)
    const duration = endDate.getTime() - startDate.getTime();
    const prevEndDate = new Date(startDate.getTime() - 1);
    const prevStartDate = new Date(prevEndDate.getTime() - duration);

    // Current period
    const { data: currentBookings } = await (supabase as any)
      .from("bookings")
      .select("total_amount")
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .in("status", ["confirmed", "active", "completed"]);

    // Previous period
    const { data: previousBookings } = await (supabase as any)
      .from("bookings")
      .select("total_amount")
      .gte("created_at", prevStartDate.toISOString())
      .lte("created_at", prevEndDate.toISOString())
      .in("status", ["confirmed", "active", "completed"]);

    const currentRevenue =
      currentBookings?.reduce(
        (sum: number, b: any) => sum + parseFloat(b.total_amount || 0),
        0,
      ) || 0;
    const previousRevenue =
      previousBookings?.reduce(
        (sum: number, b: any) => sum + parseFloat(b.total_amount || 0),
        0,
      ) || 0;

    const currentCount = currentBookings?.length || 0;
    const previousCount = previousBookings?.length || 0;

    return {
      current_period_revenue: currentRevenue,
      previous_period_revenue: previousRevenue,
      revenue_change_percent:
        previousRevenue > 0
          ? ((currentRevenue - previousRevenue) / previousRevenue) * 100
          : 0,
      current_period_bookings: currentCount,
      previous_period_bookings: previousCount,
      bookings_change_percent:
        previousCount > 0
          ? ((currentCount - previousCount) / previousCount) * 100
          : 0,
    };
  }

  /**
   * Get customer lifetime value
   * Requirements: 14.9
   */
  static async getCustomerLifetimeValue(): Promise<number> {
    const supabase = await createClient();

    const { data: customers } = await (supabase as any)
      .from("profiles")
      .select("id")
      .eq("role", "customer");

    if (!customers || customers.length === 0) return 0;

    const { data: bookings } = await (supabase as any)
      .from("bookings")
      .select("total_amount")
      .in("status", ["confirmed", "active", "completed"]);

    const totalRevenue =
      bookings?.reduce(
        (sum: number, b: any) => sum + parseFloat(b.total_amount || 0),
        0,
      ) || 0;

    return totalRevenue / customers.length;
  }
}
