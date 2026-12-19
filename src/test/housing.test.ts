import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import type { EnclosureSlot } from "@/lib/dashboard-data";
import { updateHousing, type HousingChange } from "@/lib/housing";

const slots: EnclosureSlot[] = [
  { id: "A", type: "Quarantäne", sizeCm: "120x60x60", status: "belegt", occupiedBy: "WARD" },
  { id: "B", type: "Quarantäne", sizeCm: "120x60x60", status: "frei" },
  { id: "C", type: "Quarantäne", sizeCm: "120x60x60", status: "reinigung" },
  { id: "D", type: "Quarantäne", sizeCm: "120x60x60", status: "wartung" },
  { id: "E", type: "Quarantäne", sizeCm: "120x60x60", status: "belegt", occupiedBy: "OTHER" },
];
function fixture(fail = false) {
  const writes: EnclosureSlot[][] = [];
  const client = createClient<Database>("https://test.example", "test-key", {
    auth: { persistSession: false },
    global: { fetch: async (_url, init) => {
      writes.push(JSON.parse(String(init?.body)).enclosures);
      return new Response(JSON.stringify(fail ? { message: "write failed" } : [{ id: "owner" }]), { status: fail ? 500 : 200, headers: { "Content-Type": "application/json" } });
    } },
  });
  return { writes, apply: (change: HousingChange) => updateHousing(client, "owner", slots, [{ case_code: "WARD" }, { case_code: "OTHER" }], change) };
}

describe("Unterbringung mutations", () => {
  it("moves one Tierakte and persists the resulting occupancy", async () => {
    const { apply, writes } = fixture();
    const result = await apply({ kind: "assign", caseCode: "WARD", enclosureId: "B" });
    expect(result[0]).toMatchObject({ status: "frei", occupiedBy: undefined });
    expect(result[1]).toMatchObject({ status: "belegt", occupiedBy: "WARD" });
    expect(writes).toEqual([JSON.parse(JSON.stringify(result))]);
    expect(slots[0].occupiedBy).toBe("WARD");
  });
  it("explicit release blocks the former place for cleaning", async () => {
    const { apply } = fixture();
    expect((await apply({ kind: "release", enclosureId: "A" }))[0]).toMatchObject({ status: "reinigung", occupiedBy: undefined });
  });
  it.each(["C", "D", "E", "missing"])("rejects unavailable target %s before persistence", async enclosureId => {
    const { apply, writes } = fixture();
    await expect(apply({ kind: "assign", caseCode: "WARD", enclosureId })).rejects.toThrow();
    expect(writes).toEqual([]);
  });
  it("cannot remove or silently evict an occupied Anlage through configuration", async () => {
    const { apply, writes } = fixture();
    await expect(apply({ kind: "remove", enclosureId: "A" })).rejects.toThrow();
    await expect(apply({ kind: "configure", enclosures: slots.slice(1) })).rejects.toThrow();
    await expect(apply({ kind: "edit", originalId: "A", slot: { ...slots[0], status: "frei", occupiedBy: undefined } })).rejects.toThrow();
    expect(writes).toEqual([]);
  });
  it("edits an occupied Anlage without losing its Tierakte", async () => {
    const { apply } = fixture();
    expect((await apply({ kind: "edit", originalId: "A", slot: { ...slots[0], id: "RENAMED" } }))[0]).toMatchObject({ id: "RENAMED", occupiedBy: "WARD" });
  });
  it("rejects duplicate IDs and unknown animals", async () => {
    const { apply, writes } = fixture();
    await expect(apply({ kind: "edit", originalId: null, slot: slots[1] })).rejects.toThrow();
    await expect(apply({ kind: "assign", caseCode: "UNKNOWN", enclosureId: "B" })).rejects.toThrow();
    expect(writes).toEqual([]);
  });
  it("does not return an applied transition on persistence failure", async () => {
    const { apply } = fixture(true);
    await expect(apply({ kind: "release", enclosureId: "A" })).rejects.toMatchObject({ message: "write failed" });
    expect(slots[0].status).toBe("belegt");
  });
});
