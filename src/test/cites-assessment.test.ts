import { describe, expect, it } from "vitest";
import { registerAnimal, recommendedTemplates } from "@/lib/documents/catalog";
import { assessDocumentNeeds, type CitesReference } from "@/lib/documents/cites-assessment";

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
});
