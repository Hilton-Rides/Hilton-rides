"use client";
/**
 * Admin System Settings Page (gated on settings.manage by the actions and the
 * admin nav). Requirements: 22.2, 22.3
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getSystemSettings, updateSystemSettings } from "@/lib/actions/settings";
import {
  SETTING_DEFINITIONS,
  describeRange,
  type SystemSettings,
} from "@/lib/settings/definitions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormValues = Record<string, string | boolean | string[]>;

function toForm(s: SystemSettings): FormValues {
  const out: FormValues = {};
  for (const d of SETTING_DEFINITIONS) {
    out[d.name] = s[d.name] as string | boolean | string[];
    if (typeof out[d.name] === "number") out[d.name] = String(out[d.name]);
  }
  return out;
}

export default function AdminSettingsPage() {
  const [values, setValues] = useState<FormValues | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSystemSettings().then((r) => {
      if (r.success && r.data) setValues(toForm(r.data));
      else toast.error(r.error || "Failed to load settings");
    });
  }, []);

  const set = (name: string, v: string | boolean | string[]) =>
    setValues((prev) => (prev ? { ...prev, [name]: v } : prev));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!values) return;
    const payload: Record<string, unknown> = {};
    for (const d of SETTING_DEFINITIONS) {
      const v = values[d.name];
      payload[d.name] =
        d.kind.type === "int" || d.kind.type === "number"
          ? v === "" ? NaN : Number(v)
          : v;
    }
    setSaving(true);
    const r = await updateSystemSettings(payload);
    setSaving(false);
    if (r.success && r.data) {
      setErrors({});
      setValues(toForm(r.data));
      toast.success("Settings saved");
    } else {
      setErrors(r.fieldErrors ?? {});
      toast.error(r.error || "Failed to save settings");
    }
  }

  if (!values) return <p className="p-6">Loading settings…</p>;

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-5 p-6">
      <h1 className="text-2xl font-semibold">System Settings</h1>
      {SETTING_DEFINITIONS.map((d) => {
        const v = values[d.name];
        const id = `setting-${d.name}`;
        const err = errors[d.name];
        return (
          <div key={d.name} className="space-y-1">
            <Label htmlFor={id}>{d.label}</Label>
            {d.kind.type === "boolean" ? (
              <input
                id={id}
                type="checkbox"
                checked={v === true}
                onChange={(e) => set(d.name, e.target.checked)}
              />
            ) : d.kind.type === "enum" ? (
              <select
                id={id}
                className="block w-full rounded border px-3 py-2"
                value={String(v)}
                onChange={(e) => set(d.name, e.target.value)}
              >
                {d.kind.values.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : d.kind.type === "enumList" ? (
              <div id={id} className="flex gap-4">
                {d.kind.values.map((o) => {
                  const list = v as string[];
                  return (
                    <label key={o} className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={list.includes(o)}
                        onChange={(e) =>
                          set(d.name, e.target.checked ? [...list, o] : list.filter((x) => x !== o))
                        }
                      />
                      {o}
                    </label>
                  );
                })}
              </div>
            ) : (
              <Input
                id={id}
                type={d.kind.type === "time" ? "time" : d.kind.type === "text" ? "text" : "number"}
                step={d.kind.type === "number" ? "any" : undefined}
                value={String(v)}
                onChange={(e) => set(d.name, e.target.value)}
              />
            )}
            <p className="text-xs text-muted-foreground">Allowed: {describeRange(d)}</p>
            {err && (
              <p role="alert" className="text-sm text-destructive">
                {err}
              </p>
            )}
          </div>
        );
      })}
      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
