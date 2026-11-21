import type { Attachment, DocMeta } from "./doc-kit";
import {
  buildManifest, defList, documentSender, downloadZip, drawCoverPage, embedImageAttachments,
  finalizePages, FlowCursor, makeDocId, nowIso, safeFileBase, sectionHeader, signatureLines, attachmentsTable,
} from "./doc-kit";
import type { CatalogTemplate, DocumentAnimal, DocumentCase } from "./catalog";
import { autoRows, caseRows, STATUS_HINT, STATUS_LABEL } from "./catalog";

export type DocumentOrganization = {
  name: string;
  region: string;
  address: string;
  phone: string;
  email: string;
};

export type GenericDocumentPayload = {
  schema: "exoguard.document/1.0";
  templateId: string;
  templateTitle: string;
  status: string;
  reference: string;
  recipient: string;
  legalBasis: string;
  organization: DocumentOrganization;
  animals: DocumentAnimal[];
  caseFile: DocumentCase | null;
  values: Record<string, string>;
  generatedAt: string;
  missingFields: string[];
  legalNotice: string;
};

export type GenericDocumentInput = {
  template: CatalogTemplate;
  values: Record<string, string>;
  animals: DocumentAnimal[];
  caseFile?: DocumentCase | null;
  organization: DocumentOrganization;
  reference?: string;
  recipient?: string;
  status?: string;
  draft: boolean;
  missingFields: string[];
  attachments?: Attachment[];
  /** Used when regenerating from the archive. */
  generatedAt?: string;
};

const LEGAL_NOTICE =
  "Dieser Vordruck ist ein Entwurf aus dem Dokumentenregister. Er ist kein amtlicher Bescheid, keine behördliche Freigabe und ersetzt keine qualifizierte elektronische Signatur oder Rechtsberatung. Angaben, Nachweise und Zuständigkeiten sind vor Weitergabe zu prüfen. Ein Download ist kein Nachweis eines behördlichen Eingangs.";

export function buildDocumentPayload(input: GenericDocumentInput): GenericDocumentPayload {
  return {
    schema: "exoguard.document/1.0",
    templateId: input.template.id,
    templateTitle: input.template.title,
    status: input.status ?? (input.draft ? "Entwurf" : "Zur Prüfung"),
    reference: input.reference?.trim() || "",
    recipient: input.recipient?.trim() || "",
    legalBasis: input.template.legalBasis,
    organization: input.organization,
    animals: input.animals,
    caseFile: input.caseFile ?? null,
    values: input.values,
    generatedAt: input.generatedAt ?? nowIso(),
    missingFields: input.missingFields,
    legalNotice: LEGAL_NOTICE,
  };
}

function ensure(doc: import("jspdf").jsPDF, y: number, needed: number, margin = 48) {
  if (y + needed > doc.internal.pageSize.getHeight() - margin) {
    doc.addPage();
    return margin;
  }
  return y;
}

/** Simple paginated table; returns the next free y. */
export function drawTable(
  doc: import("jspdf").jsPDF,
  startY: number,
  margin: number,
  headers: string[],
  rows: string[][],
  widths: number[],
) {
  const pageW = doc.internal.pageSize.getWidth();
  const innerW = pageW - 2 * margin;
  const total = widths.reduce((sum, width) => sum + width, 0);
  const cols = widths.map((width) => (innerW * width) / total);
  let y = startY;

  const header = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100);
    let x = margin;
    headers.forEach((label, index) => {
      doc.text(label, x, y);
      x += cols[index];
    });
    doc.setDrawColor(210);
    doc.line(margin, y + 4, margin + innerW, y + 4);
    doc.setTextColor(20);
    y += 14;
  };

  y = ensure(doc, y, 30, margin);
  header();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  for (const row of rows) {
    const cells = row.map((value, index) => doc.splitTextToSize(value || "—", cols[index] - 8));
    const height = Math.max(...cells.map((lines) => lines.length)) * 11 + 4;
    y = ensure(doc, y, height + 8, margin);
    if (y === margin) header();
    let x = margin;
    cells.forEach((lines, index) => {
      doc.text(lines, x, y);
      x += cols[index];
    });
    y += height;
    doc.setDrawColor(235);
    doc.line(margin, y - 2, margin + innerW, y - 2);
  }
  return y + 8;
}

