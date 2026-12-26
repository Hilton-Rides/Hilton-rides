"use client";

/**
 * Admin Partners Management Page
 * Requirements: 46.1, 46.2, 46.3, 46.4, 46.5, 46.6, 46.7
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
import { getAllPartners, deletePartner } from "@/lib/actions/partners";
import type { Partner } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { PartnerFormModal } from "@/components/admin/partner-form-modal";
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog";

export default function AdminPartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [partnerToDelete, setPartnerToDelete] = useState<Partner | null>(null);

  // Fetch partners
  const fetchPartners = async () => {
    setLoading(true);
    const result = await getAllPartners({
      status: statusFilter !== "all" ? statusFilter : undefined,
      searchTerm: searchTerm || undefined,
    });

    if (result.success && result.data) {
      setPartners(result.data.partners);
    } else {
      toast.error(result.error || "Failed to fetch partners");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPartners();
  }, [statusFilter]);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPartners();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Handle delete
  const handleDelete = async () => {
    if (!partnerToDelete) return;

    const result = await deletePartner(partnerToDelete.id);
    if (result.success) {
      toast.success("Partner deleted successfully");
      setDeleteDialogOpen(false);
      setPartnerToDelete(null);
      fetchPartners();
    } else {
      toast.error(result.error || "Failed to delete partner");
    }
  };

  // Handle edit
  const handleEdit = (partner: Partner) => {
    setEditingPartner(partner);
    setIsFormModalOpen(true);
  };

  // Handle create new
  const handleCreateNew = () => {
    setEditingPartner(null);
    setIsFormModalOpen(true);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      { variant: "default" | "secondary" | "destructive"; label: string }
    > = {
      active: { variant: "default", label: "Active" },
      inactive: { variant: "secondary", label: "Inactive" },
      suspended: { variant: "destructive", label: "Suspended" },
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
  const columns: ColumnDef<Partner>[] = [
    {
      accessorKey: "name",
      header: "Partner Name",
      cell: ({ row }) => (
        <div className="font-medium text-text-primary">{row.original.name}</div>
      ),
    },
    {
      accessorKey: "contact_email",
      header: "Contact",
      cell: ({ row }) => (
        <div>
          <div className="text-sm text-text-primary">
            {row.original.contact_email}
          </div>
          {row.original.contact_phone && (
            <div className="text-xs text-text-muted">
              {row.original.contact_phone}
            </div>
          )}
        </div>
      ),
    },
    {
      accessorKey: "commission_rate",
      header: "Commission",
      cell: ({ row }) => (
        <span className="font-medium text-accent-gold">
          {row.original.commission_rate}%
        </span>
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
              setPartnerToDelete(row.original);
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
    data: partners,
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
            Partner Management
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Manage business partners and track commissions
          </p>
        </div>
        <Button
          onClick={handleCreateNew}
          className="bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
        >
          Add Partner
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <Input
          placeholder="Search by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm border-input bg-surface-raised text-text-primary"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary"
          aria-label="Filter by status"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {["active", "inactive", "suspended"].map((status) => {
          const count = partners.filter((p) => p.status === status).length;
          const labels: Record<string, string> = {
            active: "Active Partners",
            inactive: "Inactive Partners",
            suspended: "Suspended Partners",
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
            Loading partners...
          </div>
        ) : partners.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No partners found. Add your first partner to get started.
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

      {/* Partner Form Modal */}
      <PartnerFormModal
        open={isFormModalOpen}
        onOpenChange={setIsFormModalOpen}
        partner={editingPartner}
        onSuccess={() => {
          setIsFormModalOpen(false);
          setEditingPartner(null);
          fetchPartners();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        title="Delete Partner"
        description={
          partnerToDelete
            ? `Are you sure you want to delete ${partnerToDelete.name}? This action cannot be undone.`
            : ""
        }
      />
    </div>
  );
}
