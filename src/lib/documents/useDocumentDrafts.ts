import { useReducer, useRef } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { archivedPayload, type ArchivedDocument } from "./archive";
import { createDocumentDraft, documentDraftDirty, documentDraftKey, documentDraftReducer } from "./drafts";
import { archiveAndExport, retryDocumentExport, saveDocumentVersion, type DocumentVersionInput } from "./workflow";

/** Owns draft identity, save acknowledgments and immutable download retries. */
export function useDocumentDrafts(client: SupabaseClient<Database>, ownerId: string, organizationId = ownerId) {
  const [drafts, dispatch] = useReducer(documentDraftReducer, {});
  const pending = useRef(new Set<string>());
  const keyFor = (input: DocumentVersionInput) => {
    const context = input.scope === "case"
      ? JSON.stringify([input.caseFile?.id ?? "", [...new Set(input.animals.map(a => a.id))].sort()])
      : input.scope === "animal" ? input.animals[0]?.id ?? "" : organizationId;
    return documentDraftKey(ownerId, input.scope, context, input.template.id);
  };
  const open = (defaults: DocumentVersionInput) => {
    const key = keyFor(defaults);
    const draft = drafts[key] ?? createDocumentDraft(defaults.values, defaults.reference, defaults.recipient);
    const dirty = documentDraftDirty(draft);
    const feedback = (message: { notice?: string; error?: string }) => dispatch({ type: "feedback", key, initial: draft, ...message });
    const update = (content: Partial<Pick<typeof draft, "values" | "reference" | "recipient" | "status">>) => dispatch({ type: "edit", key, initial: draft, content });
    const snapshot = () => ({ ...structuredClone(defaults), values: structuredClone(draft.values), reference: draft.reference,
      recipient: draft.recipient, status: draft.status, supersedesId: defaults.scope === "register" ? null : draft.supersedesId, generatedAt: new Date().toISOString() });
    const acknowledge = (revisionId: string | null, input: DocumentVersionInput, revision: number) => dispatch({ type: "acknowledge", key, initial: draft, revisionId, input, revision });
    const save = async () => {
      if (pending.current.has(key) || draft.pendingExport) return;
      pending.current.add(key);
      try {
        const input = snapshot();
        const revisionId = await saveDocumentVersion(client, input);
        acknowledge(revisionId, input, draft.revision);
      } finally { pending.current.delete(key); }
    };
    const download = async () => {
      if (pending.current.has(key)) return null;
      pending.current.add(key);
      try {
        const retry = draft.pendingExport;
        const fresh = defaults.scope === "register";
        const revision = retry?.revision ?? draft.revision;
        const input = retry?.input ?? (!fresh && !dirty && draft.savedInput ? draft.savedInput : snapshot());
        const attempt = retry ? await retryDocumentExport(retry.result) : await archiveAndExport(client, input, fresh || dirty || !draft.supersedesId);
        const result = { ...attempt, revisionId: attempt.revisionId ?? (!fresh && !dirty ? draft.supersedesId : null) };
        dispatch({ type: "feedback", key, initial: draft, pendingExport: result.outcome === "export-failed" ? { result, revision, input } : null });
        if (result.revisionId || result.outcome === "exported") acknowledge(result.revisionId, input, revision);
        return { ...result, archiveChanged: Boolean(attempt.revisionId && !retry) };
      } finally { pending.current.delete(key); }
    };
    const loadVersion = (row: ArchivedDocument) => {
      if (draft.pendingExport) return false;
      const stored = archivedPayload(row);
      const currentIds = new Set(defaults.animals.map(a => a.id));
      const archivedIds = new Set(row.animal_ids);
      const sameContext = row.scope === defaults.scope
        && row.ward_id === (defaults.scope === "animal" ? defaults.animals[0]?.id ?? null : null)
        && row.case_file_id === (defaults.scope === "case" ? defaults.caseFile?.id ?? null : null)
        && archivedIds.size === currentIds.size && [...archivedIds].every(id => currentIds.has(id));
      dispatch({ type: "edit", key, initial: draft, content: { values: stored.values, reference: row.reference ?? "", recipient: row.recipient ?? "", status: "draft", supersedesId: sameContext ? row.id : null } });
      feedback({ notice: sameContext ? `Version ${row.version} geladen. Speichern erzeugt eine neue Version.` : "Angaben übernommen. Die Tierzuordnung hat sich geändert; Speichern erzeugt ein neues Dokument." });
      return true;
    };
    return { values: draft.values, reference: draft.reference, recipient: draft.recipient, status: draft.status,
      notice: draft.notice, error: draft.error, dirty, hasVersion: Boolean(draft.supersedesId), pendingExport: Boolean(draft.pendingExport),
      update, feedback, save, download, loadVersion };
  };
  return { open, dirty: Object.values(drafts).some(documentDraftDirty) };
}
