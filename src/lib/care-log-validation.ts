// Typabhängige Mindestanforderungen an die Begründung von Pflege-Logs.
// Identische Regeln werden im Composer (Live-Validierung) und im
// behördlichen PDF/JSON-Export (Audit-Nachweis) verwendet.
import type { CareLog } from "@/lib/dashboard-data";

export const CARE_METRIC_RANGES = {
  tempC: { min: -50, max: 60, label: "Temperatur" },
  humidity: { min: 0, max: 100, label: "Luftfeuchte" },
  feedAmountG: { min: 0, max: 100000, label: "Futtermenge" },
  weightG: { min: 0, max: 1000000, label: "Gewicht" },
} as const;

export type CareMetricFields = {
  tempC: string;
  humidity: string;
  feedItem: string;
  feedAmountG: string;
  feedOutcome?: NonNullable<CareLog["metrics"]>["feedOutcome"] | "";
  enclosureId?: string;
  enclosureLabel?: string;
  weightG?: string;
  shedStatus?: NonNullable<CareLog["metrics"]>["shedStatus"] | "";
  behavior: NonNullable<CareLog["metrics"]>["behavior"] | "";
};

export function careMetricsFromFields(fields: CareMetricFields): NonNullable<CareLog["metrics"]> {
  const number = (value: string) => value.trim() ? Number(value) : undefined;
  return {
    tempC: number(fields.tempC),
    humidity: number(fields.humidity),
    feedAmountG: number(fields.feedAmountG),
    feedOutcome: fields.feedOutcome || undefined,
    enclosureId: fields.enclosureId || undefined,
    enclosureLabel: fields.enclosureLabel || undefined,
    weightG: number(fields.weightG ?? ""),
    shedStatus: fields.shedStatus || undefined,
    feedItem: fields.feedItem.trim() || undefined,
    behavior: fields.behavior || undefined,
  };
}

export type RationaleRule = {
  minLen: number;
  hint: string;
  /** Gruppen von Keywords. Pro Gruppe muss min. eines vorkommen. */
  groups: { label: string; any: string[] }[];
};

export const RATIONALE_RULES: Record<CareLog["type"], RationaleRule> = {
  Beobachtung: {
    minLen: 20,
    hint: "Bezug auf Verhalten/Zustand + Vergleich zur Baseline.",
    groups: [
      { label: "Zustand", any: ["verhalten", "zustand", "aktiv", "ruhig", "apath", "stress", "häut", "haut"] },
      { label: "Vergleich", any: ["wie", "gegenüber", "vergleich", "baseline", "vortag", "gestern", "seit", "weiterhin", "unverändert"] },
    ],
  },
  Fütterung: {
    minLen: 25,
    hint: "Futterart, Menge/Intervall und Annahme/Verweigerung dokumentieren.",
    groups: [
      { label: "Futter", any: ["maus", "ratte", "küken", "insekt", "heuschreck", "frost", "lebend", "futter"] },
      { label: "Annahme", any: ["genommen", "verweigert", "gefressen", "angenommen", "abgelehnt", "interesse"] },
      { label: "Intervall", any: ["tag", "woche", "intervall", "letzte", "zyklus", "rhythm"] },
    ],
  },
  Medizin: {
    minLen: 30,
    hint: "Wirkstoff/Dosis, Indikation und Anordnung (Vet) angeben.",
    groups: [
      { label: "Wirkstoff/Dosis", any: ["mg", "ml", "dosis", "wirkstoff", "antibio", "metronid", "ivermec", "f10", "betaisodona"] },
      { label: "Indikation", any: ["parasit", "infekt", "verletz", "wunde", "stomat", "atemweg", "milben", "prophyl"] },
      { label: "Anordnung", any: ["vet", "tierarzt", "anordnung", "rezept", "verschrieb", "dr."] },
    ],
  },
  Klima: {
    minLen: 20,
    hint: "Mess-/Sollwerte und Korrekturmaßnahme nennen.",
    groups: [
      { label: "Parameter", any: ["temp", "°c", "luftfeucht", "%", "rf", "uv", "spot", "gradient", "nacht", "tag"] },
      { label: "Maßnahme", any: ["erhöht", "gesenkt", "korrigiert", "nachjustiert", "lampe", "nebler", "thermostat", "stabil"] },
    ],
  },
  Reinigung: {
    minLen: 15,
    hint: "Umfang (Teil/Komplett) und Hygienemaßnahme dokumentieren.",
    groups: [
      { label: "Umfang", any: ["teil", "komplett", "spot", "boden", "wasser", "näpfe", "becken", "terrarium"] },
      { label: "Hygiene", any: ["desinf", "f10", "gewechsel", "ersetzt", "gespült", "gereinigt", "sterilis"] },
    ],
  },
  Häutung: { minLen: 15, hint: "Ablauf, Vollständigkeit und mögliche Häutungsreste dokumentieren.", groups: [{ label: "Häutung", any: ["häut", "haut"] }] },
  Gewicht: { minLen: 12, hint: "Messwert und Einordnung zum letzten Gewicht dokumentieren.", groups: [{ label: "Gewicht", any: ["gewicht", "g", "waage"] }] },
};

