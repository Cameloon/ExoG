import type { CaseRecord, SentinelProfile } from "../dashboard-data";
import { DOC_KIT_VERSION, documentSender, FlowCursor, buildManifest, defList, downloadZip, drawCoverPage, finalizePages, makeDocId, nowIso, safeFileBase, sectionHeader, signatureLines, embedImageAttachments, type Attachment, type DocMeta } from "./doc-kit";

export type AuthorityReportInput = {
  caseRecord: CaseRecord; sentinel: SentinelProfile;
  recipient: string; reference: string; reportDate: string; condition: string;
  accommodation: string; measures: string; questions: string; nextReview: string;
  attachmentFiles: Attachment[]; draft?: boolean; missingFields?: string[];
};

/** A local report package, never a delivery receipt or an authority decision. */
export async function exportAuthorityReport(input: AuthorityReportInput) {
  const { default: jsPDF } = await import("jspdf");
  const meta: DocMeta = {
    title: "Statusbericht an die Behörde", subtitle: "Versorgung, Unterbringung und Klärungsbedarf",
    fileNumber: input.caseRecord.id, docId: makeDocId(["authority-report", input.caseRecord.id, input.reportDate]),
    version: "1.0.0", generatedAt: nowIso(), authoredBy: input.sentinel.name,
    draft: input.draft, missingFields: input.missingFields, sender: documentSender(input.sentinel),
  };
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const cover = drawCoverPage(doc, meta, `${input.caseRecord.german} (${input.caseRecord.species})`);
  doc.addPage();
  const cur = new FlowCursor(doc, 48);
  const sections: [string, [string, string][]][] = [
    ["1 · Zuordnung", [["Empfangende Behörde", input.recipient], ["Behördliches Aktenzeichen", input.reference], ["Berichtsdatum", input.reportDate], ["ExoGuard-Fall", input.caseRecord.id]]],
    ["2 · Aktueller Stand", [["Zustand / Beobachtungen", input.condition], ["Unterbringung", input.accommodation], ["Durchgeführte Maßnahmen", input.measures]]],
    ["3 · Weiteres Vorgehen", [["Rückfragen / ausstehende Entscheidungen", input.questions], ["Nächste Rückmeldung", input.nextReview], ["Übermittlungsstatus", "Lokal erstellt. Nicht automatisch versandt; kein Nachweis eines behördlichen Eingangs oder einer Freigabe."]]],
  ];
  for (const [title, rows] of sections) {
    cur.ensure(120);
    cur.y = sectionHeader(doc, cur.y, title, cur.margin);
    cur.y = defList(doc, cur.y, cur.margin, rows);
  }
  cur.ensure(100); cur.advance(20);
  signatureLines(doc, cur.y, cur.margin, [{ role: "Bericht erstellt von", name: input.sentinel.name }]);
  await embedImageAttachments(doc, input.attachmentFiles);
  finalizePages(doc, meta, cover);
  const base = safeFileBase("Behoerden-Statusbericht", input.caseRecord.id);
  const { attachmentFiles, ...record } = input;
  await downloadZip(base, doc.output("blob"), JSON.stringify({ schema: "exoguard.authority-report/1.0", docKitVersion: DOC_KIT_VERSION, metadata: meta, ...record, deliveryStatus: "not_sent", attachments: attachmentFiles.map(({ name, mime, sizeBytes, sha256, kind, note }) => ({ name, mime, sizeBytes, sha256, kind, note })) }, null, 2), buildManifest(meta, { pdf: `${base}.pdf`, json: `${base}.json` }, attachmentFiles), attachmentFiles);
}
