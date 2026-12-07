import { protectionStatus, type IntakeType } from "@/lib/animal-workflow";
import type { Database } from "@/integrations/supabase/types";
import type { CatalogTemplate } from "./template-data";

type AnimalStatus = Database["public"]["Enums"]["ward_status"] | "unknown";
type QuarantineKind = Database["public"]["Enums"]["quarantine_status"];
type CustodyKind = "authority" | "not_recorded" | "unknown";

export type DocumentAnimal = {
  id: string;
  caseCode: string;
  name: string;
  species: string;
  listing: string;
  sex: string;
  age: string;
  size: string;
  region: string;
  statusKind: AnimalStatus;
  intakeKind: IntakeType;
  custodyKind: CustodyKind;
  quarantineKind: QuarantineKind;
  status: string;
  intake: string;
  origin: string;
  custody: string;
  quarantine: string;
  care: string;
  housing: string;
  holder: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentCase = {
  id: string;
  reference: string;
  title: string;
  authorityName: string;
  authorityReference: string;
  eventDate: string;
  eventLocation: string;
  sharedOrigin: string;
  notes: string;
};

const intakeLabels: Record<IntakeType, string> = {
  confiscated: "Beschlagnahmung / Sicherstellung",
  found: "Fundtier",
  surrendered: "Abgabe durch Halter:in",
  transferred: "Übernahme von anderer Stelle",
  unknown: "Aufnahmegrund ungeklärt",
};

const statusLabels: Record<AnimalStatus, string> = {
  available: "Verfügbar", under_review: "In Prüfung", placed: "Platziert", withdrawn: "Zurückgezogen", unknown: "",
};
const quarantineLabels: Record<QuarantineKind, string> = {
  unknown: "Quarantänestatus ungeklärt", in_quarantine: "In Quarantäne",
  suspected: "Verdacht / erkrankt", quarantine_safe: "Quarantäne-Safe dokumentiert",
};
const custodyLabels: Record<CustodyKind, string> = {
  authority: "Behördliche Verwahrung dokumentiert", not_recorded: "Verwahrung nicht als behördlich erfasst", unknown: "Verwahrstatus ungeklärt",
};

function codeFrom<K extends string>(value: unknown, labels: Record<K, string>, fallback: K): K {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(labels, value) ? value as K : fallback;
}

export function withAnimalCodes(input: Partial<DocumentAnimal>): DocumentAnimal {
  const legacyCode = <K extends string>(code: unknown, label: unknown, labels: Record<K, string>): K | undefined => {
    if (typeof code === "string" && Object.prototype.hasOwnProperty.call(labels, code)) return code as K;
    return (Object.keys(labels) as K[]).find((key) => label === key || label === labels[key]);
  };
  const defaults = registerAnimal({ id: "", caseCode: "", name: "" });
  return {
    ...defaults, ...input,
    statusKind: legacyCode(input.statusKind, input.status, statusLabels) ?? (input.status === "Vermittelt" ? "placed" : "unknown"),
    intakeKind: legacyCode(input.intakeKind, input.intake, intakeLabels) ?? "unknown",
    quarantineKind: legacyCode(input.quarantineKind, input.quarantine, quarantineLabels) ?? "unknown",
    custodyKind: legacyCode(input.custodyKind, input.custody, custodyLabels) ?? "unknown",
  };
}

export function registerAnimal(input: {
  id: string; caseCode: string; name: string; species?: string | null; listing?: string | null;
  sex?: string | null; age?: string | null; size?: string | null; region?: string | null;
  status?: AnimalStatus | null; intake?: IntakeType | null; origin?: string | null; custody?: boolean;
  quarantine?: QuarantineKind | null; care?: string | null; housing?: string | null; holder?: string; createdAt?: string; updatedAt?: string;
}): DocumentAnimal {
  const intakeKind = codeFrom(input.intake, intakeLabels, "unknown");
  const statusKind = codeFrom(input.status, statusLabels, "unknown");
  const quarantineKind = codeFrom(input.quarantine, quarantineLabels, "unknown");
  const custodyKind = input.custody ? "authority" : "not_recorded";
  return {
    statusKind, intakeKind, quarantineKind, custodyKind,
    id: input.id,
    caseCode: input.caseCode,
    name: input.name,
    species: input.species ?? "",
    listing: input.listing ?? "",
    sex: input.sex ?? "",
    age: input.age ?? "",
    size: input.size ?? "",
    region: input.region ?? "",
    status: statusLabels[statusKind],
    intake: intakeLabels[intakeKind],
    origin: input.origin ?? "",
    custody: custodyLabels[custodyKind],
    quarantine: quarantineLabels[quarantineKind],
    care: input.care ?? "",
    housing: input.housing ?? "",
    holder: input.holder ?? "",
    createdAt: input.createdAt ?? "",
    updatedAt: input.updatedAt ?? "",
  };
}

export function animalsForRegister(animals: DocumentAnimal[], kind: CatalogTemplate["register"]) {
  return animals.filter((animal) => {
    const departed = animal.statusKind === "placed" || animal.statusKind === "withdrawn";
    return kind === "outcome" ? departed : kind === "stock" ? !departed : true;
  });
}

export function autoRows(animal: DocumentAnimal) {
  return [
    ["Fallnummer", animal.caseCode],
    ["Tier", animal.name],
    ["Wissenschaftlicher Name", animal.species || "Nicht dokumentiert"],
    ["CITES / EU-Anhang", animal.listing || "Nicht dokumentiert"],
    ["Artenschutzprüfung", protectionStatus(animal.listing).label],
    ["Aufnahmegrund", animal.intake],
    ["Herkunft", animal.origin || "Nicht dokumentiert"],
    ["Geschlecht / Alter / Größe", [animal.sex, animal.age, animal.size].filter(Boolean).join(" · ") || "Nicht dokumentiert"],
    ["Region", animal.region || "Nicht dokumentiert"],
    ["Fallstatus", animal.status || "Nicht dokumentiert"],
    ["Rechtsstatus", animal.custody],
    ["Quarantäne", animal.quarantine],
    ["Pflegeanforderungen", animal.care || "Nicht dokumentiert"],
    ["Haltungsanforderungen", animal.housing || "Nicht dokumentiert"],
    ["Aktuelle Pflege", animal.holder || "Nicht dokumentiert"],
  ] as [string, string][];
}

export function caseRows(record: DocumentCase) {
  return [
    ["Fallnummer", record.reference],
    ["Vorgang", record.title],
    ["Behörde", record.authorityName || "Nicht dokumentiert"],
    ["Behördliches Aktenzeichen", record.authorityReference || "Nicht dokumentiert"],
    ["Datum des Vorgangs", record.eventDate || "Nicht dokumentiert"],
    ["Ort", record.eventLocation || "Nicht dokumentiert"],
    ["Gemeinsame Herkunft / Umstände", record.sharedOrigin || "Nicht dokumentiert"],
    ["Notizen", record.notes || "—"],
  ] as [string, string][];
}