export type ValidationResult = {
  ok: boolean;
  missing: string[];
  covered: string[];
  reason: string;
  minLen: number;
  length: number;
};

/** Typabhängige Messwert-Pflichten (audit-relevant: ein "KONFORM" ohne Messwerte wäre wertlos). */
function metricIssues(type: CareLog["type"], metrics?: CareLog["metrics"]): string[] {
  const issues: string[] = [];
  for (const key of Object.keys(CARE_METRIC_RANGES) as (keyof typeof CARE_METRIC_RANGES)[]) {
    const value = metrics?.[key];
    const { min, max, label } = CARE_METRIC_RANGES[key];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)) {
      issues.push(`${label}: Wert zwischen ${min} und ${max} eingeben.`);
    }
  }
  if (type === "Klima") {
    if (!metrics || (metrics.tempC == null && metrics.humidity == null)) {
      issues.push("Messwerte fehlen (Temperatur oder Luftfeuchte).");
    }
  }
  if (type === "Fütterung" && (typeof metrics?.feedItem !== "string" || !metrics.feedItem.trim())) {
    issues.push("Futterart fehlt (Futter/Annahme dokumentieren).");
  }
  if (type === "Gewicht" && (typeof metrics?.weightG !== "number" || metrics.weightG <= 0)) issues.push("Gewicht fehlt (in Gramm erfassen).");
  if (type === "Häutung" && !metrics?.shedStatus) issues.push("Häutungsstatus fehlt.");
  return issues;
}

export function validateRationale(type: CareLog["type"], text: string, metrics?: CareLog["metrics"]): ValidationResult {
  const rule = Object.prototype.hasOwnProperty.call(RATIONALE_RULES, type) ? RATIONALE_RULES[type] : undefined;
  const trimmed = (text ?? "").trim();
  const t = trimmed.toLowerCase();
  const length = trimmed.length;

  // ponytail: rows with an unknown type (legacy/hand-edited) must fail closed
  // instead of throwing, so exports never crash on a single bad row.
  if (!rule) {
    return {
      ok: false,
      missing: [],
      covered: [],
      reason: `Unbekannter Eintragstyp: ${type}`,
      minLen: 0,
      length,
    };
  }

  if (length < rule.minLen) {
    return {
      ok: false,
      missing: rule.groups.map((g) => g.label),
      covered: [],
      reason: `Min. ${rule.minLen} Zeichen erforderlich.`,
      minLen: rule.minLen,
      length,
    };
  }
  const covered: string[] = [];
  const missing: string[] = [];
  for (const g of rule.groups) {
    if (g.any.some((kw) => t.includes(kw))) covered.push(g.label);
    else missing.push(g.label);
  }
  missing.push(...metricIssues(type, metrics));
  return {
    ok: missing.length === 0,
    missing,
    covered,
    reason: missing.length ? `Fehlende Aspekte: ${missing.join(", ")}` : "",
    minLen: rule.minLen,
    length,
  };
}

// Lokaler, nicht kryptografischer Fingerprint zur optischen Unterscheidung
// von Einträgen. KEIN Beweismittel: client-seitig reproduzierbar, keine
// Manipulationssicherheit (kein Server-Hash, keine Schlüsselbindung).
// Für eine gerichtsfeste Kette muss die Signatur serverseitig erfolgen.
export function sign(payload: string): string {
  let h = 0;
  for (let i = 0; i < payload.length; i++) h = (h * 31 + payload.charCodeAt(i)) >>> 0;
  return `H-${h.toString(16).toUpperCase().padStart(8, "0").slice(0, 8)}`;
}
