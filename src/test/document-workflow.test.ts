import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { registerAnimal, templateById } from "@/lib/documents/catalog";
import { type ArchivedDocument } from "@/lib/documents/archive";
import { exportGenericDocument } from "@/lib/documents/generic-document";
import { archiveAndExport, exportArchivedDocument, retryDocumentExport, saveDocumentVersion, type DocumentVersionInput } from "@/lib/documents/workflow";

vi.mock("@/lib/documents/generic-document", async (original) => ({
  ...await original<typeof import("@/lib/documents/generic-document")>(),
  exportGenericDocument: vi.fn().mockResolvedValue(undefined),
}));

const organization = { name: "Einrichtung", region: "Berlin", address: "", phone: "", email: "" };
const animal = registerAnimal({ id: "ward-1", caseCode: "W-1", name: "Heute", status: "available" });
const input = (changes: Partial<DocumentVersionInput> = {}): DocumentVersionInput => ({
  template: templateById("tier-stammblatt")!, values: { markerId: "M-1" }, animals: [animal], organization,
  scope: "animal", status: "draft", reference: "REF", recipient: "Behörde", supersedesId: "revision-1", ...changes,
});

function clientWith(error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data: error ? null : "revision-2", error });
  return { client: { rpc } as unknown as SupabaseClient<Database>, rpc };
}

function archived(data: Record<string, unknown> = {}): ArchivedDocument {
  return {
    id: "revision-1", root_id: "root-1", owner_id: "user", template_id: "tier-stammblatt", title: "Stammblatt",
    scope: "animal", status: "draft", version: 1, ward_id: "ward-1", case_file_id: null, animal_ids: ["ward-1"],
    reference: "OLD", recipient: "Alte Stelle", legal_basis: "", data, supersedes_id: null, created_at: "2025-01-01T00:00:00Z",
  };
}

