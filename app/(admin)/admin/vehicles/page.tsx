"use client";

/**
 * Admin Vehicles Management Page
 * Requirements: 12.2, 12.3, 12.4, 12.5, 12.6, 12.9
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
  getVehicles,
  deleteVehicle,
  updateVehicle,
} from "@/lib/actions/vehicles";
import { canConfirmSampleVehicles } from "@/lib/actions/sample-vehicles";
import type { Vehicle as VehicleRow } from "@/types/database.types";

/** Migration 020: samples carry `is_sample` and may have no rate (NULL). */
type Vehicle = Omit<VehicleRow, "price_per_day"> & {
  price_per_day: number | null;
  is_sample?: boolean;
};
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { VehicleFormModal } from "@/components/admin/vehicle-form-modal";
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog";
import { formatNaira } from "@/lib/format/locale";

export default function AdminVehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState<Vehicle | null>(null);
  const [canConfirmSample, setCanConfirmSample] = useState(false);

  // Fetch vehicles
  const fetchVehicles = async () => {
    setLoading(true);
    const result = await getVehicles(undefined, { includeInactive: true });
    if (result.success && result.data) {
      setVehicles(result.data as Vehicle[]);
    } else {
      toast.error(result.error || "Failed to fetch vehicles");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchVehicles();
    canConfirmSampleVehicles().then(setCanConfirmSample);
  }, []);

  // Handle featured toggle
  const handleToggleFeatured = async (vehicle: Vehicle) => {
    const result = await updateVehicle(vehicle.id, {
      is_featured: !vehicle.is_featured,
    });

    if (result.success) {
      toast.success(
        `Vehicle ${vehicle.is_featured ? "removed from" : "added to"} featured`,
      );
      fetchVehicles();
    } else {
      toast.error(result.error || "Failed to update vehicle");
    }
  };

  // Handle availability toggle
  const handleToggleAvailability = async (vehicle: Vehicle) => {
    const result = await updateVehicle(vehicle.id, {
      is_available: !vehicle.is_available,
    });

    if (result.success) {
      toast.success(
        `Vehicle marked as ${vehicle.is_available ? "unavailable" : "available"}`,
      );
      fetchVehicles();
    } else {
      toast.error(result.error || "Failed to update vehicle");
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!vehicleToDelete) return;

    const result = await deleteVehicle(vehicleToDelete.id);
    if (result.success) {
      toast.success("Vehicle deleted successfully");
      setDeleteDialogOpen(false);
      setVehicleToDelete(null);
      fetchVehicles();
    } else {
      toast.error(result.error || "Failed to delete vehicle");
    }
  };

  // Handle edit
  const handleEdit = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setIsFormModalOpen(true);
  };

  // Handle create new
  const handleCreateNew = () => {
    setEditingVehicle(null);
    setIsFormModalOpen(true);
  };

  // Table columns
  const columns: ColumnDef<Vehicle>[] = [
    {
      accessorKey: "brand",
      header: "Vehicle",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-16 overflow-hidden rounded border border-border">
            <div className="flex h-full w-full items-center justify-center bg-surface-muted text-xs text-text-muted">
              No Image
            </div>
          </div>
          <div>
            <div className="font-medium text-text-primary">
              {row.original.brand} {row.original.model}
            </div>
            <div className="text-xs text-text-muted">{row.original.year}</div>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => (
        <Badge variant="outline" className="capitalize">
          {row.original.type}
        </Badge>
      ),
    },
    {
      accessorKey: "passengers",
      header: "Passengers",
      cell: ({ row }) => (
        <span className="text-text-primary">{row.original.passengers}</span>
      ),
    },
    {
      accessorKey: "transmission",
      header: "Transmission",
      cell: ({ row }) => (
        <span className="capitalize text-text-primary">
          {row.original.transmission}
        </span>
      ),
    },
    {
      accessorKey: "price_per_day",
      header: "Price/Day",
      cell: ({ row }) =>
        row.original.is_sample || row.original.price_per_day == null ? (
          <div className="flex flex-col items-start gap-1">
            <Badge variant="outline">Sample listing</Badge>
            <span className="text-xs text-text-muted">Rate on request</span>
          </div>
        ) : (
          <span className="font-medium text-accent-gold">
            {formatNaira(row.original.price_per_day)}
          </span>
        ),
    },
    {
      accessorKey: "is_featured",
      header: "Featured",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => handleToggleFeatured(row.original)}
          aria-pressed={row.original.is_featured}
          aria-label={`Featured: ${row.original.brand} ${row.original.model}`}
          className="inline-flex size-11 items-center justify-center rounded-md text-accent-gold transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Star
            aria-hidden="true"
            className="size-6"
            fill={row.original.is_featured ? "currentColor" : "none"}
          />
        </button>
      ),
    },
    {
      accessorKey: "is_available",
      header: "Availability",
      cell: ({ row }) => (
        <Badge
          variant={row.original.is_available ? "default" : "secondary"}
          className="cursor-pointer"
          onClick={() => handleToggleAvailability(row.original)}
        >
          {row.original.is_available ? "Available" : "Unavailable"}
        </Badge>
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
              setVehicleToDelete(row.original);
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
    data: vehicles,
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
            Vehicle Management
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Manage your luxury vehicle fleet
          </p>
        </div>
        <Button
          onClick={handleCreateNew}
          className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
        >
          Add Vehicle
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <Input
          placeholder="Search by brand or model..."
          value={(table.getColumn("brand")?.getFilterValue() as string) ?? ""}
          onChange={(e) =>
            table.getColumn("brand")?.setFilterValue(e.target.value)
          }
          className="max-w-sm border-input bg-surface-raised text-text-primary"
        />
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">
            Loading vehicles...
          </div>
        ) : vehicles.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No vehicles found. Add your first vehicle to get started.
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

      {/* Vehicle Form Modal */}
      <VehicleFormModal
        open={isFormModalOpen}
        onOpenChange={setIsFormModalOpen}
        vehicle={editingVehicle as VehicleRow | null}
        canConfirmSample={canConfirmSample}
        onSuccess={() => {
          setIsFormModalOpen(false);
          setEditingVehicle(null);
          fetchVehicles();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        title="Delete Vehicle"
        description={
          vehicleToDelete
            ? `Are you sure you want to delete ${vehicleToDelete.brand} ${vehicleToDelete.model}? This action cannot be undone.`
            : ""
        }
      />
    </div>
  );
}
