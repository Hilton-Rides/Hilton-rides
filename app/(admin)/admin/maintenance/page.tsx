"use client";

/**
 * Admin Maintenance Management Page
 * Requirements: 48.1, 48.2, 48.5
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
  getAllMaintenanceRecords,
  deleteMaintenanceRecord,
} from "@/lib/actions/maintenance";
import type { MaintenanceRecord } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formatDate, formatDayMonth } from "@/lib/format/locale";
import { MaintenanceFormModal } from "@/components/admin/maintenance-form-modal";
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog";
import { Calendar } from "@/components/ui/calendar";
import { addDays, parseISO } from "date-fns";

type MaintenanceRecordWithVehicle = MaintenanceRecord & {
  vehicles?: { brand: string; model: string };
};

export default function AdminMaintenancePage() {
  const [records, setRecords] = useState<MaintenanceRecordWithVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"table" | "calendar">("table");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] =
    useState<MaintenanceRecordWithVehicle | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] =
    useState<MaintenanceRecordWithVehicle | null>(null);

  // Fetch maintenance records
  const fetchRecords = async () => {
    setLoading(true);
    const result = await getAllMaintenanceRecords({
      status: statusFilter !== "all" ? statusFilter : undefined,
    });

    if (result.success && result.data) {
      setRecords(result.data.records as MaintenanceRecordWithVehicle[]);
    } else {
      toast.error(result.error || "Failed to fetch maintenance records");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, [statusFilter]);

  // Handle delete
  const handleDelete = async () => {
    if (!recordToDelete) return;

    const result = await deleteMaintenanceRecord(recordToDelete.id);
    if (result.success) {
      toast.success("Maintenance record deleted successfully");
      setDeleteDialogOpen(false);
      setRecordToDelete(null);
      fetchRecords();
    } else {
      toast.error(result.error || "Failed to delete maintenance record");
    }
  };

  // Handle edit
  const handleEdit = (record: MaintenanceRecordWithVehicle) => {
    setEditingRecord(record);
    setIsFormModalOpen(true);
  };

  // Handle create new
  const handleCreateNew = () => {
    setEditingRecord(null);
    setIsFormModalOpen(true);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      { variant: "default" | "secondary" | "destructive"; label: string }
    > = {
      scheduled: { variant: "secondary", label: "Scheduled" },
      in_progress: { variant: "default", label: "In Progress" },
      completed: { variant: "default", label: "Completed" },
      cancelled: { variant: "destructive", label: "Cancelled" },
    };

    const config = variants[status] || {
      variant: "secondary" as const,
      label: status,
    };
    return (
      <Badge variant={config.variant} className="capitalize">
        {config.label}
      </Badge>
    );
  };

  // Table columns
  const columns: ColumnDef<MaintenanceRecordWithVehicle>[] = [
    {
      accessorKey: "vehicle",
      header: "Vehicle",
      cell: ({ row }) => (
        <div className="font-medium text-text-primary">
          {row.original.vehicles?.brand} {row.original.vehicles?.model}
        </div>
      ),
    },
    {
      accessorKey: "maintenance_type",
      header: "Type",
      cell: ({ row }) => (
        <span className="text-text-primary">{row.original.maintenance_type}</span>
      ),
    },
    {
      accessorKey: "start_date",
      header: "Start Date",
      cell: ({ row }) => (
        <div className="text-sm text-text-primary">
          {formatDate(row.original.start_date)}
        </div>
      ),
    },
    {
      accessorKey: "end_date",
      header: "End Date",
      cell: ({ row }) => (
        <div className="text-sm text-text-primary">
          {formatDate(row.original.end_date)}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => getStatusBadge(row.original.status),
    },
    {
      accessorKey: "notes",
      header: "Notes",
      cell: ({ row }) => (
        <div className="max-w-xs truncate text-sm text-text-muted">
          {row.original.notes || "—"}
        </div>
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
            onClick={() => handleEdit(row.original)}
          >
            Edit
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              setRecordToDelete(row.original);
              setDeleteDialogOpen(true);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const table = useReactTable({
    data: records,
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">
            Maintenance Management
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Schedule and track vehicle maintenance
          </p>
        </div>
        <Button
          onClick={handleCreateNew}
          className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
        >
          Schedule Maintenance
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary"
          aria-label="Filter by status"
        >
          <option value="all">All Status</option>
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <div className="flex gap-2 rounded-md border border-border bg-surface-raised p-1">
          <button
            onClick={() => setViewMode("table")}
            className={`rounded px-3 py-1 text-sm transition-colors ${
              viewMode === "table"
                ? "bg-accent-gold text-accent-gold-foreground"
                : "text-text-primary hover:bg-accent-gold/10"
            }`}
            type="button"
          >
            Table
          </button>
          <button
            onClick={() => setViewMode("calendar")}
            className={`rounded px-3 py-1 text-sm transition-colors ${
              viewMode === "calendar"
                ? "bg-accent-gold text-accent-gold-foreground"
                : "text-text-primary hover:bg-accent-gold/10"
            }`}
            type="button"
          >
            Calendar
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["scheduled", "in_progress", "completed", "cancelled"].map(
          (status) => {
            const count = records.filter((r) => r.status === status).length;
            const labels: Record<string, string> = {
              scheduled: "Scheduled",
              in_progress: "In Progress",
              completed: "Completed",
              cancelled: "Cancelled",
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
            Loading maintenance records...
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No maintenance records found. Schedule your first maintenance to get
            started.
          </div>
        ) : viewMode === "table" ? (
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
        ) : (
          <div className="p-6">
            <Calendar
              mode="single"
              className="mx-auto"
              modifiers={{
                maintenance: records.flatMap((record) => {
                  const start = parseISO(record.start_date);
                  const end = parseISO(record.end_date);
                  const dates = [];
                  let current = start;
                  while (current <= end) {
                    dates.push(new Date(current));
                    current = addDays(current, 1);
                  }
                  return dates;
                }),
              }}
              modifiersClassNames={{
                maintenance: "bg-accent-gold/20 text-accent-gold font-bold",
              }}
            />
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-semibold text-text-primary">
                Maintenance Schedule
              </h3>
              {records
                .filter(
                  (r) => r.status !== "completed" && r.status !== "cancelled",
                )
                .map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between rounded border border-border bg-surface-raised p-3"
                  >
                    <div>
                      <div className="font-medium text-text-primary">
                        {record.vehicles?.brand} {record.vehicles?.model}
                      </div>
                      <div className="text-xs text-text-muted">
                        {record.maintenance_type} •{" "}
                        {formatDayMonth(record.start_date)} -{" "}
                        {formatDayMonth(record.end_date)}
                      </div>
                    </div>
                    {getStatusBadge(record.status)}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Maintenance Form Modal */}
      <MaintenanceFormModal
        open={isFormModalOpen}
        onOpenChange={setIsFormModalOpen}
        record={editingRecord}
        onSuccess={() => {
          setIsFormModalOpen(false);
          setEditingRecord(null);
          fetchRecords();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        title="Delete Maintenance Record"
        description={
          recordToDelete
            ? `Are you sure you want to delete this maintenance record? This action cannot be undone.`
            : ""
        }
      />
    </div>
  );
}
