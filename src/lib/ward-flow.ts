import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type WardFlowRow = Database["public"]["Tables"]["ward_flow_events"]["Row"];
export type WardFlowEvent = Omit<WardFlowRow, "details"> & { details: Record<string, string> };

export async function fetchWardFlow(client: SupabaseClient<Database>, wardId: string): Promise<WardFlowEvent[]> {
  const { data, error } = await client
    .from("ward_flow_events")
    .select("id,ward_id,kind,actor_id,actor_name,owner_before,owner_after,details,occurred_at")
    .eq("ward_id", wardId)
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map(row => {
    const details: Record<string, string> = {};
    if (row.details && typeof row.details === "object" && !Array.isArray(row.details)) {
      for (const [key, value] of Object.entries(row.details)) {
        if (typeof value === "string") details[key] = value;
      }
    }
    return { ...row, details };
  });
}
