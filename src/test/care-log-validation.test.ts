import { describe, expect, it } from "vitest";
import { careMetricsFromFields, validateRationale, type CareMetricFields } from "@/lib/care-log-validation";
import type { CareLog } from "@/lib/dashboard-data";

const rationales: Record<CareLog["type"], string> = {
  Beobachtung: "Verhalten ruhig und unverändert gegenüber gestern.",
  Fütterung: "Futter Heuschrecken angenommen, letzte Fütterung vor drei Tagen.",
  Medizin: "Tierarzt verordnet 2 mg Wirkstoff gegen Infektion.",
  Klima: "Temperatur am Thermostat korrigiert und stabil.",
  Reinigung: "Wasser komplett gewechselt und Becken gereinigt.",
  Häutung: "Häutung vollständig ohne verbliebene Hautreste.",
  Gewicht: "Gewicht mit Waage als Verlaufsmessung dokumentiert.",
};
const blank: CareMetricFields = { tempC: "", humidity: "", feedItem: "", feedAmountG: "", behavior: "", weightG: "", shedStatus: "" };

describe("care rationale validation shared by entry and export", () => {
  it.each(Object.keys(rationales) as CareLog["type"][])("accepts all required aspects for %s, case-insensitively", type => {
    const text = rationales[type];
    const result = validateRationale(type, `  ${text.toUpperCase()}  `, { tempC: 28, feedItem: "Heuschrecken", weightG: 425, shedStatus: "vollständig" });
    expect(result).toMatchObject({ ok: true, reason: "", missing: [], length: text.length });
    expect(result.covered.length).toBeGreaterThan(0);
  });

  it("counts trimmed characters and distinguishes length from missing aspects", () => {
    expect(validateRationale("Beobachtung", "    ruhig gestern   ")).toMatchObject({
      ok: false, minLen: 20, length: 13, covered: [], missing: ["Zustand", "Vergleich"],
    });
    expect(validateRationale("Beobachtung", "Zustand des Tieres ausführlich dokumentiert.")).toMatchObject({
      ok: false, covered: ["Zustand"], missing: ["Vergleich"],
    });
    expect(validateRationale("Beobachtung", "ruhig wie".padEnd(19, ".")).ok).toBe(false);
    expect(validateRationale("Beobachtung", "ruhig wie".padEnd(20, ".")).ok).toBe(true);
  });

  it("requires a climate measurement and a nonblank feed item", () => {
    expect(validateRationale("Klima", rationales.Klima).missing).toContain("Messwerte fehlen (Temperatur oder Luftfeuchte).");
    expect(validateRationale("Klima", rationales.Klima, { tempC: 0 }).ok).toBe(true);
    expect(validateRationale("Klima", rationales.Klima, { humidity: 0 }).ok).toBe(true);
    for (const feedItem of [undefined, "", " \t "]) {
      expect(validateRationale("Fütterung", rationales.Fütterung, { feedItem }).missing).toContain("Futterart fehlt (Futter/Annahme dokumentieren).");
    }
    expect(validateRationale("Fütterung", rationales.Fütterung, { feedItem: " Heuschrecken " }).ok).toBe(true);
  });

  it.each([
    ["tempC", -50, 60, "Temperatur"],
    ["humidity", 0, 100, "Luftfeuchte"],
    ["feedAmountG", 0, 100000, "Futtermenge"],
  ] as const)("checks inclusive %s limits for every entry type", (key, min, max, label) => {
    for (const value of [min, max, (min + max) / 2]) {
      expect(validateRationale("Beobachtung", rationales.Beobachtung, { [key]: value }).ok).toBe(true);
    }
    for (const value of [min - 0.1, max + 0.1, NaN, Infinity, -Infinity, null, "0"]) {
      const metrics = { [key]: value } as CareLog["metrics"];
      expect(validateRationale("Beobachtung", rationales.Beobachtung, metrics)).toMatchObject({
        ok: false, missing: [`${label}: Wert zwischen ${min} und ${max} eingeben.`],
      });
    }
  });

  it.each(["Altbestand", "constructor", "toString", "__proto__"])("fails closed for unknown legacy type %s", type => {
    expect(validateRationale(type as CareLog["type"], rationales.Beobachtung)).toMatchObject({
      ok: false, reason: `Unbekannter Eintragstyp: ${type}`, minLen: 0,
    });
  });

  it("normalizes form values without treating blanks as measurements or hiding invalid input", () => {
    expect(careMetricsFromFields({ ...blank, tempC: "  ", humidity: "\t" })).toEqual({
      tempC: undefined, humidity: undefined, feedItem: undefined, feedAmountG: undefined, behavior: undefined,
    });
    const metrics = careMetricsFromFields({ ...blank, tempC: "0", humidity: "28.5", feedAmountG: "0", feedItem: "  Heuschrecken  ", behavior: "ruhig" });
    expect(metrics).toEqual({ tempC: 0, humidity: 28.5, feedAmountG: 0, feedItem: "Heuschrecken", behavior: "ruhig" });
    for (const tempC of ["abc", "Infinity", "61"]) {
      expect(validateRationale("Klima", rationales.Klima, careMetricsFromFields({ ...blank, tempC })).ok).toBe(false);
    }
  });
});
