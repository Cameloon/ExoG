import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RegisterStation, WorkspaceDocumentCatalog } from "@/components/workspace/WorkspaceDocumentCatalog";
import type { WorkspaceData } from "@/components/workspace/useWorkspaceData";
import { useWorkspaceDraft } from "@/components/workspace/useWorkspaceDraft";
import { fetchDocumentArchive, type ArchivedDocument } from "@/lib/documents/archive";
import { exportGenericDocument } from "@/lib/documents/generic-document";
import type { CaseFileWithAnimals } from "@/lib/case-files";

vi.mock("@/integrations/external/supabase", () => ({ useExternalSupabase: () => client }));
vi.mock("@/components/workspace/useWorkspaceDraft", () => ({ useWorkspaceDraft: vi.fn() }));
vi.mock("@/lib/documents/generic-document", async original => ({ ...await original<typeof import("@/lib/documents/generic-document")>(), exportGenericDocument: vi.fn() }));
vi.mock("@/lib/documents/archive", async original => ({ ...await original<typeof import("@/lib/documents/archive")>(), fetchDocumentArchive: vi.fn() }));
vi.mock("@/lib/documents/cites-assessment", async original => ({ ...await original<typeof import("@/lib/documents/cites-assessment")>(), fetchCitesReferences: vi.fn().mockResolvedValue({}) }));

const client = { rpc: vi.fn() };
const animal = { id: "ward", case_code: "WARD", common_name: "Tier", owned: true, status: "available", images: [] };
const data = { animals: [animal], profile: null, shelter: null, auth: { user: { id: "owner" }, region: "Berlin" } } as unknown as WorkspaceData;
const caseFile: CaseFileWithAnimals = {
  id: "case", owner_id: "owner", reference: "CASE", title: "Vorgang", authority_name: "Behörde", authority_reference: "AZ",
  event_date: null, event_location: null, shared_origin: null, notes: null, created_at: "2026-01-01", wardIds: ["ward"],
};
const archived: ArchivedDocument = {
  id: "old-A", root_id: "root-A", owner_id: "owner", template_id: "tier-stammblatt", title: "A", scope: "animal", status: "final",
  version: 1, ward_id: "ward", case_file_id: null, animal_ids: ["ward"], data: { values: { notes: "Archived text" } }, created_at: "2026-01-01",
  reference: "A-REF", recipient: "A-Recipient", legal_basis: "", supersedes_id: null,
};
const choose = (title: string) => fireEvent.click(screen.getAllByRole("listitem").find(item => item.textContent?.includes(title))!);
const edit = (value: string) => fireEvent.change(screen.getByLabelText("Zusätzliche Angaben"), { target: { value } });
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const archiveStatus = (label: string) => {
  fireEvent.keyDown(screen.getByLabelText("Archivstatus"), { key: "Enter" });
  fireEvent.click(screen.getByRole("option", { name: label }));
};
const save = () => fireEvent.click(screen.getByRole("button", { name: /^(Im Archiv speichern|Neue Version speichern)$/ }));
const download = () => fireEvent.click(screen.getByRole("button", { name: "PDF + Daten erstellen" }));
const retry = () => fireEvent.click(screen.getByRole("button", { name: "Export erneut herunterladen" }));
const renderCatalog = () => render(<WorkspaceDocumentCatalog data={data} animal={data.animals[0]} initialTemplateId="tier-stammblatt" />);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  client.rpc.mockReset().mockResolvedValue({ data: "saved", error: null });
  vi.mocked(fetchDocumentArchive).mockReset().mockResolvedValue([]);
  vi.mocked(exportGenericDocument).mockReset().mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("keeps unsaved template A protected after saving template B", async () => {
  renderCatalog();
  edit("UNSAVED A");
  choose("Aufnahme / Abgabe");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false));
  expect(client.rpc.mock.calls[0][1]).toMatchObject({ p_template_id: "tier-aufnahme", p_supersedes_id: null });
  choose("Tierstammblatt / Tierakte");
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("UNSAVED A");
  expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false);
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
});

it("acknowledges only the submitted revision when fields and metadata change during save", async () => {
  let finish!: (value: { data: string; error: null }) => void;
  client.rpc.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  renderCatalog();
  edit("SAVED TEXT");
  save();
  expect(screen.getByLabelText("Zusätzliche Angaben")).toBeEnabled();
  edit("UNSAVED NEW TEXT");
  change("Empfänger / zuständige Stelle", "New recipient");
  archiveStatus("Zur Prüfung");
  await act(async () => finish({ data: "saved", error: null }));
  expect(client.rpc.mock.calls[0][1]).toMatchObject({ p_data: { values: { notes: "SAVED TEXT" } }, p_recipient: "", p_status: "draft" });
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("UNSAVED NEW TEXT");
  expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false);
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  expect(client.rpc.mock.calls[1][1]).toMatchObject({ p_supersedes_id: "saved", p_data: { values: { notes: "UNSAVED NEW TEXT" } }, p_recipient: "New recipient", p_status: "ready" });
});

