/**
 * Admin Dashboard Home Page
 * Displays key metrics, recent bookings, and quick actions
 * Requirements: 14.5
 */

export const dynamic = 'force-dynamic';

import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DollarSign, Calendar, Car, TrendingUp } from "lucide-react";
import Link from "next/link";
import { BADGE_BASE, STATUS_TONE } from "@/components/admin/status-tone";
import { formatDate, formatNaira } from "@/lib/format/locale";

async function getDashboardMetrics() {
  const supabase = await createClient();

  // Get total bookings count
  const { count: totalBookings } = await (supabase as any)
    .from("bookings")
    .select("*", { count: "exact", head: true });

  // Get confirmed bookings for revenue calculation
  const { data: confirmedBookings } = await (supabase as any)
    .from("bookings")
    .select("total_amount")
    .in("status", ["confirmed", "active", "completed"]);

  const totalRevenue =
    confirmedBookings?.reduce(
      (sum: number, booking: any) =>
        sum + parseFloat(booking.total_amount || 0),
      0,
    ) || 0;

  // Get active rentals count
  const { count: activeRentals } = await (supabase as any)
    .from("bookings")
    .select("*", { count: "exact", head: true })
    .eq("status", "active");

  // Get recent bookings
  const { data: recentBookings } = await (supabase as any)
    .from("bookings")
    .select(
      `
      id,
      reference_number,
      status,
      total_amount,
      start_date,
      end_date,
      created_at,
      customer:profiles!customer_id(full_name, email),
      vehicle:vehicles!vehicle_id(brand, model)
    `,
    )
    .order("created_at", { ascending: false })
    .limit(5);

  return {
    totalBookings: totalBookings || 0,
    totalRevenue,
    activeRentals: activeRentals || 0,
    recentBookings: recentBookings || [],
  };
}

export default async function AdminDashboardPage() {
  const metrics = await getDashboardMetrics();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-accent-gold mb-2">
          Admin Dashboard
        </h1>
        <p className="text-text-muted">
          Welcome back! Here's an overview of your platform.
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-text-muted text-sm mb-1">
                Total Bookings
              </p>
              <p className="text-3xl font-bold text-accent-gold">
                {metrics.totalBookings}
              </p>
            </div>
            <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
              <Calendar className="text-accent-gold" size={24} />
            </div>
          </div>
        </Card>

        <Card className="border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-text-muted text-sm mb-1">Total Revenue</p>
              <p className="text-3xl font-bold text-accent-gold">
                {formatNaira(metrics.totalRevenue)}
              </p>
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
                Active Rentals
              </p>
              <p className="text-3xl font-bold text-accent-gold">
                {metrics.activeRentals}
              </p>
            </div>
            <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
              <Car className="text-accent-gold" size={24} />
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
                {formatNaira(
                  metrics.totalBookings > 0
                    ? Math.round(metrics.totalRevenue / metrics.totalBookings)
                    : 0,
                )}
              </p>
            </div>
            <div className="w-12 h-12 rounded-full bg-accent-gold/20 flex items-center justify-center">
              <TrendingUp className="text-accent-gold" size={24} />
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="border-border p-6">
        <h2 className="text-xl font-semibold text-accent-gold mb-4">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/vehicles">
            <Button className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90">
              Add New Vehicle
            </Button>
          </Link>
          <Link href="/admin/bookings">
            <Button
              variant="outline"
              className="border-accent-gold/40 text-text-primary hover:bg-accent-gold/10"
            >
              View All Bookings
            </Button>
          </Link>
          <Link href="/admin/analytics">
            <Button
              variant="outline"
              className="border-accent-gold/40 text-text-primary hover:bg-accent-gold/10"
            >
              View Analytics
            </Button>
          </Link>
          <Link href="/admin/support">
            <Button
              variant="outline"
              className="border-accent-gold/40 text-text-primary hover:bg-accent-gold/10"
            >
              Support Tickets
            </Button>
          </Link>
        </div>
      </Card>

      {/* Recent Bookings */}
      <Card className="border-border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-accent-gold">
            Recent Bookings
          </h2>
          <Link href="/admin/bookings">
            <Button
              variant="ghost"
              className="text-accent-gold hover:text-accent-gold/80"
            >
              View All
            </Button>
          </Link>
        </div>

        {metrics.recentBookings.length === 0 ? (
          <p className="text-text-muted text-center py-8">
            No bookings yet
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-text-muted font-medium">
                    Reference
                  </th>
                  <th className="text-left py-3 px-4 text-text-muted font-medium">
                    Customer
                  </th>
                  <th className="text-left py-3 px-4 text-text-muted font-medium">
                    Vehicle
                  </th>
                  <th className="text-left py-3 px-4 text-text-muted font-medium">
                    Dates
                  </th>
                  <th className="text-left py-3 px-4 text-text-muted font-medium">
                    Amount
                  </th>
                  <th className="text-left py-3 px-4 text-text-muted font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {metrics.recentBookings.map((booking: any) => (
                  <tr
                    key={booking.id}
                    className="border-b border-border hover:bg-accent-gold/5"
                  >
                    <td className="py-3 px-4 text-text-primary">
                      {booking.reference_number}
                    </td>
                    <td className="py-3 px-4 text-text-primary">
                      {booking.customer?.full_name || "N/A"}
                    </td>
                    <td className="py-3 px-4 text-text-primary">
                      {booking.vehicle?.brand} {booking.vehicle?.model}
                    </td>
                    <td className="py-3 px-4 text-text-primary">
                      {formatDate(booking.start_date)} -{" "}
                      {formatDate(booking.end_date)}
                    </td>
                    <td className="py-3 px-4 text-text-primary">
                      {formatNaira(parseFloat(booking.total_amount))}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`
                          ${BADGE_BASE}
                          ${
                            booking.status === "confirmed"
                              ? STATUS_TONE.success
                              : booking.status === "active"
                                ? STATUS_TONE.info
                                : booking.status === "completed"
                                  ? STATUS_TONE.neutral
                                  : booking.status === "cancelled"
                                    ? STATUS_TONE.danger
                                    : STATUS_TONE.pending
                          }
                        `}
                      >
                        {booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
