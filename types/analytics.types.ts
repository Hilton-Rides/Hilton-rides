/**
 * Analytics and reporting types
 * Requirements: 32.9
 */

// Chart data structure
export interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string | string[];
    borderWidth?: number;
  }[];
}

// Revenue trend data
export interface RevenueTrend {
  date: string;
  revenue: number;
  bookingCount: number;
}

// Vehicle occupancy data
export interface VehicleOccupancy {
  vehicleId: string;
  vehicleName: string;
  totalDays: number;
  bookedDays: number;
  occupancyRate: number;
}

// Customer analytics
export interface CustomerAnalytics {
  totalCustomers: number;
  newCustomers: number;
  returningCustomers: number;
  averageLifetimeValue: number;
  topCustomers: {
    customerId: string;
    customerName: string;
    totalSpent: number;
    bookingCount: number;
  }[];
}

// Booking funnel analytics
export interface BookingFunnelAnalytics {
  step1Started: number;
  step2Reached: number;
  step3Reached: number;
  step4Reached: number;
  step5Reached: number;
  completed: number;
  conversionRate: number;
  dropOffPoints: {
    step: number;
    dropOffRate: number;
  }[];
}

// Date range for analytics
export interface DateRange {
  startDate: string;
  endDate: string;
}

// Analytics summary
export interface AnalyticsSummary {
  totalRevenue: number;
  totalBookings: number;
  averageBookingValue: number;
  totalCustomers: number;
  vehicleOccupancyRate: number;
  topPerformingVehicle: string;
  periodComparison: {
    revenueChange: number;
    bookingChange: number;
    customerChange: number;
  };
}
