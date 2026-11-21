import type { DocumentKey } from "@/lib/animal-workflow";
import { protectionStatus, type IntakeType } from "@/lib/animal-workflow";
import { assessDocumentNeeds } from "./cites-assessment";

/**
 * Document register derived from docs/Plan/Lists of docs.md.
 * Templates are drafting aids, never official certificates or legal advice.
 * Status: P = statutory, B = conditional, E = recommended.
 */
export type DocGroup = "betrieb" | "tier" | "artenschutz" | "behoerde" | "register" | "nachweis" | "abgabe";
export type DocStatus = "P" | "B" | "E" | "P/B" | "B/E";
export type DocScope = "animal" | "case" | "organization";
export type FieldType = "text" | "date" | "datetime-local" | "textarea" | "select";

export type CatalogField = {
  key: string;
  label: string;
  type?: FieldType;
  options?: string[];
  required?: boolean;
  placeholder?: string;
};

export type CatalogTemplate = {
  id: string;
  title: string;
  group: DocGroup;
  status: DocStatus;
  legalBasis: string;
  purpose: string;
  scopes: DocScope[];
  fields: CatalogField[];
  retention?: string;
  recipient?: string;
  /** Opens the existing specialised form instead of the generic register. */
  existing?: DocumentKey;
  /** Register templates render a table derived from the current animal stock. */
  register?: "ledger" | "stock" | "outcome";
};

export const DOC_GROUPS: { id: DocGroup; label: string; description: string }[] = [
  { id: "tier", label: "Tierakte", description: "Stammdaten, Herkunft, Gesundheit, Kennzeichnung und Verbleib je Tier." },
  { id: "behoerde", label: "Behördenakte", description: "Vorgänge, Anordnungen, Kosten, Freigaben und Abschluss je Verfahren." },
  { id: "artenschutz", label: "Artenschutz", description: "Meldungen, Nachweise und Kennzeichnung nach BNatSchG, BArtSchV und CITES." },
  { id: "abgabe", label: "Abgabe & Vermittlung", description: "Übergabe, Haltungsinformation und Nachkontrolle." },
  { id: "nachweis", label: "Nachweis & Kontrolle", description: "Transport, Gesundheit, Reinigung, Arbeitsschutz und Vorfälle." },
  { id: "betrieb", label: "Betriebsakte", description: "Erlaubnisse, Konzepte, Sachkunde und Betriebsorganisation." },
  { id: "register", label: "Gesetzliche Register", description: "Fortlaufende Bestands- und Bewegungsregister aus den Tierdaten." },
];

export const STATUS_LABEL: Record<DocStatus, string> = {
  P: "Pflicht",
  B: "Bedingt",
  E: "Empfohlen",
  "P/B": "Pflicht / bedingt",
  "B/E": "Bedingt / empfohlen",
};

export const STATUS_HINT: Record<DocStatus, string> = {
  P: "Gesetzlich vorgeschrieben oder zur Erfüllung einer Nachweispflicht erforderlich.",
  B: "Abhängig von Art, Schutzstatus, Herkunft, Tätigkeit, Bundesland oder Auflage.",
  E: "Keine allgemeine Formularpflicht, aber für Rechtssicherheit und Kontrollen wichtig.",
  "P/B": "Je nach Tätigkeit, Arbeitgeberstatus oder Anordnung verpflichtend.",
  "B/E": "Je nach Art, Verfahren oder Auflage verpflichtend, sonst dringend empfohlen.",
};

const issuer: CatalogField = { key: "issuer", label: "Ausstellende Behörde / Stelle", required: true };
const reference: CatalogField = { key: "reference", label: "Dokument- / Bescheinigungsnummer", required: true };
const documentDate: CatalogField = { key: "documentDate", label: "Datum des Dokuments", type: "date", required: true };
const validUntil: CatalogField = { key: "validUntil", label: "Gültig bis", type: "date" };
const notes: CatalogField = { key: "notes", label: "Zusätzliche Angaben", type: "textarea" };
const evidenceStatus: CatalogField = {
  key: "evidenceStatus", label: "Nachweisstatus", type: "select", required: true,
  options: ["Original liegt vor", "Kopie liegt vor", "Nachweis fehlt", "Anwendbarkeit unklar"],
};
const markerType: CatalogField = {
  key: "markerType", label: "Art der Kennzeichnung", type: "select",
  options: ["Transponder (ISO 11784/85)", "Geschlossener Ring", "Fotodokumentation", "Andere Kennzeichnung", "Keine Kennzeichnung dokumentiert"],
};
const markerId: CatalogField = { key: "markerId", label: "Kennzeichen / Transponder-Nr. / Ring-Nr." };

