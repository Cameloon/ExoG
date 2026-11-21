import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Client = SupabaseClient<Database>;
type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
type ContactRow = Database["public"]["Functions"]["list_message_contacts"]["Returns"][number];

export type Message = MessageRow;
export type MessageContact = ContactRow;

const columns = "id, sender_id, recipient_id, body, read_at, created_at";

export async function fetchMyMessages(client: Client, userId: string): Promise<Message[]> {
  const { data, error } = await client
    .from("messages")
    .select(columns)
    .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as Message[];
}

export async function fetchUnreadMessageCount(client: Client, userId: string): Promise<number> {
  const { count, error } = await client
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function fetchMessageContacts(client: Client): Promise<MessageContact[]> {
  const { data, error } = await client.rpc("list_message_contacts");
  if (error) throw error;
  return data ?? [];
}

export async function sendMessage(client: Client, senderId: string, recipientId: string, body: string): Promise<Message> {
  const { data, error } = await client
    .from("messages")
    .insert({ sender_id: senderId, recipient_id: recipientId, body: body.trim() })
    .select(columns)
    .single();
  if (error) throw error;
  return data as Message;
}

export async function markMessagesRead(client: Client, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const { error } = await client
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .in("id", ids);
  if (error) throw error;
  window.dispatchEvent(new Event("workspace:board-refresh"));
}
