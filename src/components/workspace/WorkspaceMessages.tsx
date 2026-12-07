import { useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { useAuth } from "@/hooks/auth-context";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchMessageContacts, fetchMyMessages, sendMessage, type Message, type MessageContact } from "@/lib/messages";
import { useWorkspace } from "./useWorkspaceData";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AppFeedback } from "@/components/AppFeedback";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import { WorkspaceSelect } from "./WorkspaceSelect";
import "./messages.css";

const roleLabel: Record<string, string> = { sentinel: "Pflegestelle", behoerde: "Behörde", admin: "Administration" };

export default function WorkspaceMessages() {
  const auth = useAuth();
  const client = useExternalSupabase();
  const data = useWorkspace();
  const me = auth.user?.id ?? "";
  const allowed = auth.isAdmin || auth.isBehoerde || auth.isSentinel;
  const [contacts, setContacts] = useState<MessageContact[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const [retry, setRetry] = useState(0);
  const logRef = useRef<HTMLDivElement>(null);
  useWorkspaceDraft(Boolean(text.trim()), sending);

  useEffect(() => {
    if (!allowed || !me) { setLoading(false); return; }
    let live = true;
    setLoading(true);
    setLoadError("");
    void Promise.all([fetchMessageContacts(client), fetchMyMessages(client, me)])
      .then(([nextContacts, nextMessages]) => {
        if (!live) return;
        setContacts(nextContacts);
        setMessages(nextMessages);
      })
      .catch(() => {
        if (live) setLoadError("Nachrichten konnten nicht geladen werden. Ist die Datenbankmigration 00045 bereits ausgeführt?");
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [allowed, client, me, retry]);

  const contactsById = useMemo(() => new Map(contacts.map((contact) => [contact.user_id, contact])), [contacts]);
  const threads = useMemo(() => {
    const map = new Map<string, { id: string; last: number; unread: number; messages: Message[] }>();
    for (const message of messages) {
      const other = message.sender_id === me ? message.recipient_id : message.sender_id;
      if (!other || other === me) continue;
      const thread = map.get(other) ?? { id: other, last: 0, unread: 0, messages: [] };
      thread.messages.push(message);
      thread.last = Math.max(thread.last, Date.parse(message.created_at) || 0);
      if (message.recipient_id === me && !message.read_at) thread.unread += 1;
      map.set(other, thread);
    }
    for (const thread of map.values()) thread.messages.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    return [...map.values()].sort((a, b) => b.last - a.last);
  }, [messages, me]);

  const nameOf = (id: string) => contactsById.get(id)?.display_name ?? id;
  const activeContact = activeId ? contactsById.get(activeId) : undefined;
  const activeThread = threads.find((thread) => thread.id === activeId);

  const openThread = (id: string) => {
    if (!id || id === activeId) return true;
    if (text.trim() && !window.confirm("Nicht gesendete Nachricht verwerfen?")) return false;
    setText("");
    setSendError("");
    setActiveId(id);
    const unreadIds = messages
      .filter((message) => message.sender_id === id && message.recipient_id === me && !message.read_at)
      .map((message) => message.id);
    if (!unreadIds.length) return true;
    const readAt = new Date().toISOString();
    setMessages((old) => old.map((message) => unreadIds.includes(message.id) ? { ...message, read_at: readAt } : message));
    void data.readMessages(unreadIds).catch(() => { /* the unread badge may stay; sending is unaffected */ });
    return true;
  };

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [activeId, messages.length]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeId || !text.trim() || sending) return;
    setSending(true);
    setSendError("");
    try {
      const message = await sendMessage(client, me, activeId, text);
      setMessages((old) => [...old, message]);
      setText("");
    } catch {
      setSendError("Nachricht wurde nicht gesendet. Dein Text bleibt erhalten.");
    } finally {
      setSending(false);
    }
  };

  if (!allowed) return <AppFeedback title="Nachrichten nicht verfügbar" message="Interner Austausch steht freigegebenen Pflegestellen, Behörden und der Administration zur Verfügung." />;

  return <div className="desk messages">
    <header className="desk-heading"><div><h1>Nachrichten</h1><p>Interner Austausch zwischen Pflegestellen, Behörden und Administration. Nachrichten verlassen die Anwendung nicht.</p></div></header>
    {loadError ? <AppFeedback title="Nachrichten nicht verfügbar" message={loadError} onRetry={() => setRetry((value) => value + 1)} /> : <div className="messages-layout">
      <section className="messages-sidebar" aria-label="Unterhaltungen">
        <label className="messages-new">Neue Nachricht an
          <WorkspaceSelect value={activeId ?? ""} onChange={(value) => { openThread(value); }}>
            <option value="">Kontakt wählen …</option>
            {contacts.map((contact) => <option key={contact.user_id} value={contact.user_id}>{contact.display_name} · {roleLabel[contact.role] ?? contact.role}</option>)}
            {activeId && !contactsById.has(activeId) && <option value={activeId}>{activeId}</option>}
          </WorkspaceSelect>
        </label>
        {loading ? <LoadingSnake compact label="Nachrichten laden" /> : threads.length ? <div className="messages-list">
          {threads.map((thread) => {
            const last = thread.messages[thread.messages.length - 1];
            return <button type="button" key={thread.id} className={`messages-thread${activeId === thread.id ? " is-active" : ""}`} onClick={() => openThread(thread.id)}>
              <span className="messages-thread-top"><strong>{nameOf(thread.id)}</strong>{thread.unread > 0 && <span className="messages-unread">{thread.unread} neu</span>}</span>
              <span className="messages-thread-preview">{last.body}</span>
              <span className="messages-thread-date">{new Date(last.created_at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}</span>
            </button>;
          })}
        </div> : <p className="messages-empty">Noch keine Unterhaltung. Wähle eine Kontaktperson, um zu schreiben.</p>}
      </section>
      <section className="messages-pane" aria-label="Nachrichtenverlauf">
        {activeId ? <>
          <header className="messages-pane-head">
            <div><h2>{nameOf(activeId)}</h2><p>{activeContact ? [roleLabel[activeContact.role] ?? activeContact.role, activeContact.region].filter(Boolean).join(" · ") : "Kontakt"}</p></div>
          </header>
          <div className="messages-log" ref={logRef}>
            {activeThread?.messages.length ? activeThread.messages.map((message) => <article key={message.id} className={`messages-bubble${message.sender_id === me ? " is-mine" : ""}`}>
              <p>{message.body}</p>
              <small>{new Date(message.created_at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })} · {message.sender_id === me ? "gesendet" : "empfangen"}</small>
            </article>) : <p className="messages-empty">Noch keine Nachricht in dieser Unterhaltung.</p>}
          </div>
          <form className="messages-compose" onSubmit={send}>
            {sendError && <p role="alert" className="messages-send-error">{sendError}</p>}
            <label htmlFor="message-body">Nachricht</label>
            <Textarea id="message-body" rows={4} maxLength={5000} value={text} onChange={(event) => setText(event.target.value)} placeholder="Nachricht schreiben …" />
            <div className="messages-compose-actions">
              <span>{text.length} / 5000</span>
              <Button type="submit" disabled={sending || !text.trim()}><Send className="mr-2 h-4 w-4" />{sending ? "Wird gesendet …" : "Nachricht senden"}</Button>
            </div>
          </form>
        </> : <div className="messages-placeholder"><MessageSquare aria-hidden="true" /><h2>Unterhaltung wählen</h2><p>Wähle links eine Kontaktperson oder beginne eine neue Nachricht. Ungesendete Texte bleiben beim Wechsel nur nach Bestätigung erhalten.</p></div>}
      </section>
    </div>}
  </div>;
}