export const CATALOG: CatalogTemplate[] = [
  // ── Tierakte ────────────────────────────────────────────────────────────
  {
    id: "tier-stammblatt", title: "Tierstammblatt / Tierakte", group: "tier", status: "B/E",
    legalBasis: "§ 2 TierSchG; Art. 102 VO (EU) 2016/429 (Aufzeichnungen)",
    purpose: "Identifikation, Herkunft, Rechtsstatus, Haltung, Gesundheit und Verbleib eines Tieres zusammenführen.",
    scopes: ["animal", "case"],
    fields: [
      { key: "localId", label: "Lokale Tier-ID / Behörden-ID" },
      markerType, markerId, evidenceStatus, notes,
    ],
    retention: "Mindestens 3 Jahre nach Art. 102 VO (EU) 2016/429; längere Fristen je Dokumentart prüfen.",
  },
  {
    id: "tier-aufnahme", title: "Aufnahme / Abgabe", group: "tier", status: "E",
    legalBasis: "§ 2 TierSchG; betriebliche Nachweisführung",
    purpose: "Tatsächlichen Gewahrsamswechsel mit Datum, Herkunft, Zustand und übergebender Person dokumentieren.",
    scopes: ["animal", "case"], fields: [], existing: "intake",
  },
  {
    id: "tier-verwahrstatus", title: "Eigentums- und Verwahrstatusblatt", group: "tier", status: "E",
    legalBasis: "§ 90a BGB; §§ 965 ff. BGB; §§ 16a TierSchG, 46/47 BNatSchG",
    purpose: "Eigentum, tatsächliche Obhut und behördliche Verfügungsbefugnis getrennt festhalten.",
    scopes: ["animal", "case"],
    fields: [
      { key: "legalStatus", label: "Rechtlicher Status", type: "select", required: true, options: ["Eigentum der Einrichtung", "Freiwillige Abgabe / Eigentum übertragen", "Fundtier – Eigentum ungeklärt", "Behördliche Verwahrung", "Sicherstellung / Beschlagnahme", "Artenschutzrechtliche Einziehung", "Ungeklärt"] },
      { key: "ownerName", label: "Eigentümer:in / verfügungsberechtigte Stelle" },
      { key: "authorityReference", label: "Behördliches Aktenzeichen" },
      { key: "basis", label: "Rechtsgrundlage / Auflage", type: "textarea" },
      notes,
    ],
  },
  {
    id: "tier-herkunft", title: "Herkunftsnachweis / Legalitätsnachweis", group: "tier", status: "B",
    legalBasis: "§ 46 BNatSchG; VO (EG) Nr. 338/97",
    purpose: "Bekannte Herkunft und vorliegende Belege zusammenstellen. Kein amtlicher Nachweis und keine Prüfung der Echtheit.",
    scopes: ["animal", "case"],
    fields: [
      { key: "sourceName", label: "Herkunftsstelle / Vorhalter:in" },
      { key: "sourceReference", label: "Referenz des vorliegenden Nachweises" },
      { key: "acquiredAt", label: "Erwerbs- / Übernahmedatum", type: "date" },
      markerType, markerId, evidenceStatus, notes,
    ],
    retention: "Artenschutzrechtliche Nachweise dauerhaft zur Tierakte; Aufbewahrungsfristen je Verfahren prüfen.",
  },
  {
    id: "tier-kennzeichnung", title: "Kennzeichnungsnachweis / Fotodokumentation", group: "tier", status: "B",
    legalBasis: "§§ 12, 13 BArtSchV",
    purpose: "Ring, Transponder oder vorgeschriebene Fotodokumentation mit Datum und Referenz festhalten.",
    scopes: ["animal"],
    fields: [markerType, markerId, { key: "markerDate", label: "Kennzeichnung am", type: "date" }, { key: "photoReference", label: "Referenz der Fotodokumentation" }, notes],
  },
  {
    id: "tier-erstuntersuchung", title: "Tierärztlicher Erstuntersuchungsbericht", group: "tier", status: "B/E",
    legalBasis: "§ 2 TierSchG; veterinärmedizinische Dokumentation",
    purpose: "Gesundheitsstatus, Verletzungen und erste Maßnahmen nach Aufnahme dokumentieren.",
    scopes: ["animal", "case"],
    fields: [
      { key: "vet", label: "Behandelnde:r Tierärzt:in", required: true },
      { key: "examDate", label: "Untersuchung am", type: "date", required: true },
      { key: "findings", label: "Befund / Gesundheitsstatus", type: "textarea", required: true },
      { key: "diagnosis", label: "Diagnose / Verdacht", type: "textarea" },
      { key: "measures", label: "Angeordnete Maßnahmen", type: "textarea" },
      notes,
    ],
  },
  {
    id: "tier-quarantaene", title: "Quarantäne- und Beobachtungsblatt", group: "tier", status: "B/E",
    legalBasis: "Betriebliches Hygienekonzept; VO (EU) 2016/429",
    purpose: "Isolation, Symptome, Messwerte und Freigabe nachvollziehbar dokumentieren.",
    scopes: ["animal"],
    fields: [
      { key: "startDate", label: "Quarantäne ab", type: "date", required: true },
      { key: "endDate", label: "Quarantäne bis", type: "date" },
      { key: "observations", label: "Beobachtungen / Symptome", type: "textarea" },
      { key: "measuredValues", label: "Messwerte (Temperatur, Gewicht, Futter)" , type: "textarea" },
      { key: "releasedBy", label: "Freigabe durch" },
      { key: "releasedAt", label: "Freigegeben am", type: "date" },
      notes,
    ],
  },
  {
    id: "tier-behandlung", title: "Behandlungs- und Medikamentengabeprotokoll", group: "tier", status: "B/E",
    legalBasis: "VO (EU) 2019/6; Tierarzneimittelgesetz",
    purpose: "Diagnose, Verordnung, Dosierung und Gabe lückenlos festhalten. Keine Dosis automatisch vorschlagen.",
    scopes: ["animal"],
    fields: [
      { key: "vet", label: "Anordnende:r Tierärzt:in", required: true },
      { key: "diagnosis", label: "Diagnose", type: "textarea", required: true },
      { key: "medication", label: "Arzneimittel / Verordnung", required: true },
      { key: "dosage", label: "Dosierung und Anwendungsart" },
      { key: "period", label: "Anwendungszeitraum" },
      { key: "batch", label: "Charge / Belegnummer" },
      notes,
    ],
  },
  {
    id: "tier-gewicht", title: "Gewichtskontroll- und Entwicklungsbogen", group: "tier", status: "B/E",
    legalBasis: "Tierwohl- und Gesundheitsüberwachung",
    purpose: "Gewicht, Länge und Entwicklung über die Zeit erfassen.",
    scopes: ["animal"],
    fields: [
      { key: "measuredAt", label: "Messung am", type: "date", required: true },
      { key: "weight", label: "Gewicht (g)" },
      { key: "length", label: "Länge (cm)" },
      { key: "development", label: "Entwicklung / Auffälligkeiten", type: "textarea" },
    ],
  },
  {
    id: "tier-ereignis", title: "Ereignisprotokoll", group: "tier", status: "E",
    legalBasis: "Betriebliche Dokumentation; § 2 TierSchG",
    purpose: "Verletzungen, Ausbruch, Aggression, Exposition und besondere Vorfälle mit Maßnahmen festhalten.",
    scopes: ["animal", "case"],
    fields: [
      { key: "eventDate", label: "Ereignis am", type: "datetime-local", required: true },
      { key: "kind", label: "Art des Ereignisses", type: "select", options: ["Verletzung", "Ausbruch / Entweichen", "Aggression", "Exposition / Biss", "Krankheit", "Sonstiges"], required: true },
      { key: "description", label: "Hergang", type: "textarea", required: true },
      { key: "measures", label: "Sofortmaßnahmen", type: "textarea" },
      { key: "reportedTo", label: "Gemeldet an" },
      notes,
    ],
  },
  {
    id: "tier-tod", title: "Todesfall- / Euthanasiedokumentation", group: "tier", status: "B/E",
    legalBasis: "§§ 1, 4 TierSchG; konkrete behördliche Verwahrung",
    purpose: "Todeszeitpunkt, Ursache, tierärztlichen Befund und Meldepflichten dokumentieren.",
    scopes: ["animal"],
    fields: [
      { key: "deathAt", label: "Tod / Euthanasie am", type: "datetime-local", required: true },
      { key: "cause", label: "Ursache / Begründung", type: "textarea", required: true },
      { key: "vet", label: "Tierärztliche Begleitung" },
      { key: "findings", label: "Befund / Sektion" , type: "textarea" },
      { key: "reportedTo", label: "Gemeldet an (Behörde / Eigentümer)" },
      { key: "disposalReference", label: "Entsorgungsbeleg-Nr." },
    ],
  },
  {
    id: "tier-entsorgung", title: "Tierkörper-Entsorgungsbeleg", group: "tier", status: "B",
    legalBasis: "TierNebG; VO (EG) Nr. 1069/2009",
    purpose: "Abholung und Entsorgung tierischer Nebenprodukte mit Beleg referenzieren.",
    scopes: ["animal"],
    fields: [
      { key: "company", label: "Entsorgungsunternehmen", required: true },
      { key: "reference", label: "Belegnummer", required: true },
      { key: "collectedAt", label: "Abholung am", type: "date", required: true },
      { key: "weight", label: "Gewicht (kg)" },
      notes,
    ],
  },
  {
    id: "tier-fotos", title: "Fotografische Individualdokumentation", group: "tier", status: "B",
    legalBasis: "§ 13 Abs. 3 BArtSchV",
    purpose: "Individuelle Fotos mit Datum und Zuordnung zur Tierakte dokumentieren.",
    scopes: ["animal"],
    fields: [
      { key: "photoDate", label: "Aufnahme am", type: "date", required: true },
      { key: "photographer", label: "Fotografiert von" },
      { key: "photoReference", label: "Referenz / Dateiablage" },
      notes,
    ],
  },
  {
    id: "tier-abgabe", title: "Abgabe-, Rückgabe- oder Vermittlungsakte", group: "tier", status: "B/E",
    legalBasis: "§ 2 TierSchG; §§ 46/47 BNatSchG bei geschützten Tieren",
    purpose: "Empfänger, Datum, rechtliche Freigabe und übergebene Unterlagen festhalten.",
    scopes: ["animal", "case"],
    fields: [
      { key: "recipientName", label: "Empfänger:in / neue Halter:in", required: true },
      { key: "handoverAt", label: "Übergabe am", type: "date", required: true },
      { key: "legalRelease", label: "Rechtliche Freigabe / Grundlage", type: "textarea", required: true },
      { key: "documents", label: "Übergebene Unterlagen", type: "textarea" },
      notes,
    ],
  },

  // ── Behördenakte ───────────────────────────────────────────────────────
  {
    id: "beh-sicherstellung", title: "Sicherstellung", group: "behoerde", status: "B",
    legalBasis: "§ 16a TierSchG; §§ 94 ff. StPO; §§ 46/47 BNatSchG",
    purpose: "Sicherstellungs- oder Beschlagnahmeprotokoll mit Rechtsgrundlage, Zeugen und Übergabekette.",
    scopes: ["animal", "case"], fields: [], existing: "seizure",
  },
  {
    id: "beh-fundtier", title: "Fundtier", group: "behoerde", status: "B",
    legalBasis: "§§ 965 ff., 973, 976 BGB",
    purpose: "Fundmeldung, Verwahrung und Eigentümerermittlung dokumentieren.",
    scopes: ["animal", "case"], fields: [], existing: "found",
  },
  {
    id: "beh-fundanzeige", title: "Fundanzeige / Fundmeldung", group: "behoerde", status: "B",
    legalBasis: "§ 965 BGB; kommunales Fundrecht",
    purpose: "Fund gegenüber der zuständigen Fundbehörde melden und den Eingang referenzieren.",
    scopes: ["animal", "case"],
    fields: [
      { key: "authority", label: "Fundbehörde", required: true },
      { key: "reference", label: "Aktenzeichen / Fundnummer", required: true },
      { key: "reportedAt", label: "Gemeldet am", type: "date", required: true },
      { key: "foundAt", label: "Fundort" },
      { key: "finder", label: "Finder:in / Kontakt" },
      notes,
    ],
  },
  {
    id: "beh-unterbringung", title: "Behördliche Unterbringungsverfügung / -auftrag", group: "behoerde", status: "B",
    legalBasis: "§ 16a TierSchG; §§ 94 ff. StPO; § 47 BNatSchG",
    purpose: "Auftrag, Rechtsgrund, Dauer, Kosten und Verfügungsbefugnis der Unterbringung erfassen.",
    scopes: ["animal", "case"],
    fields: [
      issuer, reference, documentDate,
      { key: "legalBasis", label: "Rechtsgrund der Maßnahme", type: "textarea", required: true },
      { key: "validUntil", label: "Befristet bis", type: "date" },
      { key: "costBearer", label: "Kostenträger" },
      { key: "conditions", label: "Auflagen / Bedingungen", type: "textarea" },
    ],
  },
  {
    id: "beh-kostenuebernahme", title: "Kostenübernahme / Verwahrvereinbarung", group: "behoerde", status: "E",
    legalBasis: "Vertragsrecht; kommunale Fundtiervereinbarung",
    purpose: "Kostenträger, Abrechnungsweg und Verwahrbedingungen schriftlich festhalten.",
    scopes: ["animal", "case", "organization"],
    fields: [
      { key: "authority", label: "Behörde / Kostenträger", required: true },
      { key: "reference", label: "Vereinbarungs-/Aktenzeichen" },
      { key: "validFrom", label: "Gültig ab", type: "date" },
      { key: "validUntil", label: "Gültig bis", type: "date" },
      { key: "rate", label: "Tagessatz / Abrechnungsschlüssel" },
      { key: "billing", label: "Abrechnungsweg", type: "textarea" },
    ],
  },
  {
    id: "beh-freigabe", title: "Freigabe / Herausgabe des Tieres", group: "behoerde", status: "B",
    legalBasis: "Verfügung der zuständigen Stelle; §§ 46/47 BNatSchG",
    purpose: "Freigabe zur Rückgabe, Vermittlung oder Weitergabe mit Auflagen dokumentieren.",
    scopes: ["animal", "case"],
    fields: [
      issuer, reference, documentDate,
      { key: "recipient", label: "Empfangsberechtigte Person / Stelle", required: true },
      { key: "purpose", label: "Zweck der Freigabe", type: "select", options: ["Rückgabe an Eigentümer:in", "Vermittlung", "Weitergabe an Pflegestelle", "Freilassung", "Sonstiges"], required: true },
      { key: "conditions", label: "Auflagen", type: "textarea" },
    ],
  },
  {
    id: "beh-verfahrensende", title: "Abschluss- / Einstellungsmitteilung", group: "behoerde", status: "B",
    legalBasis: "Verfahrensrecht der führenden Stelle",
    purpose: "Ergebnis des Verfahrens und verbleibende Pflichten dokumentieren.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "result", label: "Ergebnis", type: "textarea", required: true }, { key: "remainingDuties", label: "Verbleibende Pflichten", type: "textarea" }],
  },
  {
    id: "beh-vermittlung", title: "Behördliche Ermächtigung zur Vermittlung", group: "behoerde", status: "B",
    legalBasis: "Verfügungsberechtigung der zuständigen Stelle",
    purpose: "Nachweis, dass die Einrichtung zur Weitergabe oder Vermittlung berechtigt ist.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "scope", label: "Umfang der Ermächtigung", type: "textarea", required: true }, validUntil],
  },
  {
    id: "beh-abrechnung", title: "Leistungsnachweis / Abrechnung Tierheim", group: "behoerde", status: "B/E",
    legalBasis: "Verwahr- und Kostenvereinbarung",
    purpose: "Erbrachte Leistungen und angefallene Kosten je Vorgang zusammenstellen.",
    scopes: ["case", "organization"],
    fields: [
      { key: "authority", label: "Empfänger / Kostenträger", required: true },
      { key: "period", label: "Leistungszeitraum", required: true },
      { key: "amount", label: "Betrag (EUR)" },
      { key: "reference", label: "Beleg-/Abrechnungsnummer" },
      notes,
    ],
  },
  {
    id: "beh-statusbericht", title: "Behörden-Statusbericht", group: "behoerde", status: "E",
    legalBasis: "Behördliche Auskunftsanforderung; Verwahrvereinbarung",
    purpose: "Versorgung, Unterbringung, Maßnahmen und Rückfragen für die zuständige Behörde zusammenstellen.",
    scopes: ["animal", "case"], fields: [], existing: "report",
  },

  // ── Artenschutz ────────────────────────────────────────────────────────
  {
    id: "art-bestandsanzeige", title: "Artenschutzrechtliche Bestandsanzeige", group: "artenschutz", status: "B",
    legalBasis: "§ 7 Abs. 2 BArtSchV",
    purpose: "Bestand erfasster Arten mit Art, Zahl, Herkunft, Standort und Kennzeichen melden.",
    scopes: ["organization", "case", "animal"],
    fields: [
      issuer, reference, documentDate,
      { key: "stockLocation", label: "Standort / Anlage" },
      { key: "purpose", label: "Verwendungszweck" },
      { key: "markers", label: "Kennzeichen / Markierungen", type: "textarea" },
      { key: "changes", label: "Zugänge / Abgänge im Meldezeitraum", type: "textarea" },
    ],
    retention: "Nachweis dauerhaft zur Tier- und Betriebsakte.",
  },
  {
    id: "art-zugang", title: "Zugangsmeldung geschütztes Tier", group: "artenschutz", status: "B",
    legalBasis: "§ 7 Abs. 2 BArtSchV",
    purpose: "Zugang eines erfassten Tieres unverzüglich und schriftlich melden.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "origin", label: "Herkunft" }, markerType, markerId, { key: "stockLocation", label: "Standort" }, notes],
  },
  {
    id: "art-abgang", title: "Abgangsmeldung geschütztes Tier", group: "artenschutz", status: "B",
    legalBasis: "§ 7 Abs. 2 BArtSchV",
    purpose: "Abgang mit Empfänger, Datum und verbleibendem Nachweis melden.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "recipient", label: "Empfänger:in" }, { key: "handoverAt", label: "Abgang am", type: "date" }, markerType, markerId, notes],
  },
  {
    id: "art-kennzeichnung", title: "Mitteilung über Kennzeichnung", group: "artenschutz", status: "B",
    legalBasis: "§ 7 Abs. 2 BArtSchV; §§ 12, 13 BArtSchV",
    purpose: "Kennzeichnung eines erfassten Tieres der zuständigen Stelle mitteilen.",
    scopes: ["animal"],
    fields: [issuer, reference, documentDate, markerType, markerId, { key: "markerDate", label: "Kennzeichnung am", type: "date" }],
  },
  {
    id: "art-standort", title: "Meldung Standortverlegung", group: "artenschutz", status: "B",
    legalBasis: "§ 7 Abs. 2 BArtSchV",
    purpose: "Verlegung eines erfassten Tieres mit altem und neuem Standort melden.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "from", label: "Bisheriger Standort", required: true }, { key: "to", label: "Neuer Standort", required: true }, { key: "reason", label: "Anlass" }],
  },
  {
    id: "art-cites-uebergabe", title: "CITES-Übergabe", group: "artenschutz", status: "B",
    legalBasis: "VO (EG) Nr. 338/97; VO (EG) Nr. 865/2006",
    purpose: "Vorhandene Herkunftsnachweise und Übergabe festhalten. Erstellt keine amtliche Bescheinigung.",
    scopes: ["animal", "case"], fields: [], existing: "cites",
  },
  {
    id: "art-einfuhr", title: "Einfuhr-/Ausfuhrgenehmigung CITES", group: "artenschutz", status: "B",
    legalBasis: "VO (EG) Nr. 338/97; VO (EG) Nr. 865/2006",
    purpose: "Vorliegende CITES-Genehmigung mit Richtung, Art und Referenz dokumentieren.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "direction", label: "Richtung", type: "select", options: ["Einfuhr", "Ausfuhr", "Wiederausfuhr"], required: true }, { key: "species", label: "Art / Anzahl" }, validUntil, evidenceStatus],
  },
  {
    id: "art-vermarktung", title: "EU-Vermarktungsbescheinigung", group: "artenschutz", status: "B",
    legalBasis: "Art. 8 Abs. 3 VO (EG) Nr. 338/97",
    purpose: "Vermarktungsbescheinigung für Anhang-A-Tiere mit Referenz und Umfang erfassen.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "buyer", label: "Erwerber:in / Empfänger:in" }, { key: "commercialUse", label: "Kommerzielle Handlung", type: "textarea" }, evidenceStatus],
  },
  {
    id: "art-ausnahme", title: "Artenschutzrechtliche Ausnahmegenehmigung", group: "artenschutz", status: "B",
    legalBasis: "§ 45 BNatSchG",
    purpose: "Ausnahme mit Zweck, Auflagen und Gültigkeit erfassen.",
    scopes: ["animal", "case", "organization"],
    fields: [issuer, reference, documentDate, { key: "purpose", label: "Zweck / Umfang", type: "textarea", required: true }, validUntil, { key: "conditions", label: "Auflagen", type: "textarea" }],
  },
  {
    id: "art-beschlagnahme", title: "Beschlagnahme- / Einziehungsentscheidung", group: "artenschutz", status: "B",
    legalBasis: "§ 47 BNatSchG",
    purpose: "Artenschutzrechtliche Beschlagnahme oder Einziehung und ihre Folgen festhalten.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "measure", label: "Art der Maßnahme", type: "select", options: ["Beschlagnahme", "Einziehung", "Sicherstellung"], required: true }, { key: "legalStatus", label: "Verfügungsstatus danach", type: "textarea" }, notes],
  },
  {
    id: "art-invasiv", title: "Nachweis Haltung invasiver Arten", group: "artenschutz", status: "B",
    legalBasis: "§§ 40b, 40c BNatSchG; VO (EU) Nr. 1143/2014",
    purpose: "Rechtmäßige Haltung, Ausnahme oder Ex-situ-Erhaltung invasiver Arten nachweisen.",
    scopes: ["animal", "case"],
    fields: [
      issuer, reference, documentDate,
      { key: "legalBasis", label: "Anwendbarer Tatbestand", type: "select", options: ["Bestandsschutz / Übergangstatbestand", "Behördliche Unterbringungsanordnung", "Ex-situ-Erhaltung", "Sonstige Ausnahme"], required: true },
      validUntil,
      { key: "containment", label: "Ausbruchsicherung / Vermehrungsverhinderung", type: "textarea" },
      evidenceStatus,
    ],
  },
  {
    id: "art-invasiv-uebergabe", title: "Verbringungs- / Übergabefreigabe invasive Art", group: "artenschutz", status: "B",
    legalBasis: "§§ 40b ff. BNatSchG; VO (EU) Nr. 1143/2014",
    purpose: "Behördlich erlaubte Endunterbringung oder Verbringung dokumentieren.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "recipient", label: "Empfänger / Endunterbringung", required: true }, { key: "purpose", label: "Zulässiger Zweck", type: "textarea" }, evidenceStatus],
  },

  // ── Abgabe & Vermittlung ───────────────────────────────────────────────
  {
    id: "abgabe-adoption", title: "Adoption", group: "abgabe", status: "B/E",
    legalBasis: "§ 2 TierSchG; §§ 46/47 BNatSchG bei geschützten Tieren",
    purpose: "Vermittlungsvertrag mit Eignungsprüfung, Halterpflichten und Nachweisen.",
    scopes: ["animal"], fields: [], existing: "adoption",
  },
  {
    id: "abgabe-uebernahme", title: "Übernahmeprotokoll des neuen Halters", group: "abgabe", status: "E",
    legalBasis: "Nachweis des Gewahrsamswechsels",
    purpose: "Zustand, Identität und übergebene Unterlagen bei der Übernahme bestätigen.",
    scopes: ["animal", "case"],
    fields: [
      { key: "recipientName", label: "Neue Halter:in", required: true },
      { key: "handoverAt", label: "Übernahme am", type: "date", required: true },
      { key: "condition", label: "Zustand bei Übergabe", type: "textarea" },
      { key: "documents", label: "Übergebene Unterlagen", type: "textarea" },
      markerType, markerId,
    ],
  },
  {
    id: "abgabe-haltung", title: "Haltungs- und Pflegeinformationen", group: "abgabe", status: "B/E",
    legalBasis: "§ 2 TierSchG; artspezifische Auflagen",
    purpose: "Schriftliche Pflege-, Klima-, Fütterungs- und Sicherheitshinweise für die neue Haltung.",
    scopes: ["animal", "case"],
    fields: [
      { key: "recipientName", label: "Empfänger:in", required: true },
      { key: "care", label: "Pflege und Fütterung", type: "textarea", required: true },
      { key: "housing", label: "Haltung, Klima und Sicherung", type: "textarea", required: true },
      { key: "vet", label: "Tierärztliche Anbindung / Notfallkontakt" },
    ],
  },
  {
    id: "abgabe-nachkontrolle", title: "Nachkontrollvereinbarung", group: "abgabe", status: "E",
    legalBasis: "Tierheimvertrag; freiwillige Vereinbarung",
    purpose: "Nachkontrolle nach Vermittlung mit Termin und Ansprechpartner festhalten.",
    scopes: ["animal"],
    fields: [
      { key: "recipientName", label: "Halter:in", required: true },
      { key: "dueAt", label: "Nachkontrolle am", type: "date", required: true },
      { key: "contact", label: "Ansprechpartner:in" },
      notes,
    ],
  },

  // ── Nachweis & Kontrolle ───────────────────────────────────────────────
  {
    id: "nachw-transport", title: "Transportpapiere / Übergabeprotokoll", group: "nachweis", status: "B/E",
    legalBasis: "Art. 4 VO (EG) Nr. 1/2005; tierschutzrechtliche Anforderungen",
    purpose: "Herkunft, Ziel, Zeitraum, Transportmittel, Zustand und Übergabe eines Transportes dokumentieren.",
    scopes: ["animal", "case"],
    fields: [
      { key: "from", label: "Von", required: true },
      { key: "to", label: "Nach", required: true },
      { key: "startAt", label: "Abfahrt", type: "datetime-local" },
      { key: "endAt", label: "Ankunft", type: "datetime-local" },
      { key: "transporter", label: "Transporteur:in / Fahrzeug" },
      { key: "condition", label: "Zustand bei Ankunft", type: "textarea" },
      { key: "receiver", label: "Übernommen von" },
    ],
  },
  {
    id: "nachw-gesundheit", title: "Tiergesundheitsrechtliche Verbringungsdokumente", group: "nachweis", status: "B",
    legalBasis: "VO (EU) 2016/429; VO (EU) 2020/688; TRACES",
    purpose: "Gesundheitsbescheinigungen und Verbringungsnachweise referenzieren.",
    scopes: ["animal", "case"],
    fields: [issuer, reference, documentDate, { key: "destination", label: "Bestimmungsort" }, validUntil, evidenceStatus, notes],
  },
  {
    id: "nachw-reinigung", title: "Reinigungs- und Desinfektionsnachweis", group: "nachweis", status: "B/E",
    legalBasis: "Betriebliches Hygienekonzept; Biosicherheitsauflagen",
    purpose: "Reinigung und Desinfektion von Anlagen mit Mittel, Zeitpunkt und Person dokumentieren.",
    scopes: ["organization", "case"],
    fields: [
      { key: "area", label: "Bereich / Anlage", required: true },
      { key: "performedAt", label: "Durchgeführt am", type: "datetime-local", required: true },
      { key: "agent", label: "Mittel / Konzentration" },
      { key: "performedBy", label: "Durchgeführt von" },
      { key: "nextAt", label: "Nächste Reinigung", type: "date" },
    ],
  },
  {
    id: "nachw-unterweisung", title: "Unterweisungsnachweis Arbeitsschutz", group: "nachweis", status: "B",
    legalBasis: "§ 14 BioStoffV; §§ 5, 6 ArbSchG",
    purpose: "Unterweisung zu Biostoffen, Gefahrstoffen oder gefährlichen Tätigkeiten belegen.",
    scopes: ["organization"],
    fields: [
      { key: "topic", label: "Thema", required: true },
      { key: "instructor", label: "Unterweisende Person" },
      { key: "performedAt", label: "Unterwiesen am", type: "date", required: true },
      { key: "participants", label: "Teilnehmende", type: "textarea", required: true },
      { key: "reference", label: "Referenz / Version" },
    ],
  },
  {
    id: "nachw-notfall", title: "Notfallplan Gefahrtiere / Alarmierungskette", group: "nachweis", status: "B/E",
    legalBasis: "Betriebliche Verkehrssicherung; Arbeitsschutz; Auflagen",
    purpose: "Notfallkontakte, Antiserum-Informationen und Rettungskette für Gefahr- und Gifttiere festhalten.",
    scopes: ["organization", "case"],
    fields: [
      { key: "version", label: "Planversion", required: true },
      { key: "updatedAt", label: "Stand", type: "date", required: true },
      { key: "contacts", label: "Alarmierungs- und Rettungskette", type: "textarea", required: true },
      { key: "antidote", label: "Gift- / Antiserum-Informationen", type: "textarea" },
      { key: "reviewAt", label: "Nächste Prüfung", type: "date" },
    ],
  },
  {
    id: "nachw-unfall", title: "Unfall- und Expositionsdokumentation", group: "nachweis", status: "B",
    legalBasis: "Arbeitsschutzrecht; betriebliche Dokumentation",
    purpose: "Biss, Stich, Vergiftung oder Exposition mit Sofortmaßnahmen und Meldung dokumentieren.",
    scopes: ["organization"],
    fields: [
      { key: "eventAt", label: "Ereignis am", type: "datetime-local", required: true },
      { key: "person", label: "Betroffene Person", required: true },
      { key: "event", label: "Hergang / Exposition", type: "textarea", required: true },
      { key: "measures", label: "Sofortmaßnahmen / Behandlung", type: "textarea" },
      { key: "reportedTo", label: "Gemeldet an" },
    ],
  },
  {
    id: "nachw-gefahrstoff", title: "Gefahrstoff- / Biostoffverzeichnis", group: "nachweis", status: "B",
    legalBasis: "Gefahrstoffverordnung; BioStoffV",
    purpose: "Stoffe, Gefahren, Schutzmaßnahmen und Verantwortliche verzeichnen.",
    scopes: ["organization"],
    fields: [
      { key: "substance", label: "Stoff / Biostoff", required: true },
      { key: "area", label: "Arbeitsbereich" },
      { key: "hazard", label: "Gefährdung", type: "textarea" },
      { key: "measures", label: "Schutzmaßnahmen", type: "textarea" },
      { key: "updatedAt", label: "Stand", type: "date" },
    ],
  },

  // ── Betriebsakte ───────────────────────────────────────────────────────
  {
    id: "betrieb-erlaubnis", title: "§ 11 TierSchG – Erlaubnis und Nebenbestimmungen", group: "betrieb", status: "P",
    legalBasis: "§ 11 Abs. 1 Satz 1 Nr. 3 TierSchG",
    purpose: "Erlaubnis, Umfang, Auflagen und Gültigkeit der Tierhaltung dokumentieren.",
    scopes: ["organization"],
    fields: [
      issuer, reference, documentDate,
      { key: "coveredSpecies", label: "Abgedeckte Tierarten / Gruppen", type: "textarea" },
      { key: "coveredSites", label: "Abgedeckte Einrichtungen / Standorte", type: "textarea" },
      validUntil,
      { key: "conditions", label: "Nebenbestimmungen", type: "textarea" },
    ],
  },
  {
    id: "betrieb-sachkunde", title: "Sachkundenachweis verantwortlicher Personen", group: "betrieb", status: "B",
    legalBasis: "§ 2 TierSchG; § 11 TierSchG",
    purpose: "Sachkunde für die verantwortlichen Personen und Exotenarten nachweisen.",
    scopes: ["organization"],
    fields: [
      { key: "person", label: "Person", required: true },
      { key: "qualification", label: "Qualifikation / Prüfung", required: true },
      issuer, reference, validUntil,
    ],
  },
  {
    id: "betrieb-beschreibung", title: "Betriebsbeschreibung, Tierarten und Kapazitäten", group: "betrieb", status: "B",
    legalBasis: "Erlaubnisverfahren; Genehmigungsauflagen",
    purpose: "Tätigkeiten, Tierarten, Kapazitäten und Verantwortliche der Einrichtung beschreiben.",
    scopes: ["organization"],
    fields: [
      { key: "version", label: "Version", required: true },
      { key: "updatedAt", label: "Stand", type: "date", required: true },
      { key: "species", label: "Tierarten / Gruppen", type: "textarea" },
      { key: "capacity", label: "Kapazitäten", type: "textarea" },
      { key: "responsible", label: "Verantwortliche Personen", type: "textarea" },
    ],
  },
  {
    id: "betrieb-haltungskonzept", title: "Artbezogenes Haltungskonzept", group: "betrieb", status: "B/E",
    legalBasis: "§ 2 TierSchG; Erlaubnisauflagen",
    purpose: "Haltung, Klima, Ernährung, Sicherheit und Notfallvorsorge je Art festlegen.",
    scopes: ["organization", "animal"],
    fields: [
      { key: "species", label: "Art / Artengruppe", required: true },
      { key: "housing", label: "Haltung und Klima", type: "textarea", required: true },
      { key: "feeding", label: "Ernährung", type: "textarea" },
      { key: "safety", label: "Sicherheit / Notfallvorsorge", type: "textarea" },
      { key: "version", label: "Version" },
    ],
  },
  {
    id: "betrieb-quarantaene", title: "Quarantäne- und Hygienekonzept", group: "betrieb", status: "B",
    legalBasis: "Tiergesundheitsrecht; Betriebsgenehmigung; Arbeitsschutz",
    purpose: "Isolation, Reinigung, Schutzkleidung und Zutrittsregeln der Einrichtung festhalten.",
    scopes: ["organization"],
    fields: [
      { key: "version", label: "Version", required: true },
      { key: "updatedAt", label: "Stand", type: "date", required: true },
      { key: "isolation", label: "Isolationsregeln", type: "textarea" },
      { key: "hygiene", label: "Reinigung und Desinfektion", type: "textarea" },
      { key: "access", label: "Zutritt und Schutzkleidung", type: "textarea" },
    ],
  },
  {
    id: "betrieb-biosicherheit", title: "Tierseuchen-Biosicherheitskonzept", group: "betrieb", status: "B",
    legalBasis: "VO (EU) 2016/429; behördliche Vorgaben",
    purpose: "Biosicherheitsmaßnahmen, Zukauf, Quarantäne und Meldepflichten beschreiben.",
    scopes: ["organization"],
    fields: [
      { key: "version", label: "Version", required: true },
      { key: "updatedAt", label: "Stand", type: "date", required: true },
      { key: "measures", label: "Maßnahmen", type: "textarea", required: true },
      { key: "reporting", label: "Meldewege bei Verdacht", type: "textarea" },
    ],
  },
  {
    id: "betrieb-tierarzt", title: "Tierärztliche Betreuung / Betreuungsvertrag", group: "betrieb", status: "B/E",
    legalBasis: "Tiergesundheitsrecht; Erlaubnisauflagen",
    purpose: "Betreuende Tierarztpraxis, Erreichbarkeit und Vertrag referenzieren.",
    scopes: ["organization"],
    fields: [
      { key: "vet", label: "Tierarztpraxis", required: true },
      { key: "contact", label: "Kontakt / Notfallnummer" },
      { key: "reference", label: "Vertragsreferenz" },
      { key: "validFrom", label: "Gültig ab", type: "date" },
      validUntil,
    ],
  },
  {
    id: "betrieb-registrierung", title: "Betriebsregistrierung Tiergesundheitsrecht", group: "betrieb", status: "B",
    legalBasis: "Art. 84 VO (EU) 2016/429",
    purpose: "Betriebsnummer und Registrierung nach Tiergesundheitsrecht erfassen.",
    scopes: ["organization"],
    fields: [issuer, reference, documentDate, { key: "holdingNumber", label: "Betriebsnummer" }, notes],
  },
  {
    id: "betrieb-gefaehrdung", title: "Gefährdungsbeurteilung Beschäftigte", group: "betrieb", status: "P/B",
    legalBasis: "§§ 5, 6 ArbSchG; § 14 BioStoffV",
    purpose: "Gefährdungen durch Tiere, Biostoffe und Tätigkeiten bewerten und Maßnahmen festlegen.",
    scopes: ["organization"],
    fields: [
      { key: "area", label: "Arbeitsbereich", required: true },
      { key: "assessor", label: "Erstellt von" },
      { key: "updatedAt", label: "Stand", type: "date", required: true },
      { key: "hazards", label: "Gefährdungen", type: "textarea" },
      { key: "measures", label: "Schutzmaßnahmen", type: "textarea" },
      { key: "reviewAt", label: "Nächste Prüfung", type: "date" },
    ],
  },
  {
    id: "betrieb-biostoff", title: "Betriebsanweisung Biostoffe / Unterweisung", group: "betrieb", status: "B",
    legalBasis: "§§ 7, 14 BioStoffV",
    purpose: "Betriebsanweisung und dokumentierte Unterweisung für Tätigkeiten mit Biostoffen.",
    scopes: ["organization"],
    fields: [
      { key: "area", label: "Arbeitsbereich", required: true },
      { key: "instruction", label: "Inhalt der Betriebsanweisung", type: "textarea", required: true },
      { key: "instructor", label: "Unterwiesen von" },
      { key: "performedAt", label: "Unterweisung am", type: "date" },
      { key: "participants", label: "Teilnehmende", type: "textarea" },
    ],
  },
  {
    id: "betrieb-kontrolle", title: "Behördenkontrolle / Mängelbeseitigung", group: "betrieb", status: "B/E",
    legalBasis: "§§ 16, 16a TierSchG; konkrete Verfügung",
    purpose: "Kontrollergebnis, Fristen und Nachweis der Mängelbeseitigung dokumentieren.",
    scopes: ["organization"],
    fields: [
      issuer, documentDate,
      { key: "findings", label: "Feststellungen", type: "textarea", required: true },
      { key: "measures", label: "Angeordnete Maßnahmen / Fristen", type: "textarea" },
      { key: "completedAt", label: "Mängel beseitigt am", type: "date" },
      { key: "evidence", label: "Nachweis / Referenz" },
    ],
  },
  {
    id: "betrieb-notfall", title: "Gefahrtier-Notfall-, Flucht- und Evakuierungsplan", group: "betrieb", status: "B/E",
    legalBasis: "Verkehrssicherungspflichten; Arbeitsschutz; Auflagen",
    purpose: "Flucht, Entweichen, Evakuierung und Alarmierung für Gefahr- und Gifttiere regeln.",
    scopes: ["organization"],
    fields: [
      { key: "version", label: "Version", required: true },
      { key: "updatedAt", label: "Stand", type: "date", required: true },
      { key: "scenarios", label: "Szenarien und Maßnahmen", type: "textarea" },
      { key: "contacts", label: "Alarmierungskette", type: "textarea" },
      { key: "reviewAt", label: "Nächste Prüfung", type: "date" },
    ],
  },
  {
    id: "betrieb-versicherung", title: "Versicherungs- und Haftpflichtnachweis", group: "betrieb", status: "B/E",
    legalBasis: "Vertragsrecht; Auflagen",
    purpose: "Versicherungsschutz, Deckungssumme und Gültigkeit nachweisen.",
    scopes: ["organization"],
    fields: [
      { key: "insurer", label: "Versicherer", required: true },
      { key: "policy", label: "Police / Vertragsnummer", required: true },
      { key: "cover", label: "Deckungssumme" },
      { key: "validFrom", label: "Gültig ab", type: "date" },
      validUntil,
    ],
  },
  {
    id: "betrieb-genehmigung-gefahr", title: "Genehmigung Gefahr- / Gifttierhaltung", group: "betrieb", status: "B",
    legalBasis: "Landes- und kommunales Gefahrenabwehrrecht",
    purpose: "Erlaubnis oder Anzeige für Gefahr- und Gifttiere mit Auflagen erfassen.",
    scopes: ["organization"],
    fields: [issuer, reference, documentDate, { key: "species", label: "Arten / Umfang", type: "textarea", required: true }, validUntil, { key: "conditions", label: "Auflagen", type: "textarea" }],
  },
  {
    id: "betrieb-gehege", title: "Zoo- / Tiergehege-Anzeige oder -Genehmigung", group: "betrieb", status: "B",
    legalBasis: "§§ 42, 43 BNatSchG",
    purpose: "Anzeige oder Genehmigung für Tiergehege und Zootätigkeit dokumentieren.",
    scopes: ["organization"],
    fields: [issuer, reference, documentDate, { key: "scope", label: "Umfang / Standort", type: "textarea" }, validUntil],
  },
  {
    id: "betrieb-aenderung", title: "Änderungsanzeige Betrieb / Tierarten / Kapazitäten", group: "betrieb", status: "B",
    legalBasis: "Erlaubnisrecht; Genehmigungsauflagen",
    purpose: "Wesentliche Änderung der Tierarten, Kapazitäten oder Einrichtungen anzeigen.",
    scopes: ["organization"],
    fields: [
      issuer, documentDate,
      { key: "change", label: "Art der Änderung", type: "textarea", required: true },
      { key: "plannedFrom", label: "Geplant ab", type: "date" },
      { key: "status", label: "Status", type: "select", options: ["Angezeigt", "Genehmigt", "Offen", "Abgelehnt"] },
    ],
  },
  {
    id: "betrieb-erlaubnis-antrag", title: "Antrag auf Tierheimerlaubnis § 11 TierSchG", group: "betrieb", status: "P",
    legalBasis: "§ 11 Abs. 1 Satz 1 Nr. 3 TierSchG",
    purpose: "Erlaubnisantrag mit Tätigkeiten, Tierarten, Standorten und verantwortlichen Personen vorbereiten.",
    scopes: ["organization"],
    fields: [issuer, reference, documentDate, { key: "activities", label: "Tätigkeiten / Umfang", type: "textarea", required: true }, { key: "species", label: "Tierarten / Gruppen", type: "textarea" }, { key: "sites", label: "Standorte", type: "textarea" }, { key: "responsible", label: "Verantwortliche Personen", type: "textarea" }],
  },
  {
    id: "betrieb-zuverlaessigkeit", title: "Nachweis persönliche Zuverlässigkeit / Führungszeugnis", group: "betrieb", status: "B",
    legalBasis: "Erlaubnisverfahren; behördliche Anforderungen",
    purpose: "Vorliegenden Zuverlässigkeitsnachweis mit Stelle, Datum und Referenz dokumentieren. Keine eigene Prüfung.",
    scopes: ["organization"],
    fields: [{ key: "person", label: "Person", required: true }, { key: "kind", label: "Nachweisart", type: "select", options: ["Führungszeugnis", "Auskunft Gewerbezentralregister", "Behördliche Erklärung", "Sonstiger Nachweis"] }, reference, documentDate, validUntil, evidenceStatus],
  },
  {
    id: "betrieb-plaene", title: "Grundrisse, Gehegepläne und Sicherheitskonzept", group: "betrieb", status: "B",
    legalBasis: "Erlaubnisverfahren; Bau- und Sicherheitsrecht",
    purpose: "Aktuellen Planstand, Gehegezuordnung, Sicherung und Notfallwege referenzieren.",
    scopes: ["organization"],
    fields: [{ key: "version", label: "Planversion", required: true }, { key: "updatedAt", label: "Stand", type: "date", required: true }, { key: "sites", label: "Standorte / Anlagen", type: "textarea" }, { key: "safety", label: "Sicherheits- und Fluchtwegekonzept", type: "textarea" }, reference],
  },
  {
    id: "betrieb-verantwortliche", title: "Benennung verantwortlicher Personen und Stellvertretungen", group: "betrieb", status: "B",
    legalBasis: "Erlaubnisbescheid; betriebliche Anforderungen",
    purpose: "Verantwortliche Personen, Stellvertretungen und Zuständigkeiten nachvollziehbar benennen.",
    scopes: ["organization"],
    fields: [{ key: "person", label: "Verantwortliche Person", required: true }, { key: "role", label: "Funktion / Zuständigkeit", required: true }, { key: "deputy", label: "Stellvertretung" }, { key: "validFrom", label: "Gültig ab", type: "date" }, { key: "contact", label: "Erreichbarkeit" }],
  },
  {
    id: "betrieb-bau", title: "Bau- und Nutzungsänderungsgenehmigung", group: "betrieb", status: "B",
    legalBasis: "Landesbauordnung; örtliches Baurecht",
    purpose: "Bau- oder Nutzungsänderung mit Behörde, Aktenzeichen und Auflagen erfassen.",
    scopes: ["organization"],
    fields: [issuer, reference, documentDate, { key: "scope", label: "Umfang der Maßnahme", type: "textarea", required: true }, validUntil, { key: "conditions", label: "Auflagen / Bedingungen", type: "textarea" }],
  },
  {
    id: "betrieb-zusatzaufzeichnungen", title: "Zusätzliche tierart- oder betriebsbezogene Aufzeichnungen", group: "betrieb", status: "B",
    legalBasis: "VO (EU) 2019/2035, insbesondere Art. 22 ff.",
    purpose: "Weitere behördlich geforderte Aufzeichnungen mit Art, Zeitraum und Aufbewahrung dokumentieren.",
    scopes: ["organization", "animal"],
    fields: [{ key: "species", label: "Tierart / Betriebsbereich", required: true }, { key: "records", label: "Art der Aufzeichnung", type: "textarea", required: true }, { key: "period", label: "Zeitraum" }, { key: "retention", label: "Aufbewahrungsfrist" }, notes],
  },
  {
    id: "betrieb-hunde-katzen", title: "Aufzeichnungen zugelassenes Tierheim Hunde/Katzen/Frettchen", group: "betrieb", status: "B",
    legalBasis: "Art. 29 VO (EU) 2019/2035",
    purpose: "Aufzeichnungen für zugelassene Tierheime nur dann nutzen, wenn diese Kategorie tatsächlich einschlägig ist.",
    scopes: ["organization"],
    fields: [reference, { key: "period", label: "Zeitraum", required: true }, { key: "animals", label: "Tiere / Kennzeichen", type: "textarea" }, { key: "records", label: "Aufzeichnungsinhalt", type: "textarea" }, notes],
  },
  {
    id: "betrieb-zulassung-grenzueberschreitend", title: "Amtliche Zulassung grenzüberschreitende Verbringungen", group: "betrieb", status: "B",
    legalBasis: "Art. 9 VO (EU) 2019/2035",
    purpose: "Vorliegende Zulassung für grenzüberschreitende Verbringungen referenzieren.",
    scopes: ["organization"], fields: [issuer, reference, documentDate, validUntil, { key: "scope", label: "Umfang der Zulassung", type: "textarea" }],
  },
  {
    id: "betrieb-quarantaene-zulassung", title: "Nachweis zugelassener Quarantänebetrieb", group: "betrieb", status: "B",
    legalBasis: "VO (EU) 2019/2035; Zulassungsbedingungen",
    purpose: "Zulassung und Bedingungen eines Quarantänebetriebs dokumentieren.",
    scopes: ["organization"], fields: [issuer, reference, documentDate, validUntil, { key: "conditions", label: "Zulassungsbedingungen", type: "textarea" }],
  },
  {
    id: "betrieb-quarantaene-entlassung", title: "Entlassung aus amtlich angeordneter Quarantäne", group: "betrieb", status: "B",
    legalBasis: "Behördliche Entscheidung; Seuchenrecht",
    purpose: "Behördliche Entlassung mit Datum, Bedingungen und zuständiger Stelle festhalten.",
    scopes: ["organization", "animal", "case"], fields: [issuer, reference, documentDate, { key: "conditions", label: "Bedingungen / Auflagen", type: "textarea" }, notes],
  },
  {
    id: "betrieb-gefluegel-register", title: "Bestandsregister erfasstes Geflügel", group: "betrieb", status: "B",
    legalBasis: "ViehVerkV; Geflügelpest-Verordnung",
    purpose: "Bestand und Bewegungen erfassten Geflügels nur bei tatsächlich einschlägiger Tierhaltung dokumentieren.",
    scopes: ["organization"], fields: [{ key: "species", label: "Geflügelart / Bestand", required: true }, { key: "period", label: "Meldezeitraum", required: true }, { key: "opening", label: "Anfangsbestand" }, { key: "changes", label: "Zugänge / Abgänge", type: "textarea" }, { key: "closing", label: "Endbestand" }],
  },
  {
    id: "betrieb-datenschutz", title: "Datenschutzhinweise und Verarbeitungsverzeichnis", group: "betrieb", status: "B",
    legalBasis: "DSGVO / BDSG",
    purpose: "Verarbeitungszwecke, Empfänger, Löschfristen und Rechtsgrundlagen der Tier- und Personendaten beschreiben.",
    scopes: ["organization"],
    fields: [{ key: "version", label: "Version", required: true }, { key: "updatedAt", label: "Stand", type: "date", required: true }, { key: "purposes", label: "Verarbeitungszwecke", type: "textarea" }, { key: "recipients", label: "Empfänger / Auftragsverarbeiter", type: "textarea" }, { key: "deletion", label: "Lösch- und Aufbewahrungsfristen", type: "textarea" }],
  },
  {
    id: "betrieb-verein", title: "Vereinsregister, Satzung und Buchführung", group: "betrieb", status: "E",
    legalBasis: "Vereins- und Steuerrecht",
    purpose: "Vereinsrechtliche und steuerliche Unterlagen mit Register, Beschluss und Aufbewahrung referenzieren.",
    scopes: ["organization"], fields: [{ key: "register", label: "Register / Gericht", required: true }, reference, documentDate, { key: "records", label: "Unterlagen und Aufbewahrung", type: "textarea" }],
  },
  {
    id: "betrieb-brandschutz", title: "Brandschutz- und Fluchtwegkonzept", group: "betrieb", status: "B",
    legalBasis: "Bau- und Brandschutzrecht; Arbeitsschutz",
    purpose: "Fluchtwege, Sammelplätze, Alarmierung und Evakuierung der Einrichtung dokumentieren.",
    scopes: ["organization"], fields: [{ key: "version", label: "Version", required: true }, { key: "updatedAt", label: "Stand", type: "date", required: true }, { key: "measures", label: "Fluchtwege und Sammelplätze", type: "textarea" }, { key: "reviewAt", label: "Nächste Prüfung", type: "date" }],
  },
  {
    id: "tier-aufnahmeprotokoll", title: "Aufnahmeprotokoll", group: "tier", status: "B/E",
    legalBasis: "§ 2 TierSchG; betriebliche Nachweisführung",
    purpose: "Datum, Uhrzeit, Herkunft, Zustand, Fundort und übergebende Person bei Aufnahme festhalten.",
    scopes: ["animal", "case"],
    fields: [{ key: "receivedAt", label: "Aufnahme am", type: "datetime-local", required: true }, { key: "origin", label: "Herkunft / Fundort" }, { key: "condition", label: "Zustand bei Aufnahme", type: "textarea" }, { key: "handover", label: "Übergebende Person / Stelle" }, notes],
  },
  {
    id: "tier-labor", title: "Behandlungsakte mit Laborbefunden", group: "tier", status: "B/E",
    legalBasis: "Veterinärmedizinische Dokumentation; konkrete Anordnung",
    purpose: "Diagnose, Therapie und vorhandene Laborbefunde mit Referenz zusammenführen. Keine Befunde erfinden.",
    scopes: ["animal", "case"],
    fields: [{ key: "vet", label: "Behandelnde:r Tierärzt:in", required: true }, { key: "diagnosis", label: "Diagnose / Verdacht", type: "textarea", required: true }, { key: "labReference", label: "Labor / Befundnummer" }, { key: "findings", label: "Befunde", type: "textarea" }, { key: "therapy", label: "Therapie", type: "textarea" }],
  },
  {
    id: "tier-arzneimittel", title: "Tierärztliche Arzneimittelanweisung / Verschreibung", group: "tier", status: "B",
    legalBasis: "VO (EU) 2019/6; TAMG",
    purpose: "Vorliegende Verschreibung oder Anweisung mit Präparat, Dosierung und Anwendungszeitraum dokumentieren.",
    scopes: ["animal"], fields: [{ key: "vet", label: "Verschreibende:r Tierärzt:in", required: true }, { key: "medication", label: "Arzneimittel", required: true }, { key: "dosage", label: "Dosierung / Anwendung" }, { key: "period", label: "Anwendungszeitraum" }, reference],
  },
  {
    id: "tier-fuetterung", title: "Fütterungs- und Haltungsprotokoll", group: "tier", status: "B/E",
    legalBasis: "§ 2 TierSchG; betriebliche Dokumentation",
    purpose: "Futteraufnahme, Temperatur, Feuchte und UV-Versorgung über einen Zeitraum festhalten.",
    scopes: ["animal"], fields: [{ key: "date", label: "Datum", type: "date", required: true }, { key: "feeding", label: "Fütterung / Aufnahme", type: "textarea" }, { key: "climate", label: "Temperatur / Feuchte" }, { key: "uv", label: "UV-Versorgung" }, notes],
  },
  {
    id: "tier-sektion", title: "Sektionsbericht / pathologischer Befund", group: "tier", status: "B/E",
    legalBasis: "Veterinärmedizinische Dokumentation; konkrete Anordnung",
    purpose: "Vorliegenden Sektions- oder Pathologiebefund mit Stelle und Datum referenzieren.",
    scopes: ["animal"], fields: [{ key: "vet", label: "Untersuchende Stelle", required: true }, { key: "examDate", label: "Untersuchung am", type: "date", required: true }, { key: "findings", label: "Befund", type: "textarea", required: true }, { key: "cause", label: "Todesursache / Bewertung", type: "textarea" }, reference],
  },
  {
    id: "tier-op-bericht", title: "Operations- und Untersuchungsbericht", group: "tier", status: "B/E",
    legalBasis: "Veterinärmedizinische Dokumentation",
    purpose: "Durchgeführte Untersuchung oder Operation mit Befund und Nachsorge dokumentieren.",
    scopes: ["animal"], fields: [{ key: "vet", label: "Durchführende:r Tierärzt:in", required: true }, { key: "examDate", label: "Datum", type: "date", required: true }, { key: "procedure", label: "Untersuchung / Operation", type: "textarea", required: true }, { key: "findings", label: "Befund", type: "textarea" }, { key: "aftercare", label: "Nachsorge / Auflagen", type: "textarea" }],
  },
  {
    id: "tier-todesmeldung", title: "Todesfallmeldung an die zuständige Behörde", group: "tier", status: "B",
    legalBasis: "Konkrete behördliche Verwahrung oder Artenschutzauflage",
    purpose: "Meldung mit Todeszeitpunkt, Ursache und Empfangsreferenz dokumentieren; kein automatischer Versand.",
    scopes: ["animal", "case"], fields: [issuer, reference, { key: "deathAt", label: "Tod / Euthanasie am", type: "datetime-local", required: true }, { key: "cause", label: "Ursache / Begründung", type: "textarea", required: true }, { key: "reportedAt", label: "Gemeldet am", type: "date" }, notes],
  },

  // ── Gesetzliche Register (aus dem aktuellen Bestand erzeugt) ───────────
  {
    id: "register-artenschutzbuch", title: "Aufnahme- und Auslieferungsbuch", group: "register", status: "B",
    legalBasis: "§ 6 BArtSchV, insbesondere bei gewerbsmäßiger Tätigkeit",
    purpose: "Zugänge und Abgänge erfasster Arten mit Datum, Herkunft, Kennzeichen und Verbleib fortlaufend führen.",
    scopes: ["organization"], fields: [], register: "ledger",
    retention: "Grundsätzlich fünf Jahre nach den gesetzlichen Berechnungsregeln; keine pauschale Pflicht für jedes gemeinnützige Tierheim.",
  },
  {
    id: "register-landtiere", title: "Register über gehaltene Landtiere und Verbringungen", group: "register", status: "B",
    legalBasis: "Art. 102 VO (EU) 2016/429; VO (EU) 2019/2035",
    purpose: "Aktuellen Bestand und Verbringungen mit Tierart, Kennzeichen, Standort und Datum nachweisen.",
    scopes: ["organization"], fields: [], register: "stock",
    retention: "Mindestens drei Jahre nach Art. 102 VO (EU) 2016/429; längere Fristen je Dokumentart prüfen.",
  },
  {
    id: "register-abgang", title: "Abgangs- und Auslieferungsregister", group: "register", status: "E",
    legalBasis: "Betriebliche Nachweisführung; §§ 6 BArtSchV, 46 BNatSchG",
    purpose: "Vermittelte, zurückgegebene oder anderweitig abgegebene Tiere mit Empfänger und Rechtsgrundlage auflisten.",
    scopes: ["organization"], fields: [], register: "outcome",
  },
];

