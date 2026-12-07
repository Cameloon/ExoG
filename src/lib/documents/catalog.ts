import type { DocumentKey } from "@/lib/animal-workflow";
import { assessDocumentNeeds } from "./cites-assessment";
import { CATALOG, DOC_GROUPS, type DocGroup, type DocScope } from "./template-data";
import type { DocumentAnimal } from "./document-animal";

export * from "./template-data";
export * from "./document-animal";

export const templateById = (id: string) => CATALOG.find((template) => template.id === id);
export const templatesForScope = (scope: DocScope) => CATALOG.filter((template) => template.scopes.includes(scope));
export const groupLabel = (group: DocGroup) => DOC_GROUPS.find((item) => item.id === group)?.label ?? group;

export { parseDocumentKey } from "../animal-workflow";

export function catalogIdForDocumentKey(key: DocumentKey | null): string | null {
  return key ? CATALOG.find((template) => template.existing === key)?.id ?? null : null;
}

export function recommendedTemplates(animal: DocumentAnimal, hasCase = false): string[] {
  const ids = new Set(assessDocumentNeeds(animal).filter((need) => need.level === "recommended").map((need) => need.templateId));
  if (hasCase) ids.add("beh-statusbericht");
  return [...ids];
}
