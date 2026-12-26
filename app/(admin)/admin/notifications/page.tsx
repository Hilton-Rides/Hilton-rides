"use client";

/**
 * Admin Notifications Page
 * Requirements: 44.1-44.9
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
  getAllNotifications,
  type AdminNotification,
  type NotificationType,
} from "@/lib/actions/notifications";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formatDayMonthTime } from "@/lib/format/locale";

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  // Fetch notifications
  const fetchNotifications = async () => {
    setLoading(true);
    const result = await getAllNotifications({
      type: typeFilter !== "all" ? (typeFilter as NotificationType) : undefined,
      unreadOnly: showUnreadOnly,
    });

    if (result.success && result.data) {
      setNotifications(result.data.notifications);
    } else {
      toast.error(result.error || "Failed to fetch notifications");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNotifications();
  }, [typeFilter, showUnreadOnly]);

  // Get notification type badge
  const getNotificationTypeBadge = (type: NotificationType) => {
    const variants: Record<
      NotificationType,
      { variant: "default" | "secondary" | "destructive" | "success"; label: string }
    > = {
      booking_created: { variant: "default", label: "Booking Created" },
      booking_confirmed: { variant: "success", label: "Booking Confirmed" },
      booking_cancelled: { variant: "destructive", label: "Booking Cancelled" },
      payment_received: { variant: "default", label: "Payment Received" },
      payment_failed: { variant: "destructive", label: "Payment Failed" },
      support_ticket_created: {
        variant: "secondary",
        label: "Ticket Created",
      },
      support_ticket_updated: {
        variant: "secondary",
        label: "Ticket Updated",
      },
      maintenance_scheduled: {
        variant: "secondary",
        label: "Maintenance Scheduled",
      },
    };

    const config = variants[type];
    return (
      <Badge variant={config.variant} className="text-xs">
        {config.label}
      </Badge>
    );
  };

  // Table columns
  const columns: ColumnDef<AdminNotification>[] = [
    {
      accessorKey: "created_at",
      header: "Time",
      cell: ({ row }) => (
        <div className="text-sm text-text-primary">
          {formatDayMonthTime(row.original.created_at)}
        </div>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => getNotificationTypeBadge(row.original.type),
    },
    {
      accessorKey: "title",
      header: "Title",
      cell: ({ row }) => (
        <div className="font-medium text-text-primary">{row.original.title}</div>
      ),
    },
    {
      accessorKey: "message",
      header: "Message",
      cell: ({ row }) => (
        <div className="text-sm text-text-muted">{row.original.message}</div>
      ),
    },
    {
      accessorKey: "read",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.read ? "secondary" : "default"}>
          {row.original.read ? "Read" : "Unread"}
        </Badge>
      ),
    },
  ];

  const table = useReactTable({
    data: notifications,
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

  // Calculate stats
  const unreadCount = notifications.filter((n) => !n.read).length;
  const bookingNotifications = notifications.filter((n) =>
    n.type.startsWith("booking_"),
  ).length;
  const paymentNotifications = notifications.filter((n) =>
    n.type.startsWith("payment_"),
  ).length;
  const supportNotifications = notifications.filter((n) =>
    n.type.startsWith("support_"),
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Notifications</h1>
        <p className="mt-1 text-sm text-text-muted">
          Monitor system events and important alerts
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary"
          aria-label="Filter by notification type"
        >
          <option value="all">All Types</option>
          <option value="booking_created">Booking Created</option>
          <option value="booking_confirmed">Booking Confirmed</option>
          <option value="booking_cancelled">Booking Cancelled</option>
          <option value="payment_received">Payment Received</option>
          <option value="payment_failed">Payment Failed</option>
          <option value="support_ticket_created">Ticket Created</option>
          <option value="support_ticket_updated">Ticket Updated</option>
          <option value="maintenance_scheduled">Maintenance Scheduled</option>
        </select>

        <label className="flex items-center gap-2 rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary">
          <input
            type="checkbox"
            checked={showUnreadOnly}
            onChange={(e) => setShowUnreadOnly(e.target.checked)}
            className="rounded border-input"
          />
          Show unread only
        </label>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface-raised p-4">
          <div className="text-2xl font-bold text-accent-gold">{unreadCount}</div>
          <div className="text-sm text-text-muted">Unread</div>
        </div>
        <div className="rounded-lg border border-border bg-surface-raised p-4">
          <div className="text-2xl font-bold text-accent-gold">
            {bookingNotifications}
          </div>
          <div className="text-sm text-text-muted">Bookings</div>
        </div>
        <div className="rounded-lg border border-border bg-surface-raised p-4">
          <div className="text-2xl font-bold text-accent-gold">
            {paymentNotifications}
          </div>
          <div className="text-sm text-text-muted">Payments</div>
        </div>
        <div className="rounded-lg border border-border bg-surface-raised p-4">
          <div className="text-2xl font-bold text-accent-gold">
            {supportNotifications}
          </div>
          <div className="text-sm text-text-muted">Support</div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No notifications found.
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
                    className={`transition-colors hover:bg-accent-gold/5 ${
                      !row.original.read ? "bg-accent-gold/5" : ""
                    }`}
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
    </div>
  );
}
