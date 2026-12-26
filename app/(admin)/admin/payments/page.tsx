"use client";
/**
 * Admin payments list (platform-foundation Requirement 18.6).
 * Gated on `payments.view` (nav + server action). Amount mismatches first.
 */
export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import { listPayments, type PaymentListRow } from "@/lib/actions/payments-admin";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/format/locale";

const STATUSES = [
  "pending",
  "success",
  "failed",
  "abandoned",
  "amount_mismatch",
  "refunded",
  "partially_refunded",
] as const;
const PROVIDERS = ["paystack", "flutterwave"] as const;

type Filters = {
  status: string;
  provider: string;
  startDate: string;
  endDate: string;
  bookingReference: string;
};
const EMPTY: Filters = {
  status: "all",
  provider: "all",
  startDate: "",
  endDate: "",
  bookingReference: "",
};

const fieldClass =
  "rounded-md border border-input bg-surface-raised px-3 py-2 text-sm text-text-primary";

function formatNaira(kobo: number, currency: string): string {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(kobo / 100);
}

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState<PaymentListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await listPayments({
      status: applied.status !== "all" ? applied.status : undefined,
      provider: applied.provider !== "all" ? applied.provider : undefined,
      startDate: applied.startDate || undefined,
      endDate: applied.endDate || undefined,
      bookingReference: applied.bookingReference || undefined,
    });
    if (result.success && result.data) {
      setRows(result.data);
    } else {
      setRows([]);
      toast.error(result.error || "Failed to load payments");
    }
    setLoading(false);
  }, [applied]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Payments</h1>
        <p className="mt-1 text-sm text-text-muted">
          Amount mismatches are listed first
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(form);
        }}
        className="flex flex-wrap items-end gap-4"
      >
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
          className={fieldClass}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <select
          value={form.provider}
          onChange={(e) => setForm({ ...form, provider: e.target.value })}
          className={fieldClass}
          aria-label="Filter by provider"
        >
          <option value="all">All Providers</option>
          {PROVIDERS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <Input
          value={form.bookingReference}
          onChange={(e) => setForm({ ...form, bookingReference: e.target.value })}
          placeholder="Booking reference"
          aria-label="Filter by booking reference"
          className="max-w-xs border-input bg-surface-raised text-text-primary"
        />
        <Input
          type="date"
          value={form.startDate}
          onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          aria-label="From date"
          className="max-w-[11rem] border-input bg-surface-raised text-text-primary"
        />
        <Input
          type="date"
          value={form.endDate}
          onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          aria-label="To date"
          className="max-w-[11rem] border-input bg-surface-raised text-text-primary"
        />
        <Button type="submit">Apply</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setForm(EMPTY);
            setApplied(EMPTY);
          }}
        >
          Reset
        </Button>
      </form>

      <div className="rounded-lg border border-border bg-surface-raised">
        {loading ? (
          <div className="p-8 text-center text-text-muted">Loading payments...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-text-muted">No payments found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-border bg-surface-muted">
                <tr>
                  {["Date", "Booking", "Reference", "Provider", "Amount", "Purpose", "Status"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-sm font-semibold text-text-primary"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((p) => (
                  <tr
                    key={p.id}
                    className={p.status === "amount_mismatch" ? "bg-destructive/10" : undefined}
                  >
                    <td className="px-4 py-3 text-sm text-text-primary">
                      {formatDateTime(p.created_at)}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-primary">
                      {p.booking_reference ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-text-muted">
                      {p.reference}
                    </td>
                    <td className="px-4 py-3 text-sm capitalize text-text-primary">
                      {p.provider}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-primary">
                      {formatNaira(p.amount_kobo, p.currency)}
                    </td>
                    <td className="px-4 py-3 text-sm capitalize text-text-primary">{p.purpose}</td>
                    <td className="px-4 py-3 text-sm">
                      <Badge
                        variant={
                          p.status === "amount_mismatch" || p.status === "failed"
                            ? "destructive"
                            : p.status === "success"
                              ? "default"
                              : "secondary"
                        }
                      >
                        {p.status.replace(/_/g, " ")}
                      </Badge>
                    </td>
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