it("isolates loaded revision parents and all metadata by template", async () => {
  vi.mocked(fetchDocumentArchive).mockResolvedValue([archived]);
  renderCatalog();
  fireEvent.click(await screen.findByRole("button", { name: "Neue Version" }));
  archiveStatus("Zur Prüfung");
  choose("Aufnahme / Abgabe");
  expect(screen.getByLabelText("Empfänger / zuständige Stelle")).toHaveValue("");
  expect(screen.getByLabelText("Dokument- / Aktenzeichen")).toHaveValue("");
  expect(screen.getByLabelText("Archivstatus")).toHaveTextContent("Entwurf");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false));
  expect(client.rpc.mock.calls[0][1]).toMatchObject({ p_template_id: "tier-aufnahme", p_supersedes_id: null });
  choose("Tierstammblatt / Tierakte");
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("Archived text");
  expect(screen.getByLabelText("Empfänger / zuständige Stelle")).toHaveValue("A-Recipient");
  expect(screen.getByLabelText("Dokument- / Aktenzeichen")).toHaveValue("A-REF");
  expect(screen.getByLabelText("Archivstatus")).toHaveTextContent("Zur Prüfung");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  expect(client.rpc.mock.calls[1][1]).toMatchObject({ p_template_id: "tier-stammblatt", p_supersedes_id: "old-A" });
});

it("preserves drafts on object refresh and isolates them across animal contexts", async () => {
  const view = renderCatalog();
  edit("A draft");
  change("Dokument- / Aktenzeichen", "A-REF");
  const refreshed = { ...data.animals[0], common_name: "Refreshed animal" };
  const refreshedData = { ...data, animals: [refreshed] };
  view.rerender(<WorkspaceDocumentCatalog data={refreshedData} animal={refreshed} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("A draft");
  expect(screen.getByLabelText("Dokument- / Aktenzeichen")).toHaveValue("A-REF");
  const second = { ...refreshed, id: "ward-B", case_code: "WARD-B" };
  view.rerender(<WorkspaceDocumentCatalog data={{ ...data, animals: [refreshed, second] }} animal={second} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("");
  expect(screen.getByLabelText("Dokument- / Aktenzeichen")).toHaveValue("");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false));
  expect(client.rpc.mock.calls[0][1]).toMatchObject({ p_ward_id: "ward-B", p_supersedes_id: null });
  view.rerender(<WorkspaceDocumentCatalog data={refreshedData} animal={refreshed} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("A draft");
});

it("applies an in-flight save acknowledgment to its original context after selection changes", async () => {
  let finish!: (value: { data: string; error: null }) => void;
  client.rpc.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const view = renderCatalog();
  edit("A submitted");
  save();
  const second = { ...data.animals[0], id: "ward-B", case_code: "WARD-B" };
  view.rerender(<WorkspaceDocumentCatalog data={{ ...data, animals: [second] }} animal={second} initialTemplateId="tier-stammblatt" />);
  edit("B unsaved");
  await act(async () => finish({ data: "saved", error: null }));
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("B unsaved");
  expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false);
  expect(screen.getByRole("button", { name: "Im Archiv speichern" })).toBeEnabled();
  view.rerender(<WorkspaceDocumentCatalog data={data} animal={data.animals[0]} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("A submitted");
  expect(screen.getByRole("button", { name: "Neue Version speichern" })).toBeEnabled();
});

it("exports the acknowledged saved snapshot after animal data refresh and current facts after a new edit", async () => {
  const view = renderCatalog();
  edit("Saved text");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  const savedPayload = structuredClone(client.rpc.mock.calls[0][1].p_data);
  const refreshed = { ...data.animals[0], common_name: "New name", region: "New region" };
  view.rerender(<WorkspaceDocumentCatalog data={{ ...data, animals: [refreshed] }} animal={refreshed} initialTemplateId="tier-stammblatt" />);
  download();
  await waitFor(() => expect(exportGenericDocument).toHaveBeenCalledOnce());
  expect(vi.mocked(exportGenericDocument).mock.calls[0][0]).toMatchObject({ animals: savedPayload.animals, generatedAt: savedPayload.generatedAt, values: savedPayload.values });
  expect(client.rpc).toHaveBeenCalledOnce();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  edit("New edit");
  download();
  await waitFor(() => expect(exportGenericDocument).toHaveBeenCalledTimes(2));
  expect(client.rpc.mock.calls[1][1]).toMatchObject({ p_supersedes_id: "saved", p_data: { values: { notes: "New edit" }, animals: [expect.objectContaining({ name: "New name", region: "New region" })] } });
});

it("retries a committed catalog export exactly once without archiving again or clearing later edits", async () => {
  vi.mocked(exportGenericDocument).mockRejectedValueOnce(new Error("Download failed"));
  renderCatalog();
  edit("Committed text");
  download();
  await screen.findByText(/Version im Archiv gespeichert, Download fehlgeschlagen/);
  const first = structuredClone(vi.mocked(exportGenericDocument).mock.calls[0][0]);
  expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false);
  edit("Later text");
  expect(screen.getByRole("button", { name: "Neue Version speichern" })).toBeDisabled();
  retry();
  await waitFor(() => expect(exportGenericDocument).toHaveBeenCalledTimes(2));
  expect(vi.mocked(exportGenericDocument).mock.calls[1][0]).toEqual(first);
  expect(client.rpc).toHaveBeenCalledOnce();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false));
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("Later text");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  expect(client.rpc.mock.calls[1][1]).toMatchObject({ p_supersedes_id: "saved", p_data: { values: { notes: "Later text" } } });
});

