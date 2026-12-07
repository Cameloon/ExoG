import { describe, expect, it, vi } from "vitest";
import { registerAnimal, recommendedTemplates } from "@/lib/documents/catalog";
import { aggregateDocumentNeeds, assessDocumentNeeds, fetchCitesReferences, type CitesReference } from "@/lib/documents/cites-assessment";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const animal = (listing: string) => registerAnimal({ id: "a", caseCode: "A-1", name: "Tier", species: "Python regius", listing, intake: "surrendered", origin: "Vorhalter" });
const reference = (class_name: string): CitesReference => ({ full_name: "Python regius", rank: "SPECIES", class_name, current_listing: "II", cites_accepted: true });

describe("CITES document assessment", () => {
  it("prepares provenance but only checks vertebrate notifications and exemptions", () => {
    const needs = assessDocumentNeeds(animal("II"), reference("Reptilia"));
    expect(needs.find((item) => item.templateId === "tier-herkunft")?.level).toBe("recommended");
    expect(needs.find((item) => item.templateId === "art-bestandsanzeige")?.level).toBe("check");
    expect(needs.find((item) => item.templateId === "art-bestandsanzeige")?.missing.join(" ")).toContain("Anlage 5");
    expect(needs.find((item) => item.templateId === "art-vermarktung")?.level).toBe("check");
    expect(recommendedTemplates(animal("II"))).not.toContain("art-bestandsanzeige");
  });

  it("does not propose vertebrate notification templates for a known invertebrate", () => {
    const needs = assessDocumentNeeds(animal("II"), reference("Arachnida"));
    expect(needs.some((item) => item.templateId === "art-bestandsanzeige")).toBe(false);
    expect(needs.some((item) => item.templateId === "art-zugang")).toBe(false);
  });

  it("keeps uncertain listings and unmatched names open for review", () => {
    const needs = assessDocumentNeeds(animal("I/II/NC"));
    expect(needs.find((item) => item.templateId === "tier-herkunft")?.missing).toContain("Population und konkrete Listung prüfen");
    expect(needs.find((item) => item.templateId === "tier-herkunft")?.missing.join(" ")).toContain("exakten Treffer");
  });

  it("does not equate CITES I with EU Annex A", () => {
    const cites = assessDocumentNeeds(animal("I"), reference("Reptilia"));
    const eu = assessDocumentNeeds(animal("A"), reference("Reptilia"));
    expect(cites.find((item) => item.templateId === "art-vermarktung")?.missing).toContain("EU-Anhang");
    expect(eu.find((item) => item.templateId === "art-vermarktung")?.missing).not.toContain("EU-Anhang");
  });

  it("ignores localized display labels in every recommendation rule", () => {
    const known = registerAnimal({ id: "a", caseCode: "A", name: "Tier", listing: "II", intake: "confiscated", status: "placed", custody: true, quarantine: "suspected" });
    expect(assessDocumentNeeds({ ...known, status: "other", intake: "other", custody: "other", quarantine: "other" })).toEqual(assessDocumentNeeds(known));
    const unknown = registerAnimal({ id: "u", caseCode: "U", name: "Unbekannt" });
    expect(assessDocumentNeeds({ ...unknown, status: "Platziert", intake: "Fundtier", custody: "Behördliche Verwahrung dokumentiert", quarantine: "In Quarantäne" })).toEqual(assessDocumentNeeds(unknown));
  });

  it.each(["in_quarantine", "suspected", "quarantine_safe"] as const)("recommends quarantine records for %s", (quarantine) => {
    expect(recommendedTemplates(registerAnimal({ id: "a", caseCode: "A", name: "Tier", quarantine }))).toContain("tier-quarantaene");
  });

  it("aggregates case members with highest recommendation level, missing facts, and affected names", () => {
    const unlisted = { ...animal(""), name: "Ungeklärt", origin: "" };
    const listed = { ...animal("II"), name: "Gelistet", species: " Python regius " };
    const needs = aggregateDocumentNeeds([unlisted, listed], { "python regius": reference("Reptilia") }, true);
    const provenance = needs.find((need) => need.templateId === "tier-herkunft")!;
    expect(provenance.level).toBe("recommended");
    expect(provenance.names).toEqual(["Ungeklärt", "Gelistet"]);
    expect(new Set(provenance.missing).size).toBe(provenance.missing.length);
    expect(provenance.missing.join(" ")).not.toContain("exakten Treffer");
    expect(needs.find((need) => need.templateId === "beh-statusbericht")).toMatchObject({ level: "recommended", names: ["Ungeklärt", "Gelistet"] });
    expect(aggregateDocumentNeeds([])).toEqual([]);
  });

  it("fetches accepted taxonomic references once per trimmed species and propagates outages", async () => {
    const eq = vi.fn().mockResolvedValue({ data: [reference("Reptilia")], error: null });
    const inNames = vi.fn(() => ({ eq }));
    const select = vi.fn(() => ({ in: inNames }));
    const from = vi.fn(() => ({ select }));
    const client = { from } as unknown as SupabaseClient<Database>;
    expect(await fetchCitesReferences(client, ["", " "])).toEqual({});
    expect(from).not.toHaveBeenCalled();
    expect(await fetchCitesReferences(client, [" Python regius ", "Python regius"])).toEqual({ "python regius": reference("Reptilia") });
    expect(inNames).toHaveBeenCalledWith("full_name", ["Python regius"]);
    expect(eq).toHaveBeenCalledWith("cites_accepted", true);
    const failure = { message: "unavailable" };
    eq.mockResolvedValueOnce({ data: null, error: failure });
    await expect(fetchCitesReferences(client, ["Python regius"])).rejects.toEqual(failure);
  });
});
