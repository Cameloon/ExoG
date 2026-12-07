import { describe, expect, it } from "vitest";
import type { AppRole, AuthContextValue } from "@/hooks/auth-context";
import { canCreateAnimal, canManageAnimal, canReadAnimalCare, canAssignAnimal, canRequestAnimalPlacement } from "@/lib/workspace-permissions";

function access(role: AppRole, region: string | null = "Berlin") {
  return { user: { id: "me" }, role, region, isAdmin: role === "admin", isBehoerde: role === "behoerde", isEinrichtung: role === "einrichtung" } as AuthContextValue;
}
const animal = { owner_id: "other", shelter_id: "shelter", region: "Berlin" };

describe("workspace role and record boundaries", () => {
  it.each(["user", "sentinel", "einrichtung", "behoerde", "admin"] as const)("keeps intake limited to authorized staff: %s", role => {
    expect(canCreateAnimal(access(role))).toBe(["einrichtung", "behoerde", "admin"].includes(role));
  });
  it("requires authority jurisdiction for intake and external records", () => {
    expect(canCreateAnimal(access("behoerde", null))).toBe(false);
    expect(canManageAnimal(access("behoerde", "Bayern"), animal)).toBe(false);
    expect(canReadAnimalCare(access("behoerde", "Bayern"), animal)).toBe(false);
    expect(canManageAnimal(access("behoerde"), animal)).toBe(true);
    expect(canReadAnimalCare(access("behoerde"), animal)).toBe(true);
  });
  it("separates shelter record management from a new custodian's care history", () => {
    expect(canManageAnimal(access("einrichtung"), animal, "shelter")).toBe(true);
    expect(canManageAnimal(access("einrichtung"), animal, "unrelated")).toBe(false);
    expect(canReadAnimalCare(access("einrichtung"), animal)).toBe(false);
  });
  it("allows a sentinel to edit and care for their own animal, without reassigning it", () => {
    const owned = { ...animal, owner_id: "me" };
    expect(canManageAnimal(access("sentinel"), owned)).toBe(true);
    expect(canReadAnimalCare(access("sentinel"), owned)).toBe(true);
    expect(canAssignAnimal(access("sentinel"), owned)).toBe(false);
    expect(canManageAnimal(access("sentinel"), animal)).toBe(false);
  });
  it("requires an authority to hold the animal before requesting a placement", () => {
    expect(canRequestAnimalPlacement(access("behoerde"), animal)).toBe(false);
    expect(canRequestAnimalPlacement(access("behoerde"), { ...animal, owner_id: "me" })).toBe(true);
    expect(canAssignAnimal(access("behoerde"), { ...animal, owner_id: "me" })).toBe(false);
    expect(canAssignAnimal(access("einrichtung"), animal, "shelter")).toBe(true);
    expect(canAssignAnimal(access("admin"), animal)).toBe(true);
  });
  it("denies applicants and signed-out sessions even when a record names them as owner", () => {
    for (const auth of [access("user"), { ...access("admin"), user: null }]) {
      expect(canManageAnimal(auth, { ...animal, owner_id: "me" })).toBe(false);
      expect(canReadAnimalCare(auth, { ...animal, owner_id: "me" })).toBe(false);
      expect(canCreateAnimal(auth)).toBe(false);
    }
  });
});
