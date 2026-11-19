import { describe, it, expect } from "vitest";
import { animalRecordChecks } from "@/lib/animal-record-checks";
import type { WardRow } from "@/lib/care-logs";
const animal: WardRow = { id: "animal", age_estimate: null, region: null, status: null, case_code: "CASE", common_name: "Python", scientific_name: "Python regius", intake_type: "found", cites_listing: "II", care_requirements: "Versorgung dokumentiert", space_requirements: "Haltung dokumentiert", quarantine_status: "in_quarantine", quarantine_until: "2026-11-19", images: [] };
describe("animal record review", () => {
  it("flags a reached quarantine review without granting clearance", () => {
    expect(animalRecordChecks(animal, new Date(2026, 10, 19))).toEqual(["Quarantänetermin erreicht: Status überprüfen; keine automatische Freigabe"]);
    expect(animalRecordChecks(animal, new Date(2026, 10, 18))).toEqual([]);
    expect(animalRecordChecks({ ...animal, quarantine_status: "quarantine_safe" }, new Date(2026, 10, 20))).toEqual([]);
  });
  it("does not treat missing data or an unlisted CITES reference as clearance", () => {
    expect(animalRecordChecks({ ...animal, scientific_name: "", intake_type: "unknown", cites_listing: "NC", quarantine_status: "unknown" })).toEqual(expect.arrayContaining(["Wissenschaftliche Art ergänzen", "Aufnahmegrund klären", "Schutzstatus anhand der Unterlagen prüfen", "Quarantänestatus dokumentieren"]));
  });
});
