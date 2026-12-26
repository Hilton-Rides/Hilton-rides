/**
 * Vehicle Comparison Store
 * Manages vehicle comparison state with sessionStorage persistence
 * Requirements: 59.6
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Vehicle } from "@/types/database.types";

interface ComparisonState {
  selectedVehicles: Vehicle[];
  addVehicle: (vehicle: Vehicle) => void;
  removeVehicle: (vehicleId: string) => void;
  clearAll: () => void;
  isSelected: (vehicleId: string) => boolean;
  canAddMore: () => boolean;
}

export const useComparisonStore = create<ComparisonState>()(
  persist(
    (set, get) => ({
      selectedVehicles: [],

      addVehicle: (vehicle) => {
        const { selectedVehicles } = get();
        if (selectedVehicles.length >= 3) {
          return; // Max 3 vehicles
        }
        if (selectedVehicles.some((v) => v.id === vehicle.id)) {
          return; // Already selected
        }
        set({ selectedVehicles: [...selectedVehicles, vehicle] });
      },

      removeVehicle: (vehicleId) => {
        const { selectedVehicles } = get();
        set({
          selectedVehicles: selectedVehicles.filter((v) => v.id !== vehicleId),
        });
      },

      clearAll: () => {
        set({ selectedVehicles: [] });
      },

      isSelected: (vehicleId) => {
        const { selectedVehicles } = get();
        return selectedVehicles.some((v) => v.id === vehicleId);
      },

      canAddMore: () => {
        const { selectedVehicles } = get();
        return selectedVehicles.length < 3;
      },
    }),
    {
      name: "vehicle-comparison",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
