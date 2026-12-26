/**
 * Revenue Chart Component
 * Displays revenue trends over time using Chart.js
 * Requirements: 14.2
 */

"use client";

import { useEffect, useRef } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
import type { RevenueDataPoint } from "@/lib/services/analytics.service";
import { useChartTokens, withAlpha } from "./chart-tokens";
import { formatDayMonth, formatNaira } from "@/lib/format/locale";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

interface RevenueChartProps {
  data: RevenueDataPoint[];
}

export function RevenueChart({ data }: RevenueChartProps) {
  const chartRef = useRef<ChartJS<"line">>(null);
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
          No revenue data available for this period
        </p>
      </div>
    );
  }

  const chartData = {
    labels: data.map((d) => formatDayMonth(d.date)),
    datasets: [
      {
        label: "Revenue (₦)",
        data: data.map((d) => d.revenue),
        borderColor: tokens.accentGold,
        backgroundColor: withAlpha(tokens.accentGold, 0.1),
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: tokens.accentGold,
        pointBorderColor: tokens.surfaceRaised,
        pointBorderWidth: 2,
      },
      {
        label: "Bookings",
        data: data.map((d) => d.bookings),
        borderColor: tokens.accentBlue,
        backgroundColor: withAlpha(tokens.accentBlue, 0.1),
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: tokens.accentBlue,
        pointBorderColor: tokens.surfaceRaised,
        pointBorderWidth: 2,
        yAxisID: "y1",
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index" as const,
      intersect: false,
    },
    plugins: {
      legend: {
        position: "top" as const,
        labels: {
          color: tokens.textPrimary,
          font: {
            size: 12,
          },
          padding: 15,
        },
      },
      tooltip: {
        backgroundColor: tokens.surfaceRaised,
        titleColor: tokens.accentGold,
        bodyColor: tokens.textPrimary,
        borderColor: tokens.border,
        borderWidth: 1,
        padding: 12,
        displayColors: true,
        callbacks: {
          label: function (context: any) {
            let label = context.dataset.label || "";
            if (label) {
              label += ": ";
            }
            if (context.parsed.y !== null) {
              if (context.datasetIndex === 0) {
                label += formatNaira(Number(context.parsed.y));
              } else {
                label += context.parsed.y;
              }
            }
            return label;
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
        },
      },
      y: {
        type: "linear" as const,
        display: true,
        position: "left" as const,
        grid: {
          color: tokens.border,
        },
        ticks: {
          color: tokens.accentGold,
          font: {
            size: 11,
          },
          callback: function (value: any) {
            return formatNaira(Number(value));
          },
        },
      },
      y1: {
        type: "linear" as const,
        display: true,
        position: "right" as const,
        grid: {
          drawOnChartArea: false,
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
      <Line ref={chartRef} data={chartData} options={options} />
    </div>
  );
}
