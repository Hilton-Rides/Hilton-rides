"use client";

/**
 * Admin discount codes panel (gated on promotions.manage by the actions and
 * the admin nav). Requirements: 14.1, 14.2
 */
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  createDiscountCode,
  getDiscountCodes,
  setDiscountCodeActive,
  updateDiscountCode,
  type DiscountCodeRow,
  type DiscountCodesData,
} from "@/lib/actions/discount-codes";
import { SERVICE_TYPES } from "@/lib/booking/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format/locale";

interface FormState {
  code: string;
  type: string;
  value: string;
  validFrom: string;
  validTo: string;
  minSubtotalKobo: string;
  maxDiscountKobo: string;
  totalLimit: string;
  perCustomerLimit: string;
  serviceTypes: string[];
  categoryIds: string[];
  isActive: boolean;
}

const EMPTY: FormState = {
  code: "",
  type: "percentage",
  value: "",
  validFrom: "",
  validTo: "",
  minSubtotalKobo: "0",
  maxDiscountKobo: "",
  totalLimit: "",
  perCustomerLimit: "",
  serviceTypes: [],
  categoryIds: [],
  isActive: true,
};

/** ISO instant -> `datetime-local` value in Africa/Lagos (UTC+1, no DST). */
function toLagosInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() + 3_600_000).toISOString().slice(0, 16);
}

