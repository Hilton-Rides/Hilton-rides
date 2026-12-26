"use client";

/**
 * Admin Customers Management Page
 * Requirements: 15.2, 15.6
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
import { getAllCustomers } from "@/lib/actions/customers";
import type { Profile } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CustomerDetailsModal } from "@/components/admin/customer-details-modal";
import { LOYALTY_TIER_TONE } from "@/components/admin/status-tone";
import { formatDate, formatNumber } from "@/lib/format/locale";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Profile | null>(
    null,
  );
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  // Fetch customers
  const fetchCustomers = async () => {
    setLoading(true);
    const result = await getAllCustomers({
      searchTerm: searchTerm || undefined,
    });

    if (result.success && result.data) {
      setCustomers(result.data.customers);
    } else {
      toast.error(result.error || "Failed to fetch customers");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Handle view details
  const handleViewDetails = (customer: Profile) => {
    setSelectedCustomer(customer);
    setDetailsModalOpen(true);
  };

  // Get loyalty tier badge
  const getLoyaltyTierBadge = (tier: string) => {
    const colors = LOYALTY_TIER_TONE;

    return (
      <Badge variant="outline" className={`capitalize ${colors[tier] || ""}`}>
        {tier}
      </Badge>
    );
  };

  // Table columns
  const columns: ColumnDef<Profile>[] = [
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
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <div className="text-sm text-text-muted">{row.original.email}</div>
      ),
    },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) => (
        <div className="text-sm text-text-muted">
          {row.original.phone || "N/A"}
        </div>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Registration Date",
      cell: ({ row }) => (
        <div className="text-sm text-text-muted">
          {formatDate(row.original.created_at)}
        </div>
      ),
    },
    {
      accessorKey: "loyalty_tier",
      header: "Loyalty Tier",
      cell: ({ row }) => getLoyaltyTierBadge(row.original.loyalty_tier),
    },
    {
      accessorKey: "loyalty_points",
      header: "Points",
      cell: ({ row }) => (
        <div className="font-medium text-accent-gold">
          {formatNumber(row.original.loyalty_points)}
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
    data: customers,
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
          Customer Management
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          View and manage customer accounts
        </p>
      </div>

      {/* Search */}
      <div className="flex gap-4">
        <Input
          placeholder="Search by name, email, or phone..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm border-input bg-surface-raised text-text-primary"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["bronze", "silver", "gold", "platinum"].map((tier) => {
          const count = customers.filter((c) => c.loyalty_tier === tier).length;
          return (
            <div
              key={tier}
              className="rounded-lg border border-border bg-surface-raised p-4"
            >
              <div className="text-2xl font-bold text-accent-gold">{count}</div>
              <div className="text-sm capitalize text-text-muted">
                {tier} Tier
              </div>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">
            Loading customers...
          </div>
        ) : customers.length === 0 ? (
          <div className="p-8 text-center text-text-muted">
            No customers found.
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

      {/* Customer Details Modal */}
      <CustomerDetailsModal
        open={detailsModalOpen}
        onOpenChange={setDetailsModalOpen}
        customer={selectedCustomer}
      />
    </div>
  );
}