export const templateById = (id: string) => CATALOG.find((template) => template.id === id);
export const templatesForScope = (scope: DocScope) => CATALOG.filter((template) => template.scopes.includes(scope));
export const groupLabel = (group: DocGroup) => DOC_GROUPS.find((item) => item.id === group)?.label ?? group;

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

export function registerAnimal(input: {
  id: string; caseCode: string; name: string; species?: string | null; listing?: string | null;
  sex?: string | null; age?: string | null; size?: string | null; region?: string | null;
  status?: string | null; intake?: string | null; origin?: string | null; custody?: boolean;
  quarantine?: string | null; care?: string | null; housing?: string | null; holder?: string; createdAt?: string; updatedAt?: string;
}): DocumentAnimal {
  const intake = (input.intake ?? "unknown") as IntakeType;
  return {
    id: input.id,
    caseCode: input.caseCode,
    name: input.name,
    species: input.species ?? "",
    listing: input.listing ?? "",
    sex: input.sex ?? "",
    age: input.age ?? "",
    size: input.size ?? "",
    region: input.region ?? "",
    status: input.status ?? "",
    intake: intakeLabels[intake] ?? intakeLabels.unknown,
    origin: input.origin ?? "",
    custody: input.custody ? "Behördliche Verwahrung dokumentiert" : "Verwahrung nicht als behördlich erfasst",
    quarantine: input.quarantine ?? "Quarantänestatus ungeklärt",
    care: input.care ?? "",
    housing: input.housing ?? "",
    holder: input.holder ?? "",
    createdAt: input.createdAt ?? "",
    updatedAt: input.updatedAt ?? "",
  };
}

/** Auto-filled values shown in every template and written to PDF/JSON. */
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

/** Recommendations follow intake type, protection status, custody and placement. */
export function recommendedTemplates(animal: DocumentAnimal, hasCase = false): string[] {
  const ids = new Set(assessDocumentNeeds(animal).filter((need) => need.level === "recommended").map((need) => need.templateId));
  if (hasCase) ids.add("beh-statusbericht");
  return [...ids];
}