function fromRow(r: DiscountCodeRow): FormState {
  return {
    code: r.code,
    type: r.type,
    value: String(r.value),
    validFrom: toLagosInput(r.validFrom),
    validTo: toLagosInput(r.validTo),
    minSubtotalKobo: String(r.minSubtotalKobo),
    maxDiscountKobo: r.maxDiscountKobo == null ? "" : String(r.maxDiscountKobo),
    totalLimit: r.totalLimit == null ? "" : String(r.totalLimit),
    perCustomerLimit: r.perCustomerLimit == null ? "" : String(r.perCustomerLimit),
    serviceTypes: r.serviceTypes,
    categoryIds: r.categoryIds,
    isActive: r.isActive,
  };
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

function toggleIn(list: string[], v: string, on: boolean) {
  return on ? [...list, v] : list.filter((x) => x !== v);
}

export default function AdminDiscountCodesPage() {
  const [data, setData] = useState<DiscountCodesData | null>(null);
  const [editing, setEditing] = useState<DiscountCodeRow | "new" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await getDiscountCodes();
    if (r.success && r.data) setData(r.data);
    else toast.error(r.error || "Failed to load discount codes");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  function open(c: DiscountCodeRow | "new") {
    setEditing(c);
    setForm(c === "new" ? EMPTY : fromRow(c));
    setErrors({});
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const r = editing === "new" ? await createDiscountCode({ ...form }) : await updateDiscountCode(editing.id, { ...form });
    setSaving(false);
    if (r.success) {
      toast.success(editing === "new" ? "Discount code created" : "Discount code saved");
      setEditing(null);
      await load();
    } else {
      setErrors(r.fieldErrors ?? {});
      toast.error(r.error || "Failed to save discount code");
    }
  }

  async function toggle(c: DiscountCodeRow) {
    const r = await setDiscountCodeActive(c.id, !c.isActive);
    if (r.success) await load();
    else toast.error(r.error || "Failed to update code");
  }

  if (!data) return <p className="p-6 text-text-primary">Loading discount codes…</p>;

  const pct = form.type === "percentage";
  const fmtValue = (c: DiscountCodeRow) => (c.type === "percentage" ? `${c.value}%` : `${c.value} kobo`);

  return (
    <div className="space-y-6 text-text-primary">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Discount Codes</h1>
        <Button onClick={() => open("new")}>New code</Button>
      </div>

      {editing && (
        <form onSubmit={onSubmit} className="max-w-3xl space-y-4 rounded-lg border border-border p-4">
          <h2 className="text-lg font-medium">{editing === "new" ? "New code" : `Edit ${editing.code}`}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="dc-code">Code</Label>
              <Input id="dc-code" value={form.code} onChange={(e) => set("code", e.target.value)} />
              <FieldError message={errors.code} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-type">Type</Label>
              <select id="dc-type" className="block w-full rounded border bg-transparent px-3 py-2" value={form.type} onChange={(e) => set("type", e.target.value)}>
                <option value="percentage">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
              <FieldError message={errors.type} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-value">{pct ? "Percentage (0-100)" : "Amount (kobo)"}</Label>
              <Input id="dc-value" type="number" step={pct ? "0.01" : "1"} value={form.value} onChange={(e) => set("value", e.target.value)} />
              <FieldError message={errors.value} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-min">Minimum subtotal (kobo)</Label>
              <Input id="dc-min" type="number" step="1" min="0" value={form.minSubtotalKobo} onChange={(e) => set("minSubtotalKobo", e.target.value)} />
              <FieldError message={errors.minSubtotalKobo} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-max">Maximum discount (kobo, optional)</Label>
              <Input id="dc-max" type="number" step="1" min="1" value={form.maxDiscountKobo} onChange={(e) => set("maxDiscountKobo", e.target.value)} />
              <FieldError message={errors.maxDiscountKobo} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-from">Valid from (Lagos time)</Label>
              <Input id="dc-from" type="datetime-local" value={form.validFrom} onChange={(e) => set("validFrom", e.target.value)} />
              <FieldError message={errors.validFrom} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-to">Valid to (Lagos time)</Label>
              <Input id="dc-to" type="datetime-local" value={form.validTo} onChange={(e) => set("validTo", e.target.value)} />
              <FieldError message={errors.validTo} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-total">Total usage limit (optional)</Label>
              <Input id="dc-total" type="number" step="1" min="1" value={form.totalLimit} onChange={(e) => set("totalLimit", e.target.value)} />
              <FieldError message={errors.totalLimit} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dc-per">Per-customer limit (optional)</Label>
              <Input id="dc-per" type="number" step="1" min="1" value={form.perCustomerLimit} onChange={(e) => set("perCustomerLimit", e.target.value)} />
              <FieldError message={errors.perCustomerLimit} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Applies to service types (none selected = all)</Label>
              <div className="flex flex-wrap gap-3">
                {SERVICE_TYPES.map((s) => (
                  <label key={s} className="flex items-center gap-1 text-sm">
                    <input type="checkbox" checked={form.serviceTypes.includes(s)} onChange={(e) => set("serviceTypes", toggleIn(form.serviceTypes, s, e.target.checked))} />
                    {s}
                  </label>
                ))}
              </div>
              <FieldError message={errors.serviceTypes} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Applies to categories (none selected = all)</Label>
              <div className="flex flex-wrap gap-3">
                {data.categories.map((c) => (
                  <label key={c.id} className="flex items-center gap-1 text-sm">
                    <input type="checkbox" checked={form.categoryIds.includes(c.id)} onChange={(e) => set("categoryIds", toggleIn(form.categoryIds, c.id, e.target.checked))} />
                    {c.name}
                  </label>
                ))}
              </div>
              <FieldError message={errors.categoryIds} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Active
            </label>
          </div>
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="p-2">Code</th>
              <th className="p-2">Discount</th>
              <th className="p-2">Valid</th>
              <th className="p-2">Used</th>
              <th className="p-2">Status</th>
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.codes.length === 0 && (
              <tr><td colSpan={6} className="p-4 text-center">No discount codes yet.</td></tr>
            )}
            {data.codes.map((c) => (
              <tr key={c.id} className="border-b border-border">
                <td className="p-2 font-mono">{c.code}</td>
                <td className="p-2">{fmtValue(c)}</td>
                <td className="p-2">
                  {c.validFrom || c.validTo
                    ? `${c.validFrom ? formatDate(c.validFrom) : "…"} to ${c.validTo ? formatDate(c.validTo) : "…"}`
                    : "Always"}
                </td>
                <td className="p-2">{c.usedCount}{c.totalLimit != null ? ` / ${c.totalLimit}` : ""}</td>
                <td className="p-2"><Badge>{c.isActive ? "Active" : "Inactive"}</Badge></td>
                <td className="p-2">
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => open(c)}>Edit</Button>
                    <Button size="sm" variant="outline" onClick={() => toggle(c)}>
                      {c.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
