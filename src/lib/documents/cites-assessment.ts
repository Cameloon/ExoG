import { protectionStatus } from "../animal-workflow";
import type { DocumentAnimal } from "./catalog";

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
  if (animal.intake.startsWith("Beschlagnahmung")) {
    add("beh-sicherstellung", "recommended", "Aufnahme als Sicherstellung erfasst.");
    add("tier-verwahrstatus", "recommended", "Eigentum und Verfügungsbefugnis getrennt dokumentieren.");
  } else if (animal.intake === "Fundtier") {
    add("beh-fundtier", "recommended", "Aufnahme als Fundtier erfasst.");
    add("beh-fundanzeige", "check", "Fundmeldung und örtliche Zuständigkeit prüfen.", ["Zuständige Fundbehörde prüfen"]);
  } else if (animal.intake !== "Aufnahmegrund ungeklärt") {
    add("tier-aufnahme", "recommended", "Übergabe bei Aufnahme dokumentieren.");
  }
  if (animal.custody.startsWith("Behördliche")) add("beh-unterbringung", "recommended", "Behördliche Verwahrung ist erfasst.");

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
    if (animal.status === "Platziert" || animal.status === "Zurückgezogen") add("art-abgang", "check", reason, missing);
    add("tier-kennzeichnung", "check", "Kennzeichnung nur für Arten nach BArtSchV Anlage 6 prüfen.", ["Art in Anlage 6 und vorhandenes Kennzeichen prüfen"]);
  }
  if (status.kind === "eu" && animal.listing.toUpperCase() === "A") {
    add("art-vermarktung", "check", "EU-Anhang A ist erfasst; bei kommerzieller Nutzung Bescheinigung prüfen.", ["Kommerzielle Handlung und mögliche Ausnahmen prüfen"]);
  } else if (listed) {
    add("art-vermarktung", "check", "EU-Anhang ist aus dem CITES-Datensatz nicht ableitbar; Vermarktung separat prüfen.", ["EU-Anhang", "Kommerzielle Handlung"]);
  }
  if (animal.quarantine.includes("Quarantäne") || animal.quarantine.includes("Verdacht")) add("tier-quarantaene", "recommended", "Quarantäne oder Verdacht ist dokumentiert.");
  if (animal.status === "Platziert" || animal.status === "Zurückgezogen") add("tier-abgabe", "recommended", "Abgabe oder Rückzug ist im Tierstatus erfasst.");
  return result;
}
