/**
 * Admin Analytics Dashboard
 * Displays revenue trends, vehicle occupancy, top vehicles, and monthly stats
 * Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.7, 14.8, 14.9
 */

"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  Users,
} from "lucide-react";
import {
  getRevenueTrends,
  getVehicleOccupancy,
  getTopVehicles,
  getMonthlyStats,
  getYearOverYearMetrics,
  getCustomerLifetimeValue,
} from "@/lib/actions/analytics";
import type {
  RevenueDataPoint,
  VehicleOccupancy,
  TopVehicle,
  MonthlyStats,
  YearOverYearMetrics,
} from "@/lib/services/analytics.service";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { formatNaira } from "@/lib/format/locale";
import { OccupancyHeatmap } from "@/components/admin/occupancy-heatmap";

export default function AnalyticsPage() {
  // Date range state (default: last 30 days)
  // The default range depends on today's date, so it is set after hydration
  // (Req 23.3); data loads once both ends are known.
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  useEffect(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    setStartDate(date.toISOString().split("T")[0]);
    setEndDate(new Date().toISOString().split("T")[0]);
  }, []);

  // Analytics data state
  const [revenueTrends, setRevenueTrends] = useState<RevenueDataPoint[]>([]);
  const [vehicleOccupancy, setVehicleOccupancy] = useState<VehicleOccupancy[]>(
    [],
  );
  const [topVehicles, setTopVehicles] = useState<TopVehicle[]>([]);
  const [monthlyStats, setMonthlyStats] = useState<MonthlyStats>({
    total_bookings: 0,
    total_revenue: 0,
    new_customers: 0,
    average_booking_value: 0,
  });
  const [yoyMetrics, setYoyMetrics] = useState<YearOverYearMetrics>({
    current_period_revenue: 0,
    previous_period_revenue: 0,
    revenue_change_percent: 0,
    current_period_bookings: 0,
    previous_period_bookings: 0,
    bookings_change_percent: 0,
  });
  const [customerLTV, setCustomerLTV] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Fetch analytics data
  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [revenue, occupancy, topVeh, stats, yoy, ltv] = await Promise.all([
        getRevenueTrends(startDate, endDate),
        getVehicleOccupancy(startDate, endDate),
        getTopVehicles(startDate, endDate, 10),
        getMonthlyStats(startDate, endDate),
        getYearOverYearMetrics(startDate, endDate),
        getCustomerLifetimeValue(),
      ]);

      setRevenueTrends(revenue.data || []);
      setVehicleOccupancy(occupancy.data || []);
      setTopVehicles(topVeh.data || []);
      setMonthlyStats(
        stats.data || {
          total_bookings: 0,
          total_revenue: 0,
          new_customers: 0,
          average_booking_value: 0,
        },
      );
      setYoyMetrics(
        yoy.data || {
          current_period_revenue: 0,
          previous_period_revenue: 0,
          revenue_change_percent: 0,
          current_period_bookings: 0,
          previous_period_bookings: 0,
          bookings_change_percent: 0,
        },
      );
      setCustomerLTV(ltv.data || 0);
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch on mount and when date range changes
  useEffect(() => {
    if (!startDate || !endDate) return;
    fetchAnalytics();
  }, [startDate, endDate]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-accent-gold mb-2">
            Analytics Dashboard
          </h1>
          <p className="text-text-muted">
            Monitor business performance and key metrics
          </p>
        </div>

        {/* Date Range Filters */}
        <Card className="border-border p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div>
              <Label htmlFor="start-date" className="text-text-muted mb-1">
                Start Date
              </Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-surface-raised border-accent-gold/40 text-text-primary"
              />
            </div>
            <div>
              <Label htmlFor="end-date" className="text-text-muted mb-1">
                End Date
              </Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-surface-raised border-accent-gold/40 text-text-primary"
              />
            </div>
            <Button
              onClick={fetchAnalytics}
              className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
            >
              Apply
            </Button>
          </div>
        </Card>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <p className="text-text-muted">Loading analytics...</p>
        </div>
      ) : (
        <>
          {/* Monthly Statistics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-muted text-sm mb-1">
                    Total Bookings
                  </p>
                  <p className="text-3xl font-bold text-accent-gold">
                    {monthlyStats.total_bookings}
                  </p>
                  {yoyMetrics.bookings_change_percent !== 0 && (
                    <div className="flex items-center gap-1 mt-2">
                      {yoyMetrics.bookings_change_percent > 0 ? (
                        <TrendingUp className="text-success" size={16} />
                      ) : (
                        <TrendingDown className="text-destructive" size={16} />
                      )}
                      <span
                        className={`text-sm ${
                          yoyMetrics.bookings_change_percent > 0
                            ? "text-success"
                            : "text-destructive"
                        }`}
                      >
                        {Math.abs(yoyMetrics.bookings_change_percent).toFixed(
                          1,
                        )}
                        % YoY
                      </span>
                    </div>
                  )}
                </div>
                <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
                  <Calendar className="text-accent-gold" size={24} />
                </div>
              </div>
            </Card>

            <Card className="border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-muted text-sm mb-1">
                    Total Revenue
                  </p>
                  <p className="text-3xl font-bold text-accent-gold">
                    {formatNaira(monthlyStats.total_revenue)}
                  </p>
                  {yoyMetrics.revenue_change_percent !== 0 && (
                    <div className="flex items-center gap-1 mt-2">
                      {yoyMetrics.revenue_change_percent > 0 ? (
                        <TrendingUp className="text-success" size={16} />
                      ) : (
                        <TrendingDown className="text-destructive" size={16} />
                      )}
                      <span
                        className={`text-sm ${
                          yoyMetrics.revenue_change_percent > 0
                            ? "text-success"
                            : "text-destructive"
                        }`}
                      >
                        {Math.abs(yoyMetrics.revenue_change_percent).toFixed(1)}
                        % YoY
                      </span>
                    </div>
                  )}
                </div>
                <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
                  <DollarSign className="text-accent-gold" size={24} />
                </div>
              </div>
            </Card>

            <Card className="border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-muted text-sm mb-1">
                    New Customers
                  </p>
                  <p className="text-3xl font-bold text-accent-gold">
                    {monthlyStats.new_customers}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
                  <Users className="text-accent-gold" size={24} />
                </div>
              </div>
            </Card>

            <Card className="border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-muted text-sm mb-1">
                    Avg. Booking Value
                  </p>
                  <p className="text-3xl font-bold text-accent-gold">
                    {formatNaira(Math.round(monthlyStats.average_booking_value))}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
                  <DollarSign className="text-accent-gold" size={24} />
                </div>
              </div>
            </Card>
          </div>

          {/* Customer Lifetime Value */}
          <Card className="border-border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-text-muted text-sm mb-1">
                  Customer Lifetime Value
                </p>
                <p className="text-2xl font-bold text-accent-gold">
                  {formatNaira(Math.round(customerLTV))}
                </p>
                <p className="text-text-muted text-xs mt-1">
                  Average revenue per customer
                </p>
              </div>
              <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
                <Users className="text-accent-gold" size={24} />
              </div>
            </div>
          </Card>

          {/* Revenue Trend Chart */}
          <Card className="border-border p-6">
            <h2 className="text-xl font-semibold text-accent-gold mb-4">
              Revenue Trends
            </h2>
            <RevenueChart data={revenueTrends} />
          </Card>

          {/* Vehicle Occupancy Heatmap */}
          <Card className="border-border p-6">
            <h2 className="text-xl font-semibold text-accent-gold mb-4">
              Vehicle Occupancy Rates
            </h2>
            <OccupancyHeatmap data={vehicleOccupancy} />
          </Card>

          {/* Top Performing Vehicles */}
          <Card className="border-border p-6">
            <h2 className="text-xl font-semibold text-accent-gold mb-4">
              Top Performing Vehicles
            </h2>
            {topVehicles.length === 0 ? (
              <p className="text-text-muted text-center py-8">
                No vehicle data available for this period
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-text-muted font-medium">
                        Rank
                      </th>
                      <th className="text-left py-3 px-4 text-text-muted font-medium">
                        Vehicle
                      </th>
                      <th className="text-left py-3 px-4 text-text-muted font-medium">
                        Bookings
                      </th>
                      <th className="text-left py-3 px-4 text-text-muted font-medium">
                        Revenue
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {topVehicles.map((vehicle, index) => (
                      <tr
                        key={vehicle.vehicle_id}
                        className="border-b border-border hover:bg-accent-gold/5"
                      >
                        <td className="py-3 px-4 text-text-primary">
                          <div className="flex items-center gap-2">
                            <span className="text-accent-gold font-bold">
                              #{index + 1}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-text-primary">
                          {vehicle.brand} {vehicle.model}
                        </td>
                        <td className="py-3 px-4 text-text-primary">
                          {vehicle.booking_count}
                        </td>
                        <td className="py-3 px-4 text-text-primary">
                          {formatNaira(vehicle.total_revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
