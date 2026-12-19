import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeskCareEntry } from "@/components/workspace/WorkspaceDeskCare";
import { WorkspaceCareComposer } from "@/components/workspace/WorkspaceCareComposer";
import type { WorkspaceAnimal } from "@/components/workspace/useWorkspaceData";
import { addCareLog } from "@/lib/care-logs";
import { careMetricsFromFields, validateRationale } from "@/lib/care-log-validation";
import type { CareLog } from "@/lib/dashboard-data";

vi.mock("@/integrations/external/supabase", () => ({ useExternalSupabase: () => client }));
vi.mock("@/lib/care-logs", () => ({ addCareLog: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));
const client = {};
const animal: WorkspaceAnimal = { id: "ward-1", case_code: "WARD-1", common_name: "Bartagame", scientific_name: null, cites_listing: null, age_estimate: null, region: null, status: "available", images: [], owned: true };
const stored: CareLog = { ts: "06.12.26", author: "Pflegestelle", type: "Klima", note: "Kontrolliert", signature: "server-hash" };
const climateReason = "Temperatur am Thermostat korrigiert und stabil.";
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });
const submit = () => fireEvent.submit(screen.getByRole("button", { name: "Pflegeeintrag speichern" }).closest("form")!);

afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("care-entry module", () => {
  it("uses the export validator for live feedback and blocks invalid values even on direct submit", () => {
    render(<DeskCareEntry animal={animal} author="Pflegestelle" />);
    fireEvent.click(screen.getByRole("button", { name: "Klima" }));
    fill("Beobachtung / Notiz", "Kontrolliert");
    fill("Details & Begründung", climateReason);
    fill("Temperatur (°C)", "61");
    const result = validateRationale("Klima", climateReason, { tempC: 61 });
    expect(screen.getByText(result.reason)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pflegeeintrag speichern" })).toBeDisabled();
    submit();
    expect(addCareLog).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(result.reason);
    fill("Temperatur (°C)", "0");
    expect(screen.getByRole("button", { name: "Pflegeeintrag speichern" })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("appends normalized data once, notifies only after success, and resets the complete draft", async () => {
    let resolve!: (log: CareLog) => void;
    vi.mocked(addCareLog).mockImplementation(() => new Promise(done => { resolve = done; }));
    const onSaved = vi.fn();
    render(<DeskCareEntry animal={animal} author="Pflegestelle" onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Fütterung" }));
    fill("Futterart", "  Heuschrecken  ");
    fill("Menge (g)", "0");
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: () => {} });
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Ergebnis *" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Angenommen" }));
    fill("Beobachtung / Notiz", "  Futter angeboten  ");
    fill("Details & Begründung", "  Futter Heuschrecken angenommen, letzte Fütterung vor drei Tagen.  ");
    const form = screen.getByRole("button", { name: "Pflegeeintrag speichern" }).closest("form")!;
    act(() => { fireEvent.submit(form); fireEvent.submit(form); });
    expect(addCareLog).toHaveBeenCalledTimes(1);
    expect(addCareLog).toHaveBeenCalledWith(client, {
      wardId: animal.id, authorName: "Pflegestelle", type: "Fütterung", note: "Futter angeboten",
      rationale: "Futter Heuschrecken angenommen, letzte Fütterung vor drei Tagen.",
      metrics: { tempC: undefined, humidity: undefined, feedItem: "Heuschrecken", feedAmountG: 0, behavior: undefined, feedOutcome: "angenommen", weightG: undefined, shedStatus: undefined, enclosureId: undefined, enclosureLabel: undefined },
    });
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Wird gespeichert …" })).toBeDisabled();
    await act(async () => resolve(stored));
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Beobachtung / Notiz", { exact: false })).toHaveValue("");
    expect(screen.getByLabelText("Details & Begründung", { exact: false })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Beobachtung" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Fütterung" }));
    expect(screen.getByLabelText("Futterart", { exact: false })).toHaveValue("");
    expect(screen.getByLabelText("Menge (g)")).toHaveValue(null);
  });

  it("retains failed drafts for retry and never notifies history on failure", async () => {
    vi.mocked(addCareLog).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(stored);
    const onSaved = vi.fn();
    render(<DeskCareEntry animal={animal} author="Pflegestelle" onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Wasser" }));
    fill("Wasserversorgung", "Wasser erneuert");
    fill("Details & Begründung", "Wasser komplett gewechselt und Becken gereinigt.");
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Deine Angaben bleiben erhalten");
    expect(screen.getByLabelText("Wasserversorgung", { exact: false })).toHaveValue("Wasser erneuert");
    expect(onSaved).not.toHaveBeenCalled();
    submit();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(addCareLog).toHaveBeenCalledTimes(2);
    expect(vi.mocked(addCareLog).mock.calls[1][1]).toMatchObject({ type: "Reinigung", note: "Wasser erneuert" });
    fireEvent.click(screen.getByRole("button", { name: "Reinigung" }));
    expect(screen.queryByLabelText("Wasserversorgung", { exact: false })).not.toBeInTheDocument();
  });

  it("blocks persistence when ownership is revoked even if a valid draft was already entered", () => {
    const { rerender } = render(<DeskCareEntry animal={animal} author="Pflegestelle" />);
    fill("Beobachtung / Notiz", "Kontrolliert");
    fill("Details & Begründung", "Verhalten ruhig und unverändert gegenüber gestern.");
    rerender(<DeskCareEntry animal={{ ...animal, owned: false }} author="Pflegestelle" />);
    expect(screen.getByRole("button", { name: "Pflegeeintrag speichern" })).toBeDisabled();
    submit();
    expect(addCareLog).not.toHaveBeenCalled();
  });
});

describe("legacy care composer compatibility", () => {
  it("keeps SentinelView's interface and shares range validation with export", () => {
    const onSave = vi.fn();
    const change = vi.fn();
    const fields = { tempC: "61", humidity: "", feedItem: "", feedAmountG: "", behavior: "" as const };
    const props = { ...fields, type: "Klima" as const, note: "Kontrolliert", rationale: climateReason, saving: false, error: null,
      onType: change, onNote: change, onRationale: change, onTempC: change, onHumidity: change, onFeedItem: change, onFeedAmountG: change, onBehavior: change, onSave };
    const { rerender } = render(<WorkspaceCareComposer {...props} />);
    expect(screen.getByText(validateRationale("Klima", climateReason, careMetricsFromFields(fields)).reason)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pflegeeintrag speichern" })).toBeDisabled();
    rerender(<WorkspaceCareComposer {...props} tempC="28" />);
    fireEvent.click(screen.getByRole("button", { name: "Pflegeeintrag speichern" }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
