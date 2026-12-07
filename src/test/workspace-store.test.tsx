import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWorkspaceData } from "@/components/workspace/useWorkspaceData";
import { fetchMyWards, type WardRow } from "@/lib/care-logs";
import { addDuty, fetchDuties } from "@/lib/duties";
import { fetchWardInterests } from "@/lib/shelters";
import type { Duty } from "@/lib/dashboard-data";
import type { WardInterest } from "@/lib/types";

vi.mock("@/hooks/auth-context", () => ({ useAuth: () => auth }));
vi.mock("@/integrations/external/supabase", () => ({ useExternalSupabase: () => client }));
vi.mock("@/lib/care-logs", () => ({ fetchMyWards: vi.fn(), fetchLiveSentinelProfile: vi.fn().mockResolvedValue({ enclosures: [] }) }));
vi.mock("@/lib/duties", () => ({ fetchDuties: vi.fn(), addDuty: vi.fn(), setDutyDone: vi.fn() }));
vi.mock("@/lib/shelters", () => ({ fetchMyShelter: vi.fn().mockResolvedValue({ id: "shelter" }), fetchShelterWards: vi.fn().mockResolvedValue([]), fetchWardsByRegion: vi.fn().mockResolvedValue([]), fetchWardInterests: vi.fn(), fetchMyWardInterests: vi.fn().mockResolvedValue([]), setInterestStatus: vi.fn() }));
vi.mock("@/lib/ward-assignment-requests", () => ({ fetchMyWardAssignmentRequests: vi.fn().mockResolvedValue([]), respondToWardAssignmentRequest: vi.fn() }));
vi.mock("@/lib/messages", () => ({ fetchUnreadMessageCount: vi.fn().mockResolvedValue(0), markMessagesRead: vi.fn() }));

const auth = { user: { id: "owner" }, role: "einrichtung", isEinrichtung: true };
const client = { from: vi.fn() };
const task: Duty = { id: "saved-task", title: "Saved task", priority: "normal", category: "Termin", due: "Heute", dueIso: "2026-12-07", done: false };
const taskInput = { title: task.title, priority: task.priority, category: task.category, dueIso: task.dueIso, caseCode: null };
const animal: WardRow = { owner_id: "owner", id: "ward", case_code: "WARD", common_name: "Tier", scientific_name: null, cites_listing: null, age_estimate: null, region: "Berlin", status: "available", images: [] };

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<Value>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.role = "einrichtung";
  auth.isEinrichtung = true;
  vi.mocked(fetchMyWards).mockReset().mockResolvedValue([animal]);
  vi.mocked(fetchDuties).mockReset().mockResolvedValue([]);
  vi.mocked(fetchWardInterests).mockReset().mockResolvedValue([]);
  vi.mocked(addDuty).mockReset().mockImplementation(async () => {
    vi.mocked(fetchDuties).mockResolvedValue([task]);
    return task;
  });
});
afterEach(cleanup);

describe("workspace store consistency", () => {
  it("rejects unauthorized writes before accessing the database or uploading photos", async () => {
    auth.role = "sentinel";
    auth.isEinrichtung = false;
    const { result } = renderHook(() => useWorkspaceData("/workspace/wards"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const payload = { case_code: "NEW", common_name: "Tier", background: "", care_requirements: "", space_requirements: "" };
    await expect(result.current.saveAnimal(payload, [])).rejects.toThrow("freigegebener Zugang");
    await expect(result.current.saveAnimal(payload, [], "inaccessible")).rejects.toThrow("nicht bearbeiten");
    await expect(result.current.setAnimalStatus("inaccessible", "available")).rejects.toThrow("nicht bearbeiten");
    await expect(result.current.assignOwner(animal.id, "another-sentinel")).rejects.toThrow("direkte Zuweisung");
    expect(client.from).not.toHaveBeenCalled();
  });

  it.each([false, true])("discards obsolete aggregate completion after a committed mutation (failure=%s)", async fail => {
    const { result } = renderHook(() => useWorkspaceData("/workspace"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const pending = deferred<WardInterest[]>();
    vi.mocked(fetchWardInterests).mockImplementationOnce(() => pending.promise);
    act(() => result.current.reload());
    await waitFor(() => expect(fetchWardInterests).toHaveBeenCalledTimes(2));
    await act(async () => { await result.current.saveTask(taskInput); });
    expect(result.current.duties).toEqual([task]);
    await act(async () => { if (fail) pending.reject(new Error("obsolete failure")); else pending.resolve([]); });
    await waitFor(() => expect(fetchWardInterests).toHaveBeenCalledTimes(3));
    expect(result.current.duties).toEqual([task]);
    expect(result.current.error).toBeNull();
    expect(result.current.refreshError).toBeNull();
  });

  it("revalidates retained-editor changes on return to a workspace route", async () => {
    const { result, rerender } = renderHook(({ route }) => useWorkspaceData(route), { initialProps: { route: "/workspace/wards/advanced" } });
    await waitFor(() => expect(result.current.animals[0]?.status).toBe("available"));
    vi.mocked(fetchMyWards).mockResolvedValue([{ ...animal, status: "withdrawn", quarantine_status: "in_quarantine" }]);
    rerender({ route: "/workspace/wards" });
    await waitFor(() => expect(result.current.animals[0]?.status).toBe("withdrawn"));
    expect(result.current.animals[0]?.quarantine_status).toBe("in_quarantine");
  });

  it.each(["focus", "online"])("refreshes external changes on %s without unmounting loaded forms", async event => {
    const { result } = renderHook(() => useWorkspaceData("/workspace/wards"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const pending = deferred<WardRow[]>();
    vi.mocked(fetchMyWards).mockImplementationOnce(() => pending.promise);
    act(() => window.dispatchEvent(new Event(event)));
    expect(result.current.loading).toBe(false);
    expect(result.current.animals[0]?.status).toBe("available");
    await act(async () => pending.resolve([{ ...animal, status: "withdrawn" }]));
    await waitFor(() => expect(result.current.animals[0]?.status).toBe("withdrawn"));
  });

  it("keeps drafts mounted and exposes background refresh failures separately", async () => {
    const { result } = renderHook(() => useWorkspaceData("/workspace/wards"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    vi.mocked(fetchMyWards).mockRejectedValueOnce(new Error("Offline"));
    act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(result.current.refreshError).toBe("Offline"));
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.animals[0]?.id).toBe(animal.id);
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.refreshError).toBeNull());
  });

  it("discards a previous route's delayed response", async () => {
    const pending = deferred<WardRow[]>();
    vi.mocked(fetchMyWards).mockImplementationOnce(() => pending.promise);
    const { result, rerender } = renderHook(({ route }) => useWorkspaceData(route), { initialProps: { route: "/workspace/wards/advanced" } });
    vi.mocked(fetchMyWards).mockResolvedValue([{ ...animal, status: "withdrawn" }]);
    rerender({ route: "/workspace/wards" });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => pending.resolve([animal]));
    expect(result.current.animals[0]?.status).toBe("withdrawn");
  });
});
