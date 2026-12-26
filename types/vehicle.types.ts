/**
 * Vehicle-related custom types
 * Requirements: 32.9
 */

import type { Vehicle, VehicleImage, Review } from "./database.types";

// Extended vehicle with images and reviews
export interface VehicleWithDetails extends Vehicle {
  images: VehicleImage[];
  reviews: Review[];
  averageRating: number;
  reviewCount: number;
}

// Vehicle filter options
export interface VehicleFilters {
  brand?: string;
  type?: Vehicle["type"];
  transmission?: Vehicle["transmission"];
  minPrice?: number;
  maxPrice?: number;
  minPassengers?: number;
  maxPassengers?: number;
  isAvailable?: boolean;
  isFeatured?: boolean;
  searchQuery?: string;
}

// Vehicle specifications structure
export interface VehicleSpecifications {
  fuelType?: string;
  engineSize?: string;
  color?: string;
  features?: string[];
  safetyFeatures?: string[];
  entertainment?: string[];
}

// Vehicle availability info
export interface VehicleAvailability {
  vehicleId: string;
  isAvailable: boolean;
  blockedDates: Date[];
  nextAvailableDate?: Date;
}

// Vehicle comparison data
export interface VehicleComparison {
  vehicles: VehicleWithDetails[];
  comparisonFields: {
    field: string;
    label: string;
    values: (string | number | boolean)[];
  }[];
}

// Vehicle statistics for admin
export interface VehicleStats {
  totalVehicles: number;
  availableVehicles: number;
  featuredVehicles: number;
  averagePrice: number;
  mostBookedVehicle?: Vehicle;
  leastBookedVehicle?: Vehicle;
}
