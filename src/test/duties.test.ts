import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { addDuty, fetchDuties, type NewDuty } from "@/lib/duties";

const input: NewDuty = { ownerId: "owner", title: "Kontrolle", caseCode: null, category: "Klima", priority: "normal", dueIso: null };
function fixture(supportsExtensions: boolean) {
  const requests: { url: URL; body: Record<string, unknown> | null }[] = [];
  const client = createClient<Database>("https://test.example", "test-key", {
    auth: { persistSession: false },
    global: { fetch: async (url, init) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      requests.push({ url: new URL(String(url)), body });
      if (!supportsExtensions && body && ("reference_type" in body || "recurrence_days" in body)) {
        return new Response(JSON.stringify({ code: "PGRST204", message: "Unknown column" }), { status: 400 });
      }
      const row = { id: "duty", case_code: null, title: "Kontrolle", category: "Klima", priority: "normal", due_at: null, done: false, ...body };
      return new Response(JSON.stringify(body ? row : [row]), { headers: { "Content-Type": "application/json" } });
    } },
  });
  return { client, requests };
}

describe("duty schema compatibility", () => {
  it("reads and creates ordinary duties on a legacy schema without retrying", async () => {
    const { client, requests } = fixture(false);
    expect(await fetchDuties(client, "owner")).toMatchObject([{ id: "duty", recurrenceDays: undefined }]);
    expect(await addDuty(client, input)).toMatchObject({ id: "duty", done: false });
    expect(requests).toHaveLength(2);
    expect(requests[1].body).not.toHaveProperty("recurrence_days");
    expect(requests[1].body).not.toHaveProperty("reference_type");
  });
  it("preserves recurrence and references on supported schemas", async () => {
    const { client, requests } = fixture(true);
    expect(await addDuty(client, { ...input, recurrenceDays: 7, referenceType: "enclosure", referenceId: "A1", referenceLabel: "Anlage A1" }))
      .toMatchObject({ recurrenceDays: 7, referenceType: "enclosure", referenceId: "A1" });
    expect(requests).toHaveLength(1);
  });
  it("never silently drops unsupported recurrence or reference data", async () => {
    const { client, requests } = fixture(false);
    await expect(addDuty(client, { ...input, recurrenceDays: 7 })).rejects.toMatchObject({ code: "PGRST204" });
    await expect(addDuty(client, { ...input, referenceType: "enclosure", referenceId: "A1" })).rejects.toMatchObject({ code: "PGRST204" });
    expect(requests).toHaveLength(2);
  });
});
