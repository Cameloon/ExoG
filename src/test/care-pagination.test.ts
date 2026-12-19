import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { addCareLog, fetchCareLogPage, fetchAllCareLogs, fetchFeedingStats30d } from "@/lib/care-logs";

function fixture(count = 105) {
  const rows = Array.from({ length: count }, (_, i) => ({
    id: `00000000-0000-0000-0000-${String(1000-i).padStart(12,"0")}`,
    ward_id: "ward", author_name: "Sentinel", type: "Beobachtung", note: "Note",
    rationale: "Reason", metrics: {}, hash: `hash-${i}`, created_at: "2026-01-01T12:00:00+00:00",
  }));
  const requests: URL[] = [];
  const client = createClient<Database>("https://test.example", "test-key", {
    auth: { persistSession: false },
    global: { fetch: async (input) => {
      const url = new URL(String(input)); requests.push(url);
      const filter = url.searchParams.get("or");
      const before = filter?.match(/id\.lt\.([\w-]+)/)?.[1];
      const result = rows.filter(row => !before || row.id < before).slice(0, Number(url.searchParams.get("limit")));
      return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
    } },
  });
  return { client, requests, rows };
}

describe("care history pagination", () => {
  it("appends through the lock/hash RPC and returns the server's stored record", async () => {
    const calls: { path: string; method: string; body: unknown }[] = [];
    const client = createClient<Database>("https://test.example", "test-key", {
      auth: { persistSession: false },
      global: { fetch: async (input, init) => {
        calls.push({ path: new URL(String(input)).pathname, method: init?.method ?? "GET", body: JSON.parse(String(init?.body)) });
        return new Response(JSON.stringify([{
          id: "stored-id", ward_id: "ward", author_name: "Stored author", type: "Beobachtung",
          note: "Stored note", rationale: "Stored rationale", metrics: { tempC: 28 },
          hash: "server-chain-hash", created_at: "2026-12-06T09:00:00Z",
        }]), { headers: { "Content-Type": "application/json" } });
      } },
    });
    const saved = await addCareLog(client, {
      wardId: "ward", authorName: "Sentinel", type: "Beobachtung", note: "Note", rationale: "Reason", metrics: { tempC: 28 },
    });
    expect(calls).toEqual([{
      path: "/rest/v1/rpc/append_care_log", method: "POST",
      body: { p_ward_id: "ward", p_author_name: "Sentinel", p_type: "Beobachtung", p_note: "Note", p_rationale: "Reason", p_metrics: { tempC: 28 } },
    }]);
    expect(saved).toMatchObject({ author: "Stored author", note: "Stored note", rationale: "Stored rationale", signature: "server-chain-hash", metrics: { tempC: 28 } });
  });

  it("loads only the visible page and walks tied timestamps without duplicates", async () => {
    const {client, requests} = fixture();
    const first = await fetchCareLogPage(client,"ward");
    expect(requests).toHaveLength(1);
    expect(first.logs).toHaveLength(50);
    expect(first.next).not.toBeNull();
    const second = await fetchCareLogPage(client,"ward",first.next);
    expect(second.logs).toHaveLength(50);
    expect(new Set([...first.logs,...second.logs].map(log=>log.signature)).size).toBe(100);
    expect(requests[1].searchParams.get("order")).toBe("created_at.desc,id.desc");
  });
  it("counts every feeding across tied timestamps and cancels abandoned requests", async () => {
    const { client, requests } = fixture(405);
    expect(await fetchFeedingStats30d(client, "ward")).toEqual({ accepted: 0, partial: 0, refused: 0, withoutResult: 405 });
    expect(requests).toHaveLength(3);
    expect(requests[1].searchParams.get("order")).toBe("created_at.desc,id.desc");
    expect(requests[1].searchParams.get("or")).toContain("id.lt.");
    const controller = new AbortController(); controller.abort();
    await expect(fetchFeedingStats30d(client, "ward", controller.signal)).rejects.toBeDefined();
    expect(requests).toHaveLength(3);
  });
  it("exports the complete history and supports cancellation", async () => {
    const {client, rows} = fixture();
    const logs = await fetchAllCareLogs(client,"ward",50);
    expect(logs).toHaveLength(rows.length);
    expect(new Set(logs.map(log=>log.signature)).size).toBe(rows.length);
    const controller = new AbortController(); controller.abort();
    await expect(fetchAllCareLogs(client,"ward",50,controller.signal)).rejects.toBeDefined();
  });
});
