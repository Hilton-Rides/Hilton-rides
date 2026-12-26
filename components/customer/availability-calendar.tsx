"use client";

import { useState, useMemo } from "react";
import { Calendar } from "@/components/ui/calendar";
import { calculateDays, isPastDate } from "@/lib/utils/date";
import { useAvailability } from "@/lib/hooks/use-availability";
import type { DateRange } from "react-day-picker";

interface AvailabilityCalendarProps {
  vehicleId: string;
  onDateSelect: (startDate: Date, endDate: Date, rentalDays: number) => void;
  initialRange?: DateRange;
}

export function AvailabilityCalendar({
  vehicleId,
  onDateSelect,
  initialRange,
}: AvailabilityCalendarProps) {
  const [dateRange, setDateRange] = useState<DateRange | undefined>(
    initialRange,
  );
  const { busyIntervals, isLoading } = useAvailability(vehicleId);

  // Merge busy intervals so a day is disabled only when the union fully covers it
  const mergedBusy = useMemo(() => {
    const sorted = busyIntervals
      .map((i) => ({ start: new Date(i.start).getTime(), end: new Date(i.end).getTime() }))
      .sort((a, b) => a.start - b.start);
    const merged: Array<{ start: number; end: number }> = [];
    for (const i of sorted) {
      const last = merged[merged.length - 1];
      if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
      else merged.push({ ...i });
    }
    return merged;
  }, [busyIntervals]);
  // Handle date selection
  const handleDateSelect = (range: DateRange | undefined) => {
    setDateRange(range);

    // Only call onDateSelect when both dates are selected
    if (range?.from && range?.to) {
      const rentalDays = calculateDays(range.from, range.to);
      onDateSelect(range.from, range.to, rentalDays);
    }
  };

  // Check if a date should be disabled
  const isDateDisabled = (date: Date): boolean => {
    // Disable past dates
    if (isPastDate(date)) {
      return true;
    }

    // Disable days entirely covered by a busy interval; partially busy days stay selectable
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
    return mergedBusy.some((i) => i.start <= dayStart && i.end >= dayEnd);
  };

  // Calculate rental days for display
  const rentalDays =
    dateRange?.from && dateRange?.to
      ? calculateDays(dateRange.from, dateRange.to)
      : 0;

  return (
    <div className="space-y-4">
      {/* Below 640px the box bleeds into the wizard card's padding so seven
          44px day cells fit at 360px (Req 25.3). */}
      <div className="rounded-lg border border-border bg-card p-4 max-sm:-mx-5 max-sm:rounded-none max-sm:border-x-0 max-sm:px-0">
        {isLoading ? (
          <div className="flex h-[300px] items-center justify-center">
            <div className="text-sm text-muted-foreground">
              Loading availability...
            </div>
          </div>
        ) : (
          <Calendar
            mode="range"
            selected={dateRange}
            onSelect={handleDateSelect}
            disabled={isDateDisabled}
            numberOfMonths={2}
            className="mx-auto max-sm:p-1"
          />
        )}
      </div>

      {rentalDays > 0 && (
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Rental Period:</span>
            <span className="text-sm text-muted-foreground">
              {rentalDays} {rentalDays === 1 ? "day" : "days"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
