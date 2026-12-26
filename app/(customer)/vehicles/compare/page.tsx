/**
 * Vehicle Comparison Page
 * Displays side-by-side comparison of selected vehicles
 * Requirements: 59.1-59.7
 */

import { VehicleComparison } from "@/components/customer/vehicle-comparison";

export const metadata = {
  title: "Compare Vehicles | Hilton-Rides",
  description:
    "Compare luxury vehicles side-by-side to find the perfect rental for your needs.",
};

export default function ComparePage() {
  return <VehicleComparison />;
}
