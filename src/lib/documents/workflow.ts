import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { templateById } from "./catalog";
import { ARCHIVE_STATUS_LABEL, archivedPayload, saveDocumentRevision, type ArchivedDocument } from "./archive";
import { buildDocumentPayload, exportGenericDocument, type GenericDocumentInput } from "./generic-document";

export type DocumentVersionInput = Omit<GenericDocumentInput, "status" | "draft" | "missingFields"> & {
  scope: ArchivedDocument["scope"];
  status: ArchivedDocument["status"];
  supersedesId?: string | null;
};

function exportInput(input: DocumentVersionInput): GenericDocumentInput {
  const missingFields = input.template.fields.filter((field) => field.required && !input.values[field.key]?.trim()).map((field) => field.label);
  return {
    ...structuredClone(input),
    status: ARCHIVE_STATUS_LABEL[input.status],
    draft: input.status !== "final" || missingFields.length > 0,
    missingFields,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
  };
}

export async function saveDocumentVersion(client: SupabaseClient<Database>, input: DocumentVersionInput): Promise<string> {
  const payload = buildDocumentPayload(exportInput(input));
  return saveDocumentRevision(client, {
    templateId: input.template.id, title: input.template.title, scope: input.scope, status: input.status,
    wardId: input.scope === "animal" ? input.animals[0]?.id ?? null : null,
    caseFileId: input.scope === "case" ? input.caseFile?.id ?? null : null,
    animalIds: input.animals.map((animal) => animal.id),
    reference: input.reference, recipient: input.recipient, legalBasis: input.template.legalBasis,
    data: payload as unknown as Record<string, unknown>, supersedesId: input.supersedesId,
  });
}

function archiveUnavailable(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  return ["42P01", "42883", "PGRST202", "PGRST205"].includes(String(error.code));
}

export type DocumentExportResult = {
  revisionId: string | null;
  archiveUnavailable: boolean;
  document: GenericDocumentInput;
} & ({ outcome: "exported" } | { outcome: "export-failed"; error: unknown });

export async function retryDocumentExport(result: Pick<DocumentExportResult, "revisionId" | "archiveUnavailable" | "document">): Promise<DocumentExportResult> {
  const { revisionId, archiveUnavailable, document } = result;
  try {
    await exportGenericDocument(document);
    return { outcome: "exported", revisionId, archiveUnavailable, document };
  } catch (error) {
    return { outcome: "export-failed", revisionId, archiveUnavailable, document, error };
  }
}

export async function archiveAndExport(client: SupabaseClient<Database>, input: DocumentVersionInput, archive = true): Promise<DocumentExportResult> {
  const document = exportInput(input);
  let revisionId: string | null = null;
  let unavailable = false;
  if (archive) {
    try { revisionId = await saveDocumentVersion(client, { ...structuredClone(input), generatedAt: document.generatedAt }); }
    catch (error) {
      if (!archiveUnavailable(error)) throw error;
      unavailable = true;
    }
  }
  return retryDocumentExport({ revisionId, archiveUnavailable: unavailable, document });
}

export async function exportArchivedDocument(row: ArchivedDocument, fallback: Pick<GenericDocumentInput, "animals" | "caseFile" | "organization">) {
  const template = templateById(row.template_id);
  if (!template) throw new Error("Die archivierte Vorlage ist im Register nicht mehr vorhanden.");
  const stored = archivedPayload(row);
  return exportGenericDocument({
    template, values: stored.values,
    animals: stored.animals ?? fallback.animals.filter((animal) => row.animal_ids.includes(animal.id)),
    caseFile: stored.caseFile ?? (row.case_file_id === fallback.caseFile?.id ? fallback.caseFile : null),
    organization: stored.organization ?? fallback.organization,
    reference: row.reference ?? "", recipient: row.recipient ?? "",
    status: ARCHIVE_STATUS_LABEL[row.status], draft: row.status !== "final" || stored.missingFields.length > 0,
    missingFields: stored.missingFields, generatedAt: row.created_at,
  });
}
