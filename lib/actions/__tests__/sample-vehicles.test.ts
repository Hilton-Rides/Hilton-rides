/**
 * confirmSampleVehicle: Sample_Vehicle -> Live_Vehicle with audit (task 10.4).
 * **Validates: Requirements 13.9**
 *
 * The action and the real audit logger run against the in-memory Supabase
 * double; only the Supabase client, the permission guard and next/cache are
 * replaced.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { guardPermission } from "@/lib/auth/with-permission";
import { confirmSampleVehicle } from "../sample-vehicles";
import { callsTo, createFakeClient, type QueryResult } from "./supabase-mock";

const state = vi.hoisted(() => ({
  client: null as any,
  guard: { ok: true, userId: "fleet-manager-1" } as
    | { ok: true; userId: string }
    | { ok: false; error: string },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => state.client),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/with-permission", () => ({
  guardPermission: vi.fn(async () => state.guard),
}));

const VEHICLE_ID = "6f1c2b9e-3d4a-4b5c-8d6e-7f8091a2b3c4";
const ok = (data: unknown): QueryResult => ({ data, error: null });
const sampleRow = {
  id: VEHICLE_ID,
  is_sample: true,
  price_per_day: null,
  current_slug: "toyota-land-cruiser-2024",
};

function useClient(tables: Record<string, QueryResult>) {
  const fake = createFakeClient(tables);
  state.client = fake.client;
  return fake;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.guard = { ok: true, userId: "fleet-manager-1" };
});

describe("confirmSampleVehicle", () => {
  it("rejects a caller without vehicles.update and touches no data", async () => {
    state.guard = { ok: false, error: "You don't have permission to perform this action" };
    const { from } = useClient({ vehicles: ok(sampleRow) });

    const result = await confirmSampleVehicle(VEHICLE_ID, 45000);

    expect(guardPermission).toHaveBeenCalledWith("vehicles.update", "confirmSampleVehicle");
    expect(result).toEqual({ success: false, error: "You don't have permission to perform this action" });
    expect(from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["zero", 0],
    ["negative", -100],
    ["NaN", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["more than two decimals", 100.123],
    ["above the column maximum", 1_000_000],
    ["a string", "45000" as unknown as number],
  ])("rejects a %s daily rate before any query", async (_label, rate) => {
    const { from } = useClient({ vehicles: ok(sampleRow) });

    const result = await confirmSampleVehicle(VEHICLE_ID, rate);

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.dailyRate).toBeTruthy();
    expect(from).not.toHaveBeenCalled();
  });

  it("rejects a malformed vehicle id", async () => {
    const { from } = useClient({ vehicles: ok(sampleRow) });
    const result = await confirmSampleVehicle("not-a-uuid", 45000);
    expect(result.success).toBe(false);
    expect(result.fieldErrors?.vehicleId).toBeTruthy();
    expect(from).not.toHaveBeenCalled();
  });

  it("returns not found for an unknown vehicle", async () => {
    const { log } = useClient({ vehicles: ok(null) });
    const result = await confirmSampleVehicle(VEHICLE_ID, 45000);
    expect(result).toEqual({ success: false, error: "Vehicle not found" });
    expect(callsTo(log, "vehicles", "update")).toHaveLength(0);
  });

  it("rejects a vehicle that is already live and writes nothing", async () => {
    const { log } = useClient({
      vehicles: ok({ ...sampleRow, is_sample: false, price_per_day: 80000 }),
    });

    const result = await confirmSampleVehicle(VEHICLE_ID, 45000);

    expect(result).toEqual({ success: false, error: "This vehicle is already live fleet inventory" });
    expect(callsTo(log, "vehicles", "update")).toHaveLength(0);
    expect(callsTo(log, "audit_logs", "insert")).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("sets the rate and the live flag in one conditional update, audits it and revalidates", async () => {
    const { log } = useClient({
      vehicles: ok(sampleRow),
      "vehicles:update": ok({ ...sampleRow, is_sample: false, price_per_day: 45000 }),
      user_roles: ok([{ roles: { name: "Fleet_Manager" } }]),
      "audit_logs:insert": ok(null),
    });

    const result = await confirmSampleVehicle(VEHICLE_ID, 45000);

    expect(result).toEqual({
      success: true,
      data: { id: VEHICLE_ID, isSample: false, pricePerDay: 45000 },
    });

    const updates = callsTo(log, "vehicles", "update");
    expect(updates).toHaveLength(1);
    expect(updates[0].args[0]).toEqual({ price_per_day: 45000, is_sample: false });
    // Filters of the update statement (the select's id filter comes first).
    const eqs = callsTo(log, "vehicles", "eq").map((c) => c.args);
    expect(eqs).toEqual([
      ["id", VEHICLE_ID],
      ["id", VEHICLE_ID],
      ["is_sample", true],
    ]);

    const audits = callsTo(log, "audit_logs", "insert");
    expect(audits).toHaveLength(1);
    expect(audits[0].args[0]).toMatchObject({
      actor_id: "fleet-manager-1",
      actor_roles: ["Fleet_Manager"],
      action_type: "update",
      resource_type: "vehicles",
      resource_id: VEHICLE_ID,
      changes: {
        isSample: { old: true, new: false },
        pricePerDay: { old: null, new: 45000 },
      },
    });

    const paths = vi.mocked(revalidatePath).mock.calls.map((c) => c[0]);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/",
        "/vehicles",
        `/vehicles/${VEHICLE_ID}`,
        "/fleet/toyota-land-cruiser-2024",
        "/admin/vehicles",
      ]),
    );
  });

  it("does not audit when a concurrent confirmation already made it live", async () => {
    const { log } = useClient({
      vehicles: ok(sampleRow),
      "vehicles:update": ok(null),
    });

    const result = await confirmSampleVehicle(VEHICLE_ID, 45000);

    expect(result).toEqual({ success: false, error: "This vehicle is already live fleet inventory" });
    expect(callsTo(log, "audit_logs", "insert")).toHaveLength(0);
  });

  it("puts the vehicle back to sample when the audit write fails", async () => {
    const { log } = useClient({
      vehicles: ok(sampleRow),
      "vehicles:update": ok({ ...sampleRow, is_sample: false, price_per_day: 45000 }),
      user_roles: ok([]),
      "audit_logs:insert": { data: null, error: { message: "insert denied" } },
    });

    const result = await confirmSampleVehicle(VEHICLE_ID, 45000);

    expect(result.success).toBe(false);
    expect(result.error).toContain("Failed to write audit log");
    const updates = callsTo(log, "vehicles", "update");
    expect(updates).toHaveLength(2);
    expect(updates[1].args[0]).toEqual({ price_per_day: null, is_sample: true });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
