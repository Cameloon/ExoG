import { protectionStatus } from "../animal-workflow";
import type { DocumentAnimal } from "./catalog";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type CitesReference = {
  full_name: string;
  rank: string;
  class_name: string | null;
  current_listing: string | null;
  cites_accepted: boolean;
};

export type DocumentNeed = {
  templateId: string;
  level: "recommended" | "check";
  reason: string;
  missing: string[];
};

export async function fetchCitesReferences(client: SupabaseClient<Database>, speciesNames: string[]): Promise<Record<string, CitesReference>> {
  const names = [...new Set(speciesNames.map((name) => name.trim()).filter(Boolean))];
  if (!names.length) return {};
  const { data, error } = await client.from("cites_species")
    .select("full_name,rank,class_name,current_listing,cites_accepted")
    .in("full_name", names).eq("cites_accepted", true);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((row) => [row.full_name.trim().toLocaleLowerCase(), row]));
}

export function aggregateDocumentNeeds(animals: DocumentAnimal[], references: Record<string, CitesReference> = {}, hasCase = false) {
  const collected = new Map<string, DocumentNeed & { names: string[] }>();
  for (const animal of animals) for (const need of assessDocumentNeeds(animal, references[animal.species.trim().toLocaleLowerCase()])) {
    const prior = collected.get(need.templateId);
    if (prior) {
      prior.names.push(animal.name);
      prior.missing = [...new Set([...prior.missing, ...need.missing])];
      if (need.level === "recommended") prior.level = "recommended";
    } else collected.set(need.templateId, { ...need, names: [animal.name] });
  }
  if (hasCase) collected.set("beh-statusbericht", {
    templateId: "beh-statusbericht", level: "recommended", reason: "Gemeinsamen Vorgang für die Behörde dokumentieren.",
    missing: [], names: animals.map((animal) => animal.name),
  });
  return [...collected.values()];
}

/** CITES is a taxonomic reference. It cannot prove the EU annex, BArtSchV exemptions,
 * origin, or whether a particular transfer is commercial or cross-border. */
export function assessDocumentNeeds(animal: DocumentAnimal, reference?: CitesReference | null): DocumentNeed[] {
  const result: DocumentNeed[] = [];
  const add = (templateId: string, level: DocumentNeed["level"], reason: string, missing: string[] = []) =>
    result.push({ templateId, level, reason, missing });
  const status = protectionStatus(animal.listing);
  const listed = status.kind === "cites" || status.kind === "eu";
  const exactSpecies = Boolean(reference && reference.rank?.toUpperCase() === "SPECIES" && reference.cites_accepted);
  const vertebrate = reference?.class_name === "Reptilia" || reference?.class_name === "Amphibia";
  const unknownClass = !reference?.class_name;
  const missingStatus = status.kind === "unknown" || status.kind === "unlisted";
  const statusChecks = [
    ...(!exactSpecies ? ["Artbestimmung und exakten Treffer im Artverzeichnis bestätigen"] : []),
    ...(reference?.current_listing && reference.current_listing.toUpperCase() !== animal.listing.toUpperCase() ? ["Gespeicherten CITES-Anhang mit aktueller Referenz und Erwerbsdatum abgleichen"] : []),
    ...(status.review ? ["Population und konkrete Listung prüfen"] : []),
    "EU-Anhang und nationalen Schutzstatus prüfen",
  ];

  add("tier-stammblatt", "recommended", "Stammdaten und Verbleib gehören in die Tierakte.");
  if (animal.intakeKind === "confiscated") {
    add("beh-sicherstellung", "recommended", "Aufnahme als Sicherstellung erfasst.");
    add("tier-verwahrstatus", "recommended", "Eigentum und Verfügungsbefugnis getrennt dokumentieren.");
  } else if (animal.intakeKind === "found") {
    add("beh-fundtier", "recommended", "Aufnahme als Fundtier erfasst.");
    add("beh-fundanzeige", "check", "Fundmeldung und örtliche Zuständigkeit prüfen.", ["Zuständige Fundbehörde prüfen"]);
  } else if (animal.intakeKind === "surrendered" || animal.intakeKind === "transferred") {
    add("tier-aufnahme", "recommended", "Übergabe bei Aufnahme dokumentieren.");
  }
  if (animal.custodyKind === "authority") add("beh-unterbringung", "recommended", "Behördliche Verwahrung ist erfasst.");

  if (listed) {
    add("tier-herkunft", "recommended", "Herkunft und vorhandene Berechtigungsbelege für die Nachweisprüfung zusammenstellen (§ 46 BNatSchG).", [
      ...statusChecks,
      ...(!animal.origin.trim() ? ["Herkunft und Vorhalter ergänzen"] : []),
      "Originalbelege und Erwerbsweg prüfen",
    ]);
    add("art-cites-uebergabe", "check", "CITES-Listung ist erfasst; bei Übergabe vorhandene Nachweise mitführen.", statusChecks);
  } else {
    add("tier-herkunft", "check", "Schutzstatus ist nicht belastbar geklärt; Herkunftsdaten dennoch sammeln.", statusChecks);
  }

  // § 7(2) BArtSchV concerns certain protected vertebrates and has exceptions.
  // CITES appendix alone never makes a notification automatically mandatory.
  if ((vertebrate || unknownClass) && (listed || missingStatus)) {
    const reason = vertebrate
      ? "Für bestimmte besonders geschützte Wirbeltiere können Bestands- und Zugangsanzeigen gelten (§ 7 Abs. 2 BArtSchV)."
      : "Tierklasse ist nicht gesichert; Anwendbarkeit der Wirbeltier-Meldepflicht prüfen.";
    const missing = [...statusChecks, "Ausnahmen nach BArtSchV Anlage 5 und landesrechtliche Vorgaben prüfen"];
    add("art-bestandsanzeige", "check", reason, missing);
    add("art-zugang", "check", reason, missing);
    if (animal.statusKind === "placed" || animal.statusKind === "withdrawn") add("art-abgang", "check", reason, missing);
    add("tier-kennzeichnung", "check", "Kennzeichnung nur für Arten nach BArtSchV Anlage 6 prüfen.", ["Art in Anlage 6 und vorhandenes Kennzeichen prüfen"]);
  }
  if (status.kind === "eu" && animal.listing.toUpperCase() === "A") {
    add("art-vermarktung", "check", "EU-Anhang A ist erfasst; bei kommerzieller Nutzung Bescheinigung prüfen.", ["Kommerzielle Handlung und mögliche Ausnahmen prüfen"]);
  } else if (listed) {
    add("art-vermarktung", "check", "EU-Anhang ist aus dem CITES-Datensatz nicht ableitbar; Vermarktung separat prüfen.", ["EU-Anhang", "Kommerzielle Handlung"]);
  }
  if (animal.quarantineKind !== "unknown") add("tier-quarantaene", "recommended", "Quarantäne oder Verdacht ist dokumentiert.");
  if (animal.statusKind === "placed" || animal.statusKind === "withdrawn") add("tier-abgabe", "recommended", "Abgabe oder Rückzug ist im Tierstatus erfasst.");
  return result;
}
