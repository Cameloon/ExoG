import { describe, expect, it } from "vitest";
import { CATALOG, DOC_GROUPS, recommendedTemplates, registerAnimal, templateById, templatesForScope } from "@/lib/documents/catalog";
import { archivedPayload, documentVersions, latestDocuments, type ArchivedDocument } from "@/lib/documents/archive";

describe("document catalog", () => {
  it("has unique ids and every template belongs to a rendered group", () => {
    const ids = CATALOG.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const template of CATALOG) {
      expect(DOC_GROUPS.some((group) => group.id === template.group)).toBe(true);
      expect(template.scopes.length).toBeGreaterThan(0);
      expect(template.legalBasis.length).toBeGreaterThan(0);
      expect(template.purpose.length).toBeGreaterThan(0);
    }
  });

  it("covers the five archive areas plus registers and keeps register templates derivable", () => {
    expect(templatesForScope("animal").length).toBeGreaterThan(20);
    expect(templatesForScope("organization").length).toBeGreaterThan(20);
    const registers = CATALOG.filter((template) => template.register);
    expect(registers.map((template) => template.title)).toEqual(expect.arrayContaining([
      "Aufnahme- und Auslieferungsbuch",
      "Register über gehaltene Landtiere und Verbringungen",
      "Abgangs- und Auslieferungsregister",
    ]));
    for (const register of registers) expect(register.scopes).toContain("organization");
    expect(templateById("register-artenschutzbuch")?.legalBasis).toContain("§ 6 BArtSchV");
  });

  it("recommends protection and authority documents from known animal facts only", () => {
    const animal = registerAnimal({
      id: "a1", caseCode: "CASE-1", name: "Testtier", species: "Python regius",
      listing: "A", intake: "confiscated", custody: true, status: "Verfügbar",
      quarantine: "In Quarantäne", createdAt: "2026-01-02T00:00:00Z",
    });
    expect(animal.intake).toBe("Beschlagnahmung / Sicherstellung");
    expect(animal.createdAt).toBe("2026-01-02T00:00:00Z");
    const recommended = recommendedTemplates(animal, true);
    expect(recommended).toEqual(expect.arrayContaining([
      "tier-stammblatt", "beh-sicherstellung", "tier-verwahrstatus", "tier-herkunft", "tier-quarantaene",
    ]));
    expect(recommended).not.toContain("art-vermarktung");
    expect(recommended).not.toContain("abgabe-uebernahme");
  });

  it("keeps unknown values explicitly open", () => {
    const animal = registerAnimal({ id: "a2", caseCode: "CASE-2", name: "Unbekannt" });
    expect(animal.species).toBe("");
    expect(animal.listing).toBe("");
    expect(animal.intake).toBe("Aufnahmegrund ungeklärt");
    expect(animal.quarantine).toBe("Quarantänestatus ungeklärt");
    expect(animal.custody).toBe("Verwahrung nicht als behördlich erfasst");
  });
});

describe("archive revisions", () => {
  const row = (id: string, root: string, version: number, ward: string): ArchivedDocument => ({
    id, root_id: root, owner_id: "user", template_id: "tier-stammblatt", title: "Stammblatt",
    scope: "animal", status: "draft", version, ward_id: ward, case_file_id: null, animal_ids: [ward],
    reference: null, recipient: null, legal_basis: null, data: {}, supersedes_id: null,
    created_at: `2026-01-0${version}T00:00:00Z`,
  });

  it("returns the newest revision per root and keeps the full chain", () => {
    const rows = [row("a", "root-1", 1, "w1"), row("b", "root-1", 2, "w1"), row("c", "root-2", 1, "w2")];
    expect(latestDocuments(rows).map((item) => item.id)).toEqual(["b", "c"]);
    expect(latestDocuments(rows, { wardId: "w2" }).map((item) => item.id)).toEqual(["c"]);
    expect(documentVersions(rows, "root-1").map((item) => item.version)).toEqual([2, 1]);
  });

  it("downloads the stored snapshot rather than today's animal record", () => {
    const stored: ArchivedDocument = {
      ...row("a", "root-1", 1, "w1"),
      data: {
        values: { markerId: "M-1" }, missingFields: ["Ort"],
        animals: [{ id: "w1", caseCode: "OLD-1", name: "Alter Stand" }],
        caseFile: { id: "f1", reference: "F-ALT" },
        organization: { name: "Damalige Einrichtung" },
      },
    };
    expect(archivedPayload(stored)).toMatchObject({
      values: { markerId: "M-1" }, missingFields: ["Ort"],
      animals: [{ caseCode: "OLD-1" }], caseFile: { reference: "F-ALT" },
      organization: { name: "Damalige Einrichtung" },
    });
    expect(archivedPayload({ ...row("b", "root-2", 1, "w2"), data: { animals: [] } }).animals).toEqual([]);
  });
});
