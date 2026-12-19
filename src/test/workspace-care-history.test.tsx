import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnimalHistory } from "@/components/workspace/WorkspaceCareHistory";
import { fetchCareLogPage, type CareLogCursor } from "@/lib/care-logs";
import type { CareLog } from "@/lib/dashboard-data";

vi.mock("@/integrations/external/supabase", () => ({ useExternalSupabase: () => client }));
vi.mock("@/lib/care-logs", () => ({ fetchCareLogPage: vi.fn(), fetchFeedingStats30d: async () => ({ accepted: 0, partial: 0, refused: 0, withoutResult: 0 }) }));
const client = {};
const log = (note: string): CareLog => ({ type: "Beobachtung", note, signature: note, ts: "06.12.26", author: "Pflegestelle" });
const cursor: CareLogCursor = { createdAt: "2026-12-06T09:00:00Z", id: "last-row" };
type Page = Awaited<ReturnType<typeof fetchCareLogPage>>;
function deferred() {
  let resolve!: (page: Page) => void;
  const promise = new Promise<Page>(done => { resolve = done; });
  return { promise, resolve };
}
const page = (notes: string[], next: CareLogCursor | null = null): Page => ({ logs: notes.map(log), next });

afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("care history explicit reload", () => {
  it("reloads the newest page after pagination while retaining existing entries during loading", async () => {
    const refreshed = deferred();
    const nextCursor = { ...cursor, id: "after-refresh" };
    vi.mocked(fetchCareLogPage)
      .mockResolvedValueOnce(page(["Bisheriger Eintrag"], cursor))
      .mockResolvedValueOnce(page(["Älterer Eintrag"]))
      .mockReturnValueOnce(refreshed.promise)
      .mockResolvedValueOnce(page(["Älterer Eintrag"]));
    const { rerender } = render(<AnimalHistory animal={{ id: "ward-1" }} revision={0} />);
    await screen.findByText("Bisheriger Eintrag");
    fireEvent.click(screen.getByRole("button", { name: "Ältere Einträge laden" }));
    await screen.findByText("Älterer Eintrag");
    const existing = screen.getByText("Bisheriger Eintrag");
    rerender(<AnimalHistory animal={{ id: "ward-1" }} revision={1} />);
    expect(screen.getByText("Bisheriger Eintrag")).toBe(existing);
    expect(screen.getByText("Älterer Eintrag")).toBeInTheDocument();
    expect(fetchCareLogPage).toHaveBeenLastCalledWith(client, "ward-1", null, 25, expect.any(AbortSignal));
    await act(async () => refreshed.resolve(page(["Neu gespeichert", "Bisheriger Eintrag"], nextCursor)));
    expect(screen.getByText("Neu gespeichert")).toBeInTheDocument();
    expect(screen.getAllByText("Bisheriger Eintrag")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Ältere Einträge laden" }));
    await screen.findByText("Älterer Eintrag");
    expect(fetchCareLogPage).toHaveBeenLastCalledWith(client, "ward-1", nextCursor, 25, expect.any(AbortSignal));
    expect(screen.getAllByRole("article")).toHaveLength(3);
    rerender(<AnimalHistory animal={{ id: "ward-1" }} revision={1} />);
    expect(fetchCareLogPage).toHaveBeenCalledTimes(4);
  });

  it("keeps existing entries on refresh failure and retries the newest page", async () => {
    vi.mocked(fetchCareLogPage)
      .mockResolvedValueOnce(page(["Gespeichert"]))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page(["Neu", "Gespeichert"]));
    const { rerender } = render(<AnimalHistory animal={{ id: "ward-1" }} />);
    await screen.findByText("Gespeichert");
    rerender(<AnimalHistory animal={{ id: "ward-1" }} revision={1} />);
    await screen.findByRole("alert");
    expect(screen.getByText("Gespeichert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    await screen.findByText("Neu");
    expect(fetchCareLogPage).toHaveBeenLastCalledWith(client, "ward-1", null, 25, expect.any(AbortSignal));
    expect(screen.getAllByText("Gespeichert")).toHaveLength(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("retries a failed older page without duplicating or discarding saved entries", async () => {
    vi.mocked(fetchCareLogPage)
      .mockResolvedValueOnce(page(["Gespeichert"], cursor))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page(["Älter"]));
    render(<AnimalHistory animal={{ id: "ward-1" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ältere Einträge laden" }));
    await screen.findByRole("alert");
    expect(screen.getByText("Gespeichert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    await screen.findByText("Älter");
    expect(fetchCareLogPage).toHaveBeenLastCalledWith(client, "ward-1", cursor, 25, expect.any(AbortSignal));
    expect(screen.getAllByText("Gespeichert")).toHaveLength(1);
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("aborts an in-flight older page when refreshed and ignores its late result", async () => {
    const older = deferred();
    vi.mocked(fetchCareLogPage)
      .mockResolvedValueOnce(page(["Gespeichert"], cursor))
      .mockReturnValueOnce(older.promise)
      .mockResolvedValueOnce(page(["Neu", "Gespeichert"]));
    const { rerender } = render(<AnimalHistory animal={{ id: "ward-1" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ältere Einträge laden" }));
    const signal = vi.mocked(fetchCareLogPage).mock.calls[1][4]!;
    rerender(<AnimalHistory animal={{ id: "ward-1" }} revision={1} />);
    await screen.findByText("Neu");
    expect(signal.aborted).toBe(true);
    await act(async () => older.resolve(page(["Veraltete Antwort"])));
    expect(screen.queryByText("Veraltete Antwort")).not.toBeInTheDocument();
    expect(screen.getByText("Neu")).toBeInTheDocument();
  });

  it("isolates animal changes and cancels outstanding requests on unmount", async () => {
    const old = deferred();
    const current = deferred();
    vi.mocked(fetchCareLogPage)
      .mockResolvedValueOnce(page(["Tier eins"], cursor))
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(current.promise)
      .mockReturnValueOnce(new Promise(() => {}));
    const { rerender, unmount } = render(<AnimalHistory animal={{ id: "ward-1" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ältere Einträge laden" }));
    const oldSignal = vi.mocked(fetchCareLogPage).mock.calls[1][4]!;
    rerender(<AnimalHistory animal={{ id: "ward-2" }} />);
    expect(screen.queryByText("Tier eins")).not.toBeInTheDocument();
    expect(oldSignal.aborted).toBe(true);
    expect(fetchCareLogPage).toHaveBeenLastCalledWith(client, "ward-2", null, 25, expect.any(AbortSignal));
    await act(async () => old.resolve(page(["Tier eins verspätet"])));
    expect(screen.queryByText("Tier eins verspätet")).not.toBeInTheDocument();
    await act(async () => current.resolve(page(["Tier zwei"])));
    expect(screen.getByText("Tier zwei")).toBeInTheDocument();
    rerender(<AnimalHistory animal={{ id: "ward-2" }} revision={1} />);
    await waitFor(() => expect(fetchCareLogPage).toHaveBeenCalledTimes(4));
    const signal = vi.mocked(fetchCareLogPage).mock.calls[3][4]!;
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