describe("document workflow", () => {
  beforeEach(() => vi.mocked(exportGenericDocument).mockReset().mockResolvedValue(undefined));

  it("saves immutable revisions through the existing authenticated RPC with their scope and snapshot", async () => {
    const { client, rpc } = clientWith();
    const document = input();
    expect(await saveDocumentVersion(client, document)).toBe("revision-2");
    expect(rpc).toHaveBeenCalledWith("archive_document", expect.objectContaining({
      p_template_id: "tier-stammblatt", p_scope: "animal", p_status: "draft", p_ward_id: "ward-1", p_case_file_id: null,
      p_animal_ids: ["ward-1"], p_supersedes_id: "revision-1", p_reference: "REF", p_recipient: "Behörde",
      p_data: expect.objectContaining({ values: { markerId: "M-1" }, animals: [animal], status: "Entwurf", organization }),
    }));
    expect(exportGenericDocument).not.toHaveBeenCalled();
    expect(document).not.toHaveProperty("generatedAt");
  });

  it.each(["case", "organization", "register"] as const)("keeps %s revisions free of a single-animal link", async (scope) => {
    const { client, rpc } = clientWith();
    const caseFile = { id: "case-1", reference: "C-1", title: "Vorgang", authorityName: "", authorityReference: "", eventDate: "", eventLocation: "", sharedOrigin: "", notes: "" };
    await saveDocumentVersion(client, input({ scope, caseFile: scope === "case" ? caseFile : null }));
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_scope: scope, p_ward_id: null, p_case_file_id: scope === "case" ? "case-1" : null });
  });

  it("archives and exports the same timestamp and derives missing-field draft marking", async () => {
    const { client, rpc } = clientWith();
    const template = templateById("tier-labor")!;
    expect(await archiveAndExport(client, input({ template, values: {}, status: "final" }))).toMatchObject({ outcome: "exported", revisionId: "revision-2", archiveUnavailable: false });
    const exported = vi.mocked(exportGenericDocument).mock.calls[0][0];
    expect(exported.draft).toBe(true);
    expect(exported.missingFields).toEqual(template.fields.filter((field) => field.required).map((field) => field.label));
    expect(rpc.mock.calls[0][1].p_data).toMatchObject({ generatedAt: exported.generatedAt, missingFields: exported.missingFields });
  });

  it.each(["42P01", "42883", "PGRST202", "PGRST205"])("still exports when migration 00043 is missing (%s)", async (code) => {
    const { client } = clientWith({ code, message: "archive not installed" });
    expect(await archiveAndExport(client, input())).toMatchObject({ outcome: "exported", revisionId: null, archiveUnavailable: true });
    expect(exportGenericDocument).toHaveBeenCalledOnce();
    await expect(saveDocumentVersion(client, input())).rejects.toMatchObject({ code });
  });

  it.each(["42501", "PGRST301", "23503", "NETWORK_ERROR"])("does not mislabel %s as a missing migration or export after failed authorization/integrity checks", async (code) => {
    const failure = { code, message: "Archive failed" };
    const { client } = clientWith(failure);
    await expect(archiveAndExport(client, input())).rejects.toEqual(failure);
    expect(exportGenericDocument).not.toHaveBeenCalled();
  });

  it("can export an already saved draft without adding a revision", async () => {
    const { client, rpc } = clientWith();
    expect(await archiveAndExport(client, input(), false)).toMatchObject({ outcome: "exported", revisionId: null, archiveUnavailable: false });
    expect(rpc).not.toHaveBeenCalled();
    expect(exportGenericDocument).toHaveBeenCalledOnce();
  });

  it.each(["animal", "register"] as const)("retains the committed %s snapshot after repeated export failures and retries without another archive", async (scope) => {
    const { client, rpc } = clientWith();
    const failure = new Error("Download failed");
    vi.mocked(exportGenericDocument).mockRejectedValueOnce(failure).mockRejectedValueOnce(failure);
    const document = structuredClone(input({ scope, template: templateById(scope === "register" ? "register-artenschutzbuch" : "tier-stammblatt")! }));
    const result = await archiveAndExport(client, document);
    expect(result).toMatchObject({ outcome: "export-failed", revisionId: "revision-2", archiveUnavailable: false, error: failure });
    document.values.markerId = "NEW";
    document.animals[0].name = "Changed after commit";
    document.organization.name = "Changed organization";
    const retry = await retryDocumentExport(result);
    expect(retry).toMatchObject({ outcome: "export-failed", revisionId: "revision-2", document: result.document });
    expect(await retryDocumentExport(retry)).toMatchObject({ outcome: "exported", revisionId: "revision-2", document: result.document });
    expect(rpc).toHaveBeenCalledOnce();
    const attempts = vi.mocked(exportGenericDocument).mock.calls.map(([snapshot]) => snapshot);
    expect(attempts).toEqual([result.document, result.document, result.document]);
    expect(result.document.values.markerId).toBe("M-1");
    expect(result.document.animals[0].name).toBe("Heute");
    expect(result.document.organization.name).toBe("Einrichtung");
    expect(rpc.mock.calls[0][1].p_data).toMatchObject({
      generatedAt: result.document.generatedAt, values: result.document.values, animals: result.document.animals, organization: result.document.organization,
    });
  });

  it("captures the snapshot before awaiting the archive", async () => {
    const { client, rpc } = clientWith();
    let finish!: (value: { data: string; error: null }) => void;
    rpc.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const document = structuredClone(input());
    const result = archiveAndExport(client, document);
    document.values.markerId = "Edited during archive";
    document.animals[0].name = "Refreshed during archive";
    finish({ data: "revision-2", error: null });
    await result;
    expect(exportGenericDocument).toHaveBeenCalledWith(expect.objectContaining({ values: { markerId: "M-1" }, animals: [animal] }));
    expect(rpc.mock.calls[0][1].p_data).toMatchObject({ values: { markerId: "M-1" }, animals: [animal] });
  });

  it("keeps missing-migration and download failures distinct and retries the unarchived snapshot", async () => {
    const { client, rpc } = clientWith({ code: "PGRST202" });
    vi.mocked(exportGenericDocument).mockRejectedValueOnce(new Error("Download failed"));
    const result = await archiveAndExport(client, input());
    expect(result).toMatchObject({ outcome: "export-failed", archiveUnavailable: true, revisionId: null });
    expect(await retryDocumentExport(result)).toMatchObject({ outcome: "exported", archiveUnavailable: true, revisionId: null, document: result.document });
    expect(rpc).toHaveBeenCalledOnce();
  });

  it("exports the archived snapshot with normalized codes instead of current animal and organization facts", async () => {
    const oldAnimal = { id: "ward-1", name: "Damals", status: "Vermittelt", intake: "Fundtier", quarantine: "Quarantäne ungeklärt" };
    const row = archived({ animals: [oldAnimal], organization: { ...organization, name: "Frühere Einrichtung" }, values: { markerId: "OLD-MARKER" }, missingFields: ["Ort"] });
    await exportArchivedDocument(row, { animals: [animal], organization });
    expect(exportGenericDocument).toHaveBeenCalledWith(expect.objectContaining({
      animals: [expect.objectContaining({ name: "Damals", status: "Vermittelt", statusKind: "placed", intakeKind: "found", quarantineKind: "unknown" })],
      organization: expect.objectContaining({ name: "Frühere Einrichtung" }), values: { markerId: "OLD-MARKER" }, missingFields: ["Ort"],
      generatedAt: row.created_at, reference: "OLD", recipient: "Alte Stelle", draft: true,
    }));
    expect(oldAnimal).not.toHaveProperty("statusKind");
  });

  it("keeps explicit empty snapshots empty and limits legacy fallbacks to archived animal IDs", async () => {
    await exportArchivedDocument(archived({ animals: [] }), { animals: [animal], organization });
    expect(vi.mocked(exportGenericDocument).mock.calls[0][0].animals).toEqual([]);
    await exportArchivedDocument(archived(), { animals: [animal, { ...animal, id: "unrelated" }], organization });
    expect(vi.mocked(exportGenericDocument).mock.calls[1][0].animals).toEqual([animal]);
  });
});
