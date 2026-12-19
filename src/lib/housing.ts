import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { EnclosureSlot } from "./dashboard-data";
import { assignWardToEnclosure, reflectWardAssignments, saveEnclosures } from "./enclosures";

export type HousingChange =
  | { kind: "assign"; caseCode: string; enclosureId: string }
  | { kind: "release"; enclosureId: string }
  | { kind: "edit"; originalId: string | null; slot: EnclosureSlot }
  | { kind: "remove"; enclosureId: string }
  | { kind: "configure"; enclosures: EnclosureSlot[] };

/** Assignment and release own their transitions; configuration cannot evict animals. */
export async function updateHousing(client: SupabaseClient<Database>, ownerId: string,
  current: EnclosureSlot[], wards: { case_code: string }[], change: HousingChange): Promise<EnclosureSlot[]> {
  const enclosures = reflectWardAssignments(current, wards);
  let next: EnclosureSlot[];
  if (change.kind === "assign") {
    if (!wards.some(ward => ward.case_code === change.caseCode)) throw new Error("Tierakte nicht verfügbar.");
    next = assignWardToEnclosure(enclosures, change.caseCode, change.enclosureId);
  } else if (change.kind === "release" || change.kind === "remove") {
    const slot = enclosures.find(item => item.id === change.enclosureId);
    if (!slot) throw new Error("Anlage nicht verfügbar.");
    if (change.kind === "remove") {
      if (slot.occupiedBy) throw new Error("Ordne das Tier zuerst einer anderen Anlage zu.");
      next = enclosures.filter(item => item.id !== slot.id);
    } else {
      next = enclosures.map(item => item.id === slot.id ? { ...item, occupiedBy: undefined, status: "reinigung" } : item);
    }
  } else {
    if (change.kind === "edit") {
      const slot = { ...change.slot, id: change.slot.id.trim() };
      if (change.originalId !== null && !enclosures.some(item => item.id === change.originalId)) throw new Error("Anlage nicht verfügbar.");
      next = change.originalId === null ? [...enclosures, slot] : enclosures.map(item => item.id === change.originalId ? slot : item);
    } else next = change.enclosures;
    for (const slot of enclosures) {
      if (slot.occupiedBy && !next.some(item => item.occupiedBy === slot.occupiedBy && item.status === "belegt")) {
        throw new Error("Ordne das Tier zuerst einer anderen Anlage zu.");
      }
    }
    // Configuration edits may retain an assignment, but cannot create or move one.
    for (const slot of next) {
      if (!slot.occupiedBy) continue;
      const previous = enclosures.find(item => item.occupiedBy === slot.occupiedBy);
      const renamed = change.kind === "edit" && previous?.id === change.originalId && slot.id === change.slot.id.trim();
      if (!previous || (previous.id !== slot.id && !renamed)) throw new Error("Tierzuordnungen bitte über die Umsetzung ändern.");
    }
  }
  const ids = new Set<string>();
  const assigned = new Set<string>();
  for (const slot of next) {
    if (!slot.id.trim() || ids.has(slot.id)) throw new Error("Bitte ein eindeutiges Anlagenkürzel angeben.");
    ids.add(slot.id);
    if (slot.occupiedBy) {
      if (assigned.has(slot.occupiedBy) || slot.status !== "belegt") throw new Error("Eine Tierakte darf nur einer belegten Anlage zugeordnet sein.");
      assigned.add(slot.occupiedBy);
    } else if (slot.status === "belegt") throw new Error("Eine belegte Anlage benötigt eine Tierakte.");
  }
  await saveEnclosures(client, ownerId, next);
  return next;
}
