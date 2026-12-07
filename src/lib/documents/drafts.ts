import type { ArchivedDocument } from "./archive";
import type { DocumentExportResult, DocumentVersionInput } from "./workflow";

type DraftContent = {
  values: Record<string, string>;
  reference: string;
  recipient: string;
  status: ArchivedDocument["status"];
  supersedesId: string | null;
};

export type DocumentDraft = DraftContent & {
  revision: number;
  savedRevision: number;
  savedInput: DocumentVersionInput | null;
  pendingExport: { result: DocumentExportResult; revision: number; input: DocumentVersionInput } | null;
  notice: string;
  error: string;
};

export function documentDraftKey(ownerId: string, scope: ArchivedDocument["scope"], contextId: string, templateId: string) {
  return JSON.stringify([ownerId, scope, contextId, templateId]);
}

export function createDocumentDraft(values: Record<string, string>, reference = "", recipient = ""): DocumentDraft {
  return { values, reference, recipient, status: "draft", supersedesId: null, revision: 0, savedRevision: 0, savedInput: null, pendingExport: null, notice: "", error: "" };
}

export function documentDraftDirty(draft: DocumentDraft) {
  return draft.revision !== draft.savedRevision;
}

type DraftAction = { key: string; initial: DocumentDraft } & (
  | { type: "edit"; content: Partial<DraftContent> }
  | { type: "acknowledge"; revision: number; revisionId: string | null; input: DocumentVersionInput }
  | { type: "feedback"; notice?: string; error?: string; pendingExport?: DocumentDraft["pendingExport"] }
);

export function documentDraftReducer(drafts: Record<string, DocumentDraft>, action: DraftAction): Record<string, DocumentDraft> {
  const draft = drafts[action.key] ?? action.initial;
  let next: DocumentDraft;
  switch (action.type) {
    case "edit":
      next = { ...draft, ...action.content, revision: draft.revision + 1, notice: "", error: "" };
      break;
    case "acknowledge":
      next = { ...draft, savedRevision: action.revision, supersedesId: action.revisionId ?? draft.supersedesId, savedInput: action.input };
      break;
    case "feedback":
      next = { ...draft };
      if (action.notice !== undefined) next.notice = action.notice;
      if (action.error !== undefined) next.error = action.error;
      if (action.pendingExport !== undefined) next.pendingExport = action.pendingExport;
      break;
  }
  return { ...drafts, [action.key]: next };
}
