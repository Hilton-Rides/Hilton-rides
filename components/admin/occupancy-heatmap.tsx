/**
 * Occupancy Heatmap Component
 * Displays vehicle occupancy rates as a bar chart
 * Requirements: 14.3
 */

"use client";

import { useEffect, useRef } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import type { VehicleOccupancy } from "@/lib/services/analytics.service";
import { useChartTokens, withAlpha } from "./chart-tokens";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
);

interface OccupancyHeatmapProps {
  data: VehicleOccupancy[];
}

export function OccupancyHeatmap({ data }: OccupancyHeatmapProps) {
  const chartRef = useRef<ChartJS<"bar">>(null);
  const tokens = useChartTokens();

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, []);

  if (data.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-text-muted">
          No occupancy data available for this period
        </p>
      </div>
    );
  }

  // Sort by occupancy rate descending
  const sortedData = [...data].sort(
    (a, b) => b.occupancy_rate - a.occupancy_rate,
  );

  // Generate colors based on occupancy rate (gradient from low to high)
  const backgroundColors = sortedData.map((item) => {
    const rate = item.occupancy_rate;
    if (rate >= 80) return withAlpha(tokens.accentGold, 0.9); // Gold - high occupancy
    if (rate >= 60) return withAlpha(tokens.accentGold, 0.7); // Medium gold
    if (rate >= 40) return withAlpha(tokens.accentGold, 0.5); // Light gold
    if (rate >= 20) return withAlpha(tokens.accentGold, 0.3); // Very light gold
    return withAlpha(tokens.accentGold, 0.2); // Minimal gold - low occupancy
  });

  const chartData = {
    labels: sortedData.map((d) => d.vehicle_name),
    datasets: [
      {
        label: "Occupancy Rate (%)",
        data: sortedData.map((d) => d.occupancy_rate),
        backgroundColor: backgroundColors,
        borderColor: tokens.accentGold,
        borderWidth: 1,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: "y" as const,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: tokens.surfaceRaised,
        titleColor: tokens.accentGold,
        bodyColor: tokens.textPrimary,
        borderColor: tokens.border,
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: function (context: any) {
            const item = sortedData[context.dataIndex];
            return [
              `Occupancy: ${item.occupancy_rate.toFixed(1)}%`,
              `Days Booked: ${item.total_days_booked}`,
            ];
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          color: tokens.border,
        },
        ticks: {
          color: tokens.textMuted,
          font: {
            size: 11,
          },
          callback: function (value: any) {
            return value + "%";
          },
        },
        max: 100,
      },
      y: {
        grid: {
          display: false,
        },
        ticks: {
          color: tokens.textMuted,
          font: {
            size: 11,
          },
        },
      },
    },
  };

  return (
    <div className="h-[400px]">
      <Bar ref={chartRef} data={chartData} options={options} />
    </div>
  );
}
