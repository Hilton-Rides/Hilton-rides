"use client";

/**
 * Admin Drivers Management Page
 * Requirements: 16.2, 16.3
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
import { getAllDrivers, deleteDriver } from "@/lib/actions/drivers";
import type { Driver } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { DriverFormModal } from "@/components/admin/driver-form-modal";
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog";

export default function AdminDriversPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [driverToDelete, setDriverToDelete] = useState<Driver | null>(null);

  // Fetch drivers
  const fetchDrivers = async () => {
    setLoading(true);
    const result = await getAllDrivers({ searchTerm: searchTerm || undefined });

    if (result.success && result.data) {
      setDrivers(result.data.drivers);
    } else {
      toast.error(result.error || "Failed to fetch drivers");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchDrivers();
  }, []);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDrivers();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Handle delete
  const handleDelete = async () => {
    if (!driverToDelete) return;

    const result = await deleteDriver(driverToDelete.id);
    if (result.success) {
      toast.success("Driver deleted successfully");
      setDeleteDialogOpen(false);
      setDriverToDelete(null);
      fetchDrivers();
    } else {
      toast.error(result.error || "Failed to delete driver");
    }
  };

  // Handle edit
  const handleEdit = (driver: Driver) => {
    setEditingDriver(driver);
    setIsFormModalOpen(true);
  };

  // Handle create new
  const handleCreateNew = () => {
    setEditingDriver(null);
    setIsFormModalOpen(true);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      { variant: "default" | "secondary" | "destructive"; label: string }
    > = {
      available: { variant: "default", label: "Available" },
      assigned: { variant: "secondary", label: "Assigned" },
      off_duty: { variant: "destructive", label: "Off Duty" },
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
  const columns: ColumnDef<Driver>[] = [
    {
      accessorKey: "full_name",
      header: "Name",
      cell: ({ row }) => (
        <div className="font-medium text-text-primary">
          {row.original.full_name}
        </div>
      ),
    },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) => (
        <div className="text-sm text-text-muted">{row.original.phone}</div>
      ),
    },
    {
      accessorKey: "license_number",
      header: "License Number",
      cell: ({ row }) => (
        <div className="font-mono text-sm text-text-muted">
          {row.original.license_number}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => getStatusBadge(row.original.status),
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
              setDriverToDelete(row.original);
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
    data: drivers,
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
            Driver Management
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Manage chauffeur drivers and assignments
          </p>
        </div>
        <Button
          onClick={handleCreateNew}
          className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
        >
          Add Driver
        </Button>
      </div>

      {/* Search */}
      <div className="flex gap-4">
        <Input
          placeholder="Search by name, phone, or license..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm border-input bg-surface-raised text-text-primary"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {["available", "assigned", "off_duty"].map((status) => {
          const count = drivers.filter((d) => d.status === status).length;
          const labels: Record<string, string> = {
            available: "Available",
            assigned: "Assigned",
            off_duty: "Off Duty",
          };
          return (
            <div
              key={status}
              className="rounded-lg border border-border bg-surface-raised p-4"
            >
              <div className="text-2xl font-bold text-accent-gold">{count}</div>
              <div className="text-sm text-text-muted">{labels[status]}</div>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">
            Loading drivers...
          </div>
        ) : drivers.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No drivers found. Add your first driver to get started.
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

      {/* Driver Form Modal */}
      <DriverFormModal
        open={isFormModalOpen}
        onOpenChange={setIsFormModalOpen}
        driver={editingDriver}
        onSuccess={() => {
          setIsFormModalOpen(false);
          setEditingDriver(null);
          fetchDrivers();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        title="Delete Driver"
        description={
          driverToDelete
            ? `Are you sure you want to delete ${driverToDelete.full_name}? This action cannot be undone.`
            : ""
        }
      />
    </div>
  );
}
