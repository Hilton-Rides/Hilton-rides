"use client";

/**
 * Admin Support Tickets Management Page
 * Requirements: 18.2, 18.8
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
import { getAllSupportTickets } from "@/lib/actions/support";
import type {
  SupportTicketStatus,
  SupportTicketPriority,
} from "@/types/database.types";
import type { SupportTicketWithDetails } from "@/lib/actions/support";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PRIORITY_TONE } from "@/components/admin/status-tone";
import { toast } from "sonner";
import { formatDate } from "@/lib/format/locale";
import { TicketDetailsModal } from "@/components/admin/ticket-details-modal";

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicketWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<SupportTicketStatus | "all">(
    "all",
  );
  const [priorityFilter, setPriorityFilter] = useState<
    SupportTicketPriority | "all"
  >("all");
  const [selectedTicket, setSelectedTicket] =
    useState<SupportTicketWithDetails | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  // Fetch tickets
  const fetchTickets = async () => {
    setLoading(true);
    const result = await getAllSupportTickets({
      status: statusFilter !== "all" ? statusFilter : undefined,
      priority: priorityFilter !== "all" ? priorityFilter : undefined,
      searchTerm: searchTerm || undefined,
    });

    if (result.success && result.data) {
      setTickets(result.data.tickets);
    } else {
      toast.error(result.error || "Failed to fetch support tickets");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTickets();
  }, [statusFilter, priorityFilter]);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTickets();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Handle view details
  const handleViewDetails = (ticket: SupportTicketWithDetails) => {
    setSelectedTicket(ticket);
    setDetailsModalOpen(true);
  };

  // Get status badge
  const getStatusBadge = (status: SupportTicketStatus) => {
    const variants: Record<
      SupportTicketStatus,
      { variant: "default" | "secondary" | "destructive"; label: string }
    > = {
      open: { variant: "default", label: "Open" },
      in_progress: { variant: "secondary", label: "In Progress" },
      resolved: { variant: "default", label: "Resolved" },
      closed: { variant: "secondary", label: "Closed" },
    };

    const config = variants[status];
    return (
      <Badge variant={config.variant} className="capitalize">
        {config.label}
      </Badge>
    );
  };

  // Get priority badge
  const getPriorityBadge = (priority: SupportTicketPriority) => {
    const colors = PRIORITY_TONE;

    return (
      <Badge variant="outline" className={`capitalize ${colors[priority]}`}>
        {priority}
      </Badge>
    );
  };

  // Table columns
  const columns: ColumnDef<SupportTicketWithDetails>[] = [
    {
      accessorKey: "subject",
      header: "Subject",
      cell: ({ row }) => (
        <div className="max-w-xs">
          <div className="font-medium text-text-primary truncate">
            {row.original.subject}
          </div>
          <div className="text-xs text-text-muted truncate">
            {row.original.description}
          </div>
        </div>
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
            {row.original.customer?.email || "N/A"}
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
      accessorKey: "priority",
      header: "Priority",
      cell: ({ row }) => getPriorityBadge(row.original.priority),
    },
    {
      accessorKey: "created_at",
      header: "Created",
      cell: ({ row }) => (
        <div className="text-sm text-text-muted">
          {formatDate(row.original.created_at)}
        </div>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleViewDetails(row.original)}
        >
          View Details
        </Button>
      ),
    },
  ];

  const table = useReactTable({
    data: tickets,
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
        <h1 className="text-3xl font-bold text-text-primary">Support Tickets</h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage customer support tickets and inquiries
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row">
        <Input
          placeholder="Search by subject, description, or customer..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm border-input bg-surface-raised text-text-primary"
        />
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as SupportTicketStatus | "all")
          }
          className="rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary"
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as SupportTicketPriority | "all")
          }
          className="rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary"
          aria-label="Filter by priority"
        >
          <option value="all">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(["open", "in_progress", "resolved", "closed"] as const).map(
          (status) => {
            const count = tickets.filter((t) => t.status === status).length;
            const labels: Record<string, string> = {
              open: "Open",
              in_progress: "In Progress",
              resolved: "Resolved",
              closed: "Closed",
            };
            return (
              <div
                key={status}
                className="rounded-lg border border-border bg-surface-raised p-4"
              >
                <div className="text-2xl font-bold text-accent-gold">{count}</div>
                <div className="text-sm text-text-muted">
                  {labels[status]}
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
            Loading support tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No support tickets found.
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

      {/* Ticket Details Modal */}
      <TicketDetailsModal
        open={detailsModalOpen}
        onOpenChange={setDetailsModalOpen}
        ticket={selectedTicket}
        onUpdate={fetchTickets}
      />
    </div>
  );
}
