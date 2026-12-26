"use client";

/**
 * Admin pricing rules panel (gated on pricing.manage by the actions and the
 * admin nav). Editing a rule creates a new version; earlier versions stay
 * visible under "Show history". Requirements: 13.3, 13.4
 */
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  createPricingRule,
  getPricingRules,
  setPricingRuleActive,
  updatePricingRule,
  type PricingRuleRow,
  type PricingRulesData,
} from "@/lib/actions/pricing-rules";
import { SERVICE_TYPES } from "@/lib/booking/types";
import { RULE_SEGMENTS, RULE_UNITS } from "@/lib/pricing/admin-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface FormState {
  scope: string;
  vehicleId: string;
  categoryId: string;
  serviceType: string;
  unit: string;
  segment: string;
  amountKobo: string;
  adjustmentPercent: string;
  dateStart: string;
  dateEnd: string;
  dayOfWeek: number[];
  priority: string;
  isActive: boolean;
}

const EMPTY: FormState = {
  scope: "global",
  vehicleId: "",
  categoryId: "",
  serviceType: "",
  unit: "day",
  segment: "base",
  amountKobo: "",
  adjustmentPercent: "",
  dateStart: "",
  dateEnd: "",
  dayOfWeek: [],
  priority: "0",
  isActive: true,
};

function fromRow(r: PricingRuleRow): FormState {
  return {
    scope: r.scope,
    vehicleId: r.vehicleId ?? "",
    categoryId: r.categoryId ?? "",
    serviceType: r.serviceType ?? "",
    unit: r.unit,
    segment: r.segment,
    amountKobo: r.amountKobo == null ? "" : String(r.amountKobo),
    adjustmentPercent: r.adjustmentPercent == null ? "" : String(r.adjustmentPercent),
    dateStart: r.dateStart ?? "",
    dateEnd: r.dateEnd ?? "",
    dayOfWeek: r.dayOfWeek ?? [],
    priority: String(r.priority),
    isActive: r.isActive,
  };
}

const naira = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(kobo / 100);

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