it.each([false, true])("acknowledges only exported text when archive is unavailable and newer edits exist: %s", async newerEdits => {
  client.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
  vi.mocked(exportGenericDocument).mockRejectedValueOnce(new Error("Download failed"));
  renderCatalog();
  edit("Export text");
  download();
  await screen.findByRole("button", { name: "Export erneut herunterladen" });
  expect(useWorkspaceDraft).toHaveBeenLastCalledWith(true, false);
  if (newerEdits) edit("Newer text");
  retry();
  await waitFor(() => expect(exportGenericDocument).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(newerEdits, false));
  expect(client.rpc).toHaveBeenCalledOnce();
  expect(vi.mocked(exportGenericDocument).mock.calls[1][0].values.notes).toBe("Export text");
});

it("retries a register's original stock after repeated download failures without duplicate archives", async () => {
  vi.mocked(exportGenericDocument).mockRejectedValueOnce(new Error("Download failed")).mockRejectedValueOnce(new Error("Still failed"));
  const view = render(<RegisterStation data={data} />);
  const card = screen.getAllByRole("article").find(item => item.textContent?.includes("Aufnahme- und Auslieferungsbuch"))!;
  fireEvent.click(within(card).getByRole("button", { name: "Register erstellen" }));
  await screen.findByText(/Version im Archiv gespeichert, Download fehlgeschlagen/);
  const snapshot = structuredClone(vi.mocked(exportGenericDocument).mock.calls[0][0]);
  const refreshed = { ...data, animals: [...data.animals, { ...data.animals[0], id: "ward-B", common_name: "New animal" }] };
  view.rerender(<RegisterStation data={refreshed} />);
  retry();
  await waitFor(() => expect(exportGenericDocument).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByRole("button", { name: "Export erneut herunterladen" })).toBeEnabled());
  retry();
  await screen.findByText(/1 Eintrag exportiert/);
  expect(client.rpc).toHaveBeenCalledOnce();
  expect(vi.mocked(exportGenericDocument).mock.calls.map(([input]) => input)).toEqual([snapshot, snapshot, snapshot]);
});

it("uses case membership as a set and starts a fresh draft when members change", async () => {
  const second = { ...data.animals[0], id: "ward-B", case_code: "WARD-B" };
  const allData = { ...data, animals: [...data.animals, second] };
  const view = render(<WorkspaceDocumentCatalog data={allData} caseFile={caseFile} initialTemplateId="tier-stammblatt" />);
  edit("Original membership");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  const expanded = { ...caseFile, wardIds: ["ward", "ward-B"] };
  view.rerender(<WorkspaceDocumentCatalog data={allData} caseFile={expanded} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("");
  edit("Expanded membership");
  view.rerender(<WorkspaceDocumentCatalog data={allData} caseFile={{ ...expanded, wardIds: ["ward-B", "ward", "ward"] }} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("Expanded membership");
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  expect(client.rpc.mock.calls[1][1]).toMatchObject({ p_case_file_id: "case", p_supersedes_id: null });
  view.rerender(<WorkspaceDocumentCatalog data={allData} caseFile={caseFile} initialTemplateId="tier-stammblatt" />);
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("Original membership");
  expect(screen.getByRole("button", { name: "Neue Version speichern" })).toBeEnabled();
});

it("copies an archived case document with changed membership without its old revision parent", async () => {
  vi.mocked(fetchDocumentArchive).mockResolvedValue([{ ...archived, scope: "case", ward_id: null, case_file_id: "case" }]);
  const second = { ...data.animals[0], id: "ward-B" };
  render(<WorkspaceDocumentCatalog data={{ ...data, animals: [...data.animals, second] }} caseFile={{ ...caseFile, wardIds: ["ward", "ward-B"] }} initialTemplateId="tier-stammblatt" />);
  fireEvent.click(await screen.findByRole("button", { name: "Neue Version" }));
  expect(screen.getByLabelText("Zusätzliche Angaben")).toHaveValue("Archived text");
  expect(screen.getByRole("button", { name: "Im Archiv speichern" })).toBeEnabled();
  save();
  await waitFor(() => expect(useWorkspaceDraft).toHaveBeenLastCalledWith(false, false));
  expect(client.rpc.mock.calls[0][1]).toMatchObject({ p_case_file_id: "case", p_supersedes_id: null, p_animal_ids: ["ward", "ward-B"] });
});
