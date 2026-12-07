import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { DocumentAnimal, DocumentCase } from "./catalog";
import { withAnimalCodes } from "./catalog";
import type { DocumentOrganization } from "./generic-document";

/** Owner-scoped, versioned archive. Rows are immutable revisions. */
export type ArchivedDocument = {
  id: string;
  root_id: string;
  owner_id: string;
  template_id: string;
  title: string;
  scope: "animal" | "case" | "organization" | "register";
  status: "draft" | "ready" | "final" | "archived";
  version: number;
  ward_id: string | null;
  case_file_id: string | null;
  animal_ids: string[];
  reference: string | null;
  recipient: string | null;
  legal_basis: string | null;
  data: Record<string, unknown>;
  supersedes_id: string | null;
  created_at: string;
};

export const ARCHIVE_STATUS_LABEL: Record<ArchivedDocument["status"], string> = {
  draft: "Entwurf",
  ready: "Zur Prüfung",
  final: "Freigegeben",
  archived: "Archiviert",
};

type Db = SupabaseClient<Database>;
const untyped = (client: Db) => client as unknown as SupabaseClient;

export async function fetchDocumentArchive(client: Db, ownerId: string): Promise<ArchivedDocument[]> {
  const { data, error } = await untyped(client)
    .from("document_archive")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as ArchivedDocument[];
}

export type SaveDocumentInput = {
  templateId: string;
  title: string;
  scope: ArchivedDocument["scope"];
  status: ArchivedDocument["status"];
  wardId?: string | null;
  caseFileId?: string | null;
  animalIds?: string[];
  reference?: string;
  recipient?: string;
  legalBasis?: string;
  data: Record<string, unknown>;
  supersedesId?: string | null;
};

export async function saveDocumentRevision(client: Db, input: SaveDocumentInput): Promise<string> {
  const { data, error } = await untyped(client).rpc("archive_document", {
    p_template_id: input.templateId,
    p_title: input.title,
    p_scope: input.scope,
    p_status: input.status,
    p_ward_id: input.wardId ?? null,
    p_case_file_id: input.caseFileId ?? null,
    p_animal_ids: input.animalIds ?? [],
    p_reference: input.reference ?? null,
    p_recipient: input.recipient ?? null,
    p_legal_basis: input.legalBasis ?? null,
    p_data: input.data,
    p_supersedes_id: input.supersedesId ?? null,
  });
  if (error) throw error;
  return data as string;
}

/** Newest revision per root document, optionally filtered to one animal or case. */
export function latestDocuments(rows: ArchivedDocument[], filter?: { wardId?: string; caseFileId?: string; scope?: ArchivedDocument["scope"] }) {
  const latest = new Map<string, ArchivedDocument>();
  for (const row of rows) {
    if (filter?.wardId && row.ward_id !== filter.wardId) continue;
    if (filter?.caseFileId && row.case_file_id !== filter.caseFileId) continue;
    if (filter?.scope && row.scope !== filter.scope) continue;
    const current = latest.get(row.root_id);
    if (!current || row.version > current.version) latest.set(row.root_id, row);
  }
  return [...latest.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function documentVersions(rows: ArchivedDocument[], rootId: string) {
  return rows.filter((row) => row.root_id === rootId).sort((a, b) => b.version - a.version);
}

/** Snapshot written by `buildDocumentPayload`; tolerate older or partial rows. */
export function archivedPayload(row: ArchivedDocument) {
  const data = row.data as { values?: unknown; missingFields?: unknown; animals?: unknown; caseFile?: unknown; organization?: unknown };
  const values = data.values && typeof data.values === "object" ? data.values as Record<string, string> : {};
  const missingFields = Array.isArray(data.missingFields) ? data.missingFields.filter((value): value is string => typeof value === "string") : [];
  const animals = Array.isArray(data.animals)
    ? data.animals.filter((animal): animal is Partial<DocumentAnimal> => Boolean(animal) && typeof animal === "object" && !Array.isArray(animal)).map(withAnimalCodes)
    : null;
  const caseFile = data.caseFile && typeof data.caseFile === "object" ? data.caseFile as DocumentCase : null;
  const organization = data.organization && typeof data.organization === "object" ? data.organization as DocumentOrganization : null;
  return { values, missingFields, animals, caseFile, organization };
}
