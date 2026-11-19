import type { WardRow } from "./care-logs";
import { intakeType, protectionStatus } from "./animal-workflow";

/** Data-quality prompts, not medical advice or a regulatory clearance. */
export function animalRecordChecks(ward: WardRow, now = new Date()) {
  const checks: string[] = [];
  if (!ward.scientific_name?.trim()) checks.push("Wissenschaftliche Art ergänzen");
  if (intakeType(ward.intake_type) === "unknown") checks.push("Aufnahmegrund klären");
  if (protectionStatus(ward.cites_listing).review) checks.push("Schutzstatus anhand der Unterlagen prüfen");
  if (!ward.care_requirements?.trim()) checks.push("Pflegeanforderungen ergänzen");
  if (!ward.space_requirements?.trim()) checks.push("Haltungsanforderungen ergänzen");
  if (!ward.quarantine_status || ward.quarantine_status === "unknown") checks.push("Quarantänestatus dokumentieren");
  if (ward.quarantine_status === "in_quarantine" && ward.quarantine_until) {
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (ward.quarantine_until.slice(0, 10) <= today) checks.push("Quarantänetermin erreicht: Status überprüfen; keine automatische Freigabe");
  }
  return checks;
}