export default function AdminPricingPage() {
  const [data, setData] = useState<PricingRulesData | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [editing, setEditing] = useState<PricingRuleRow | "new" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await getPricingRules();
    if (r.success && r.data) setData(r.data);
    else toast.error(r.error || "Failed to load pricing rules");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  function open(rule: PricingRuleRow | "new") {
    setEditing(rule);
    setForm(rule === "new" ? EMPTY : fromRow(rule));
    setErrors({});
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      scope: form.scope,
      vehicleId: form.scope === "vehicle" ? form.vehicleId : null,
      categoryId: form.scope === "category" ? form.categoryId : null,
      serviceType: form.serviceType,
      unit: form.unit,
      segment: form.segment,
      amountKobo: form.amountKobo,
      adjustmentPercent: form.adjustmentPercent,
      dateStart: form.dateStart,
      dateEnd: form.dateEnd,
      dayOfWeek: form.dayOfWeek,
      priority: form.priority,
      isActive: form.isActive,
    };
    setSaving(true);
    const r = editing === "new" ? await createPricingRule(payload) : await updatePricingRule(editing.id, payload);
    setSaving(false);
    if (r.success) {
      toast.success(editing === "new" ? "Pricing rule created" : "New rule version saved");
      setEditing(null);
      await load();
    } else {
      setErrors(r.fieldErrors ?? {});
      toast.error(r.error || "Failed to save pricing rule");
    }
  }

  async function toggle(rule: PricingRuleRow) {
    const r = await setPricingRuleActive(rule.id, !rule.isActive);
    if (r.success) await load();
    else toast.error(r.error || "Failed to update rule");
  }

  if (!data) return <p className="p-6 text-text-primary">Loading pricing rules…</p>;

  const nameOf = (list: { id: string; name: string }[], id: string | null) =>
    list.find((x) => x.id === id)?.name ?? "";
  const rules = data.rules.filter((r) => showHistory || !r.supersededBy);
  const isBase = form.segment === "base";

  return (
    <div className="space-y-6 text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Pricing Rules</h1>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showHistory} onChange={(e) => setShowHistory(e.target.checked)} />
            Show history
          </label>
          <Button onClick={() => open("new")}>New rule</Button>
        </div>
      </div>

      {editing && (
        <form onSubmit={onSubmit} className="max-w-3xl space-y-4 rounded-lg border border-border p-4">
          <h2 className="text-lg font-medium">
            {editing === "new" ? "New rule" : `Edit rule (creates version ${editing.version + 1})`}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pr-scope">Scope</Label>
              <select id="pr-scope" className="block w-full rounded border bg-transparent px-3 py-2" value={form.scope} onChange={(e) => set("scope", e.target.value)}>
                <option value="global">Global</option>
                <option value="category">Category</option>
                <option value="vehicle">Vehicle</option>
              </select>
              <FieldError message={errors.scope} />
            </div>
            {form.scope === "vehicle" && (
              <div className="space-y-1">
                <Label htmlFor="pr-vehicle">Vehicle</Label>
                <select id="pr-vehicle" className="block w-full rounded border bg-transparent px-3 py-2" value={form.vehicleId} onChange={(e) => set("vehicleId", e.target.value)}>
                  <option value="">Select…</option>
                  {data.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
                <FieldError message={errors.vehicleId} />
              </div>
            )}
            {form.scope === "category" && (
              <div className="space-y-1">
                <Label htmlFor="pr-category">Category</Label>
                <select id="pr-category" className="block w-full rounded border bg-transparent px-3 py-2" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                  <option value="">Select…</option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <FieldError message={errors.categoryId} />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="pr-service">Service type (optional)</Label>
              <select id="pr-service" className="block w-full rounded border bg-transparent px-3 py-2" value={form.serviceType} onChange={(e) => set("serviceType", e.target.value)}>
                <option value="">Any</option>
                {SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <FieldError message={errors.serviceType} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-unit">Unit</Label>
              <select id="pr-unit" className="block w-full rounded border bg-transparent px-3 py-2" value={form.unit} onChange={(e) => set("unit", e.target.value)}>
                {RULE_UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <FieldError message={errors.unit} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-segment">Segment</Label>
              <select id="pr-segment" className="block w-full rounded border bg-transparent px-3 py-2" value={form.segment} onChange={(e) => set("segment", e.target.value)}>
                {RULE_SEGMENTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <FieldError message={errors.segment} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-amount">{isBase ? "Rate (kobo)" : "Surcharge per unit (kobo)"}</Label>
              <Input id="pr-amount" type="number" step="1" min="0" value={form.amountKobo} onChange={(e) => set("amountKobo", e.target.value)} />
              <FieldError message={errors.amountKobo} />
            </div>
            {!isBase && (
              <div className="space-y-1">
                <Label htmlFor="pr-percent">Or adjustment (%)</Label>
                <Input id="pr-percent" type="number" step="0.01" value={form.adjustmentPercent} onChange={(e) => set("adjustmentPercent", e.target.value)} />
                <FieldError message={errors.adjustmentPercent} />
              </div>
            )}
            {!isBase && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="pr-start">Start date (inclusive)</Label>
                  <Input id="pr-start" type="date" value={form.dateStart} onChange={(e) => set("dateStart", e.target.value)} />
                  <FieldError message={errors.dateStart} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pr-end">End date (exclusive)</Label>
                  <Input id="pr-end" type="date" value={form.dateEnd} onChange={(e) => set("dateEnd", e.target.value)} />
                  <FieldError message={errors.dateEnd} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Days of week</Label>
                  <div className="flex flex-wrap gap-3">
                    {DAYS.map((d, i) => (
                      <label key={d} className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={form.dayOfWeek.includes(i)}
                          onChange={(e) =>
                            set("dayOfWeek", e.target.checked ? [...form.dayOfWeek, i] : form.dayOfWeek.filter((x) => x !== i))
                          }
                        />
                        {d}
                      </label>
                    ))}
                  </div>
                  <FieldError message={errors.dayOfWeek} />
                </div>
              </>
            )}
            <div className="space-y-1">
              <Label htmlFor="pr-priority">Priority</Label>
              <Input id="pr-priority" type="number" step="1" value={form.priority} onChange={(e) => set("priority", e.target.value)} />
              <FieldError message={errors.priority} />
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
              <th className="p-2">Target</th>
              <th className="p-2">Service</th>
              <th className="p-2">Unit</th>
              <th className="p-2">Segment</th>
              <th className="p-2">Amount</th>
              <th className="p-2">Period</th>
              <th className="p-2">Priority</th>
              <th className="p-2">Version</th>
              <th className="p-2">Status</th>
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rules.length === 0 && (
              <tr><td colSpan={10} className="p-4 text-center">No pricing rules yet.</td></tr>
            )}
            {rules.map((r) => {
              const current = !r.supersededBy;
              return (
                <tr key={r.id} className="border-b border-border">
                  <td className="p-2">
                    {r.scope === "global" ? "All vehicles" : r.scope === "vehicle" ? nameOf(data.vehicles, r.vehicleId) : nameOf(data.categories, r.categoryId)}
                    <span className="ml-1 text-xs opacity-60">({r.scope})</span>
                  </td>
                  <td className="p-2">{r.serviceType ?? "Any"}</td>
                  <td className="p-2">{r.unit}</td>
                  <td className="p-2">{r.segment}</td>
                  <td className="p-2">
                    {r.amountKobo != null ? naira(r.amountKobo) : `${r.adjustmentPercent}%`}
                  </td>
                  <td className="p-2">
                    {r.dateStart || r.dateEnd ? `${r.dateStart ?? "…"} to ${r.dateEnd ?? "…"}` : ""}
                    {r.dayOfWeek ? ` ${r.dayOfWeek.map((d) => DAYS[d]).join(",")}` : ""}
                  </td>
                  <td className="p-2">{r.priority}</td>
                  <td className="p-2">v{r.version}</td>
                  <td className="p-2">
                    <Badge>{r.supersededBy ? "Superseded" : r.isActive ? "Active" : "Inactive"}</Badge>
                  </td>
                  <td className="p-2">
                    {current && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => open(r)}>Edit</Button>
                        <Button size="sm" variant="outline" onClick={() => toggle(r)}>
                          {r.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