function dateText(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("de-DE");
}

function registerTable(input: GenericDocumentInput) {
  const kind = input.template.register;
  const animals = kind === "outcome"
    ? input.animals.filter((animal) => animal.status === "Platziert" || animal.status === "Zurückgezogen")
    : kind === "stock"
      ? input.animals.filter((animal) => animal.status !== "Platziert" && animal.status !== "Zurückgezogen")
      : input.animals;
  const rows = animals.map((animal, index) => {
    const subject = `${animal.name} · ${animal.species || "Art nicht dokumentiert"}`;
    if (kind === "stock") return [String(index + 1), animal.caseCode, subject, animal.sex || "—", animal.housing || "—", dateText(animal.createdAt), animal.custody];
    if (kind === "outcome") return [String(index + 1), animal.caseCode, subject, animal.status || "Status offen", dateText(animal.updatedAt), animal.origin || "—"];
    return [String(index + 1), animal.caseCode, dateText(animal.createdAt), subject, animal.origin || "—", animal.custody, animal.status || "Bestand", dateText(animal.updatedAt)];
  });
  const headers = kind === "stock"
    ? ["Nr.", "Fallnummer", "Tier / Art", "Geschlecht", "Standort", "Zugang", "Rechtsstatus"]
    : kind === "outcome"
      ? ["Nr.", "Fallnummer", "Tier / Art", "Status", "Letzte Änderung", "Herkunft"]
      : ["Nr.", "Fallnummer", "Zugang", "Tier / Art", "Herkunft", "Rechtsstatus", "Verbleib / Status", "Letzte Änderung"];
  const widths = kind === "stock" ? [0.6, 1.8, 3, 1.2, 1.8, 1.5, 2.4] : kind === "outcome" ? [0.6, 2, 3, 1.8, 1.8, 2] : [0.5, 1.7, 1.4, 3, 2, 2, 1.7, 1.5];
  if (!rows.length) rows.push(headers.map((_, index) => index === 0 ? "—" : "Keine Einträge im aktuellen Datenbestand"));
  return { headers, rows, widths, count: animals.length };
}

