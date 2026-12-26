"use client";

/**
 * Admin Bookings Management Page
 * Requirements: 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 11.6
 */

import { useEffect, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
  flexRender,
} from "@tanstack/react-table";
import {
  getAllBookings,
  approveBooking,
  adminCancelBooking,
} from "@/lib/actions/bookings";
import type { BookingWithDetails } from "@/types/booking.types";
import type { BookingStatus } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { BookingDetailsModal } from "@/components/admin/booking-details-modal";
import { DriverAssignmentModal } from "@/components/admin/driver-assignment-modal";
import { formatDate, formatNaira } from "@/lib/format/locale";

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<BookingWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "all">(
    "all",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBooking, setSelectedBooking] =
    useState<BookingWithDetails | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [bookingForDriverAssignment, setBookingForDriverAssignment] =
    useState<BookingWithDetails | null>(null);

  // Fetch bookings
  const fetchBookings = async () => {
    setLoading(true);
    const result = await getAllBookings({
      status: statusFilter !== "all" ? statusFilter : undefined,
      searchTerm: searchTerm || undefined,
    });

    if (result.success && result.data) {
      setBookings(result.data.bookings);
    } else {
      toast.error(result.error || "Failed to fetch bookings");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchBookings();
  }, [statusFilter]);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBookings();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Handle approve booking
  const handleApprove = async (bookingId: string) => {
    const result = await approveBooking(bookingId);
    if (result.success) {
      toast.success("Booking approved successfully");
      fetchBookings();
    } else {
      toast.error(result.error || "Failed to approve booking");
    }
  };

  // Handle cancel booking
  const handleCancel = async (bookingId: string) => {
    const reason = prompt("Enter cancellation reason:");
    if (!reason) return;

    const result = await adminCancelBooking(bookingId, reason);
    if (result.success) {
      toast.success("Booking cancelled successfully");
      fetchBookings();
    } else {
      toast.error(result.error || "Failed to cancel booking");
    }
  };

  // Handle view details
  const handleViewDetails = (booking: BookingWithDetails) => {
    setSelectedBooking(booking);
    setDetailsModalOpen(true);
  };

  // Handle assign driver
  const handleAssignDriver = (booking: BookingWithDetails) => {
    setBookingForDriverAssignment(booking);
    setDriverModalOpen(true);
  };

  // Get status badge variant
  const getStatusBadge = (status: BookingStatus) => {
    const variants: Record<
      BookingStatus,
      { variant: "default" | "secondary" | "destructive" | "success"; label: string }
    > = {
      pending: { variant: "secondary", label: "Pending" },
      confirmed: { variant: "success", label: "Confirmed" },
      active: { variant: "default", label: "Active" },
      completed: { variant: "secondary", label: "Completed" },
      cancelled: { variant: "destructive", label: "Cancelled" },
    };

    const config = variants[status];
    return (
      <Badge variant={config.variant} className="capitalize">
        {config.label}
      </Badge>
    );
  };

  // Table columns
  const columns: ColumnDef<BookingWithDetails>[] = [
    {
      accessorKey: "reference_number",
      header: "Reference",
      cell: ({ row }) => (
        <span className="font-mono text-sm text-accent-gold">
          {row.original.reference_number}
        </span>
      ),
    },
    {
      accessorKey: "customer",
      header: "Customer",
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-text-primary">
            {row.original.customer?.full_name || "N/A"}
          </div>
          <div className="text-xs text-text-muted">
            {row.original.customer?.email || ""}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "vehicle",
      header: "Vehicle",
      cell: ({ row }) => (
        <div className="text-text-primary">
          {row.original.vehicle?.brand} {row.original.vehicle?.model}
        </div>
      ),
    },
    {
      accessorKey: "start_date",
      header: "Dates",
      cell: ({ row }) => (
        <div className="text-sm text-text-primary">
          <div>{formatDate(row.original.start_date)}</div>
          <div className="text-xs text-text-muted">
            to {formatDate(row.original.end_date)}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => getStatusBadge(row.original.status),
    },
    {
      accessorKey: "chauffeur_requested",
      header: "Chauffeur",
      cell: ({ row }) => (
        <div className="flex flex-col gap-1">
          <Badge
            variant={row.original.chauffeur_requested ? "default" : "secondary"}
            className="w-fit"
          >
            {row.original.chauffeur_requested ? "Yes" : "No"}
          </Badge>
          {row.original.chauffeur_requested && row.original.driver && (
            <span className="text-xs text-text-muted">
              {row.original.driver.full_name}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "total_amount",
      header: "Amount",
      cell: ({ row }) => (
        <span className="font-medium text-accent-gold">
          {formatNaira(row.original.total_amount)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleViewDetails(row.original)}
          >
            View
          </Button>
          {row.original.status === "pending" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleApprove(row.original.id)}
            >
              Approve
            </Button>
          )}
          {row.original.chauffeur_requested &&
            !row.original.driver_id &&
            row.original.status !== "cancelled" &&
            row.original.status !== "completed" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleAssignDriver(row.original)}
                className="border-accent-gold/40 text-accent-gold hover:bg-accent-gold/10"
              >
                Assign Driver
              </Button>
            )}
          {row.original.status !== "cancelled" &&
            row.original.status !== "completed" && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handleCancel(row.original.id)}
              >
                Cancel
              </Button>
            )}
        </div>
      ),
    },
  ];

  const table = useReactTable({
    data: bookings,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    state: {
      sorting,
      columnFilters,
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          Booking Management
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage all customer bookings and reservations
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <Input
          placeholder="Search by reference, customer, or vehicle..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm border-input bg-surface-raised text-text-primary"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary"
          aria-label="Filter by booking status"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {["all", "pending", "confirmed", "active", "completed"].map(
          (status) => {
            const count =
              status === "all"
                ? bookings.length
                : bookings.filter((b) => b.status === status).length;
            return (
              <div
                key={status}
                className="rounded-lg border border-border bg-surface-raised p-4"
              >
                <div className="text-2xl font-bold text-accent-gold">{count}</div>
                <div className="text-sm capitalize text-text-muted">
                  {status} Bookings
                </div>
              </div>
            );
          },
        )}
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">
            Loading bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No bookings found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-border bg-surface-muted">
                <tr>
                  {table.getHeaderGroups().map((headerGroup) =>
                    headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-4 py-3 text-left text-sm font-semibold text-text-primary"
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </th>
                    )),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-accent-gold/5"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 text-sm">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Booking Details Modal */}
      <BookingDetailsModal
        open={detailsModalOpen}
        onOpenChange={setDetailsModalOpen}
        booking={selectedBooking}
      />

      {/* Driver Assignment Modal */}
      {bookingForDriverAssignment && (
        <DriverAssignmentModal
          open={driverModalOpen}
          onOpenChange={setDriverModalOpen}
          bookingId={bookingForDriverAssignment.id}
          bookingReference={bookingForDriverAssignment.reference_number}
          currentDriverId={bookingForDriverAssignment.driver_id}
          onSuccess={() => {
            fetchBookings();
            setDriverModalOpen(false);
            setBookingForDriverAssignment(null);
          }}
        />
      )}
    </div>
  );
}
