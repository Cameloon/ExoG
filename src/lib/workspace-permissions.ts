import type { AuthContextValue } from "@/hooks/auth-context";
import type { WardRow } from "@/lib/care-logs";

type Access = Pick<AuthContextValue, "user" | "role" | "isAdmin" | "isBehoerde" | "isEinrichtung" | "region">;
type Animal = Pick<WardRow, "owner_id" | "shelter_id" | "region">;

export function canCreateAnimal(auth: Access): boolean {
  return Boolean(auth.user && auth.role !== "user" && (
    auth.isAdmin || auth.isEinrichtung || (auth.isBehoerde && auth.region)
  ));
}

export function canManageAnimal(auth: Access, animal: Animal, shelterId?: string): boolean {
  if (!auth.user || auth.role === "user") return false;
  return auth.isAdmin || animal.owner_id === auth.user.id
    || Boolean(auth.isEinrichtung && shelterId && animal.shelter_id === shelterId)
    || Boolean(auth.isBehoerde && auth.region && animal.region === auth.region);
}

export function canReadAnimalCare(auth: Access, animal: Animal): boolean {
  if (!auth.user || auth.role === "user") return false;
  return auth.isAdmin || animal.owner_id === auth.user.id
    || Boolean(auth.isBehoerde && auth.region && animal.region === auth.region);
}

export function canAssignAnimal(auth: Access, animal: Animal, shelterId?: string): boolean {
  return canManageAnimal(auth, animal, shelterId) && (auth.isAdmin || auth.isEinrichtung);
}

export function canRequestAnimalPlacement(auth: Access, animal: Animal): boolean {
  return Boolean(auth.user && auth.isBehoerde && auth.region
    && animal.region === auth.region && animal.owner_id === auth.user.id);
}