export async function exportGenericDocument(input: GenericDocumentInput) {
  const { default: jsPDF } = await import("jspdf");
  const payload = buildDocumentPayload(input);
  const attachments = input.attachments ?? [];
  const register = input.template.register;
  const subject = input.caseFile
    ? `${input.caseFile.title} · ${input.caseFile.reference} · ${input.animals.length} Tier(e)`
    : register
      ? `${input.organization.name} · Bestand im Zugriff`
      : input.animals.length === 1
        ? `${input.animals[0].name} (${input.animals[0].species || "Art nicht dokumentiert"}) · ${input.animals[0].caseCode}`
        : input.organization.name;
  const fileNumber = input.reference?.trim() || input.caseFile?.reference || input.animals[0]?.caseCode || "BETRIEB";
  const meta: DocMeta = {
    title: input.template.title,
    subtitle: `${STATUS_LABEL[input.template.status]} · ${input.template.purpose}`,
    fileNumber,
    docId: makeDocId([input.template.id, fileNumber, payload.generatedAt, ...input.animals.map((animal) => animal.id)]),
    version: "1.0.0",
    generatedAt: payload.generatedAt,
    authoredBy: input.organization.name,
    draft: input.draft,
    missingFields: input.missingFields,
    sender: documentSender({ name: input.organization.name, contact: { address: input.organization.address, phone: input.organization.phone, email: input.organization.email } }),
  };

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const cover = drawCoverPage(doc, meta, subject);
  doc.addPage();
  const cur = new FlowCursor(doc, 48);
  let section = 0;
  const heading = (label: string) => {
    section += 1;
    cur.ensure(110);
    cur.y = sectionHeader(doc, cur.y, `${section} · ${label}`, cur.margin);
  };

  if (input.caseFile) {
    heading("Gemeinsamer Vorgang");
    cur.y = defList(doc, cur.y, cur.margin, caseRows(input.caseFile));
  }

  heading(register ? "Registerauszug aus dem aktuellen Datenbestand" : "Tiere in diesem Dokument");
  if (register) {
    const table = registerTable(input);
    cur.y = drawTable(doc, cur.y, cur.margin, table.headers, table.rows, table.widths);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(110);
    doc.text(`${table.count} Einträge aus den im Arbeitsplatz sichtbaren Tierakten. Kein amtliches Register und kein Nachweis über nicht erfasste Tiere.`, cur.margin, cur.y);
    doc.setTextColor(20);
    cur.advance(18);
  } else if (input.animals.length > 1) {
    cur.y = drawTable(
      doc, cur.y, cur.margin,
      ["Fallnummer", "Tier", "Wissenschaftlicher Name", "Schutzstatus", "Status"],
      input.animals.map((animal) => [animal.caseCode, animal.name, animal.species, animal.listing, animal.status]),
      [2.2, 2.6, 3.4, 1.8, 1.8],
    );
  } else if (input.animals.length === 1) {
    cur.y = defList(doc, cur.y, cur.margin, autoRows(input.animals[0]));
  } else {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text("Betriebs- bzw. Organisationsdokument ohne einzelne Tierzuordnung.", cur.margin, cur.y);
    doc.setTextColor(20);
    cur.advance(18);
  }

  if (!register) {
    heading("Angaben zu diesem Dokument");
    const fieldRows = input.template.fields
      .map((field) => [field.label, input.values[field.key]?.trim() || "Nicht dokumentiert"] as [string, string]);
    const shownRows: [string, string][] = [
      ["Dokumentstatus", payload.status],
      ["Empfänger / zuständige Stelle", payload.recipient || input.recipient || "Nicht dokumentiert"],
      ...fieldRows,
    ];
    if (input.caseFile) shownRows.push(["Behördliches Aktenzeichen", input.caseFile.authorityReference || "Nicht dokumentiert"]);
    cur.y = defList(doc, cur.y, cur.margin, shownRows);
  }

  heading("Rechtsgrundlage und Hinweise");
  cur.y = defList(doc, cur.y, cur.margin, [
    ["Rechtsgrundlage / Anlass", input.template.legalBasis],
    ["Status nach Dokumentenliste", `${STATUS_LABEL[input.template.status]} – ${STATUS_HINT[input.template.status]}`],
    ...(input.template.retention ? [["Aufbewahrung", input.template.retention] as [string, string]] : []),
    ["Fehlende Angaben", input.missingFields.length ? input.missingFields.join(", ") : "Keine im Vordruck erkannt"],
    ["Hinweis", LEGAL_NOTICE],
  ]);

  if (attachments.length) {
    heading("Anhänge");
    cur.y = attachmentsTable(doc, cur.y, cur.margin, attachments);
  }

  cur.ensure(110);
  cur.advance(18);
  signatureLines(doc, cur.y, cur.margin, [
    { role: "Erstellt von", name: input.organization.name },
    { role: "Geprüft von" },
    { role: "Empfänger / Behörde" },
    { role: "Datum / Unterschrift" },
  ]);
  await embedImageAttachments(doc, attachments);
  finalizePages(doc, meta, cover);

  const base = safeFileBase(input.template.id, fileNumber);
  const attachmentsMeta = attachments.map(({ name, mime, sizeBytes, sha256, kind, note }) => ({ name, mime, sizeBytes, sha256, kind, note }));
  const json = { ...payload, docKitVersion: "1.0.0", metadata: meta, attachments: attachmentsMeta };
  await downloadZip(
    base,
    doc.output("blob"),
    JSON.stringify(json, null, 2),
    buildManifest(meta, { pdf: `${base}.pdf`, json: `${base}.json` }, attachments),
    attachments,
  );
  return json;
}
