import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ClipboardList, MessageSquare, ShieldCheck } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/auth-context";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchDuties } from "@/lib/duties";
import { fetchUnreadMessageCount } from "@/lib/messages";
import { fetchMyWardAssignmentRequests } from "@/lib/ward-assignment-requests";
import type { Duty } from "@/lib/dashboard-data";
import { WorkspaceLink as Link } from "./WorkspaceLink";

const weekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
type CalendarPreview = { day: number; anchorX: number; anchorY: number; left: number; top: number; width: number; height: number; side: "left" | "right" };
const priorityRank = (duty: Duty) => duty.priority === "kritisch" ? 3 : duty.priority === "hoch" ? 2 : 1;
const dayTone = (items: Duty[], now: Date) => {
  if (items.some((item) => priorityRank(item) === 3 || Date.parse(item.dueIso) < now.getTime())) return "critical";
  if (items.some((item) => priorityRank(item) === 2)) return "high";
  return "normal";
};

export function WorkspaceSidebarBoard() {
  const auth = useAuth();
  const client = useExternalSupabase();
  const location = useLocation();
  const navigate = useNavigate();
  const [duties, setDuties] = useState<Duty[]>([]);
  const [requests, setRequests] = useState(0);
  const [unread, setUnread] = useState(0);
  const [preview, setPreview] = useState<CalendarPreview | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const calendarRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const userId = auth.user?.id;
  const canMessage = auth.isAdmin || auth.isBehoerde || auth.isSentinel;

  useEffect(() => {
    if (!userId || auth.role === "user") return;
    let live = true;
    const load = () => {
      void Promise.allSettled([
        fetchDuties(client, userId),
        auth.isSentinel ? fetchMyWardAssignmentRequests(client, userId) : Promise.resolve([]),
        canMessage ? fetchUnreadMessageCount(client, userId) : Promise.resolve(0),
      ]).then(([nextDuties, nextRequests, nextUnread]) => {
        if (!live) return;
        if (nextDuties.status === "fulfilled") setDuties(nextDuties.value);
        if (nextRequests.status === "fulfilled") setRequests(nextRequests.value.length);
        if (nextUnread.status === "fulfilled") setUnread(nextUnread.value);
      });
    };
    load();
    window.addEventListener("workspace:board-refresh", load);
    return () => { live = false; window.removeEventListener("workspace:board-refresh", load); };
  }, [client, userId, auth.role, auth.isSentinel, canMessage, location.pathname]);
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); if (openTimer.current) clearTimeout(openTimer.current); }, []);
  useLayoutEffect(() => {
    if (!preview || !previewRef.current) return;
    const box = previewRef.current.getBoundingClientRect();
    const height = Math.round(box.height);
    const width = Math.round(box.width);
    const top = Math.max(12, Math.min(preview.anchorY - 28, window.innerHeight - height - 12));
    if (height !== preview.height || width !== preview.width || top !== preview.top) {
      setPreview((current) => current?.day === preview.day ? { ...current, top, width, height } : current);
    }
  }, [preview]);

  if (auth.role === "user") return null;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const soonEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7, 23, 59, 59, 999).getTime();
  const open = duties.filter((duty) => !duty.done);
  const overdue = open.filter((duty) => duty.dueIso && Date.parse(duty.dueIso) < Date.now());
  const dueSoon = open.filter((duty) => {
    const due = Date.parse(duty.dueIso);
    return Boolean(duty.dueIso) && !Number.isNaN(due) && due >= todayStart && due <= soonEnd;
  });

  const year = now.getFullYear();
  const month = now.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dueDays = new Map<number, Duty[]>();
  for (const duty of open) {
    const due = new Date(duty.dueIso);
    if (!duty.dueIso || Number.isNaN(due.getTime()) || due.getFullYear() !== year || due.getMonth() !== month) continue;
    const day = due.getDate();
    dueDays.set(day, [...(dueDays.get(day) ?? []), duty]);
  }
  const monthLabel = now.toLocaleDateString("de-DE", { month: "long", year: "numeric" });
  const stopClose = () => { if (closeTimer.current) clearTimeout(closeTimer.current); closeTimer.current = null; };
  const stopOpen = () => { if (openTimer.current) clearTimeout(openTimer.current); openTimer.current = null; };
  const scheduleClose = () => { stopClose(); closeTimer.current = setTimeout(() => setPreview(null), 140); };
  const showPreview = (day: number, target: HTMLElement) => {
    stopOpen(); stopClose();
    const rect = target.getBoundingClientRect();
    const calendar = calendarRef.current?.getBoundingClientRect() ?? rect;
    const panelWidth = 282;
    const side = calendar.right + panelWidth + 24 < window.innerWidth ? "right" : "left";
    const left = side === "right" ? calendar.right + 12 : Math.max(12, calendar.left - panelWidth - 12);
    setPreview({ day, left, top: rect.top, anchorX: side === "right" ? rect.right : rect.left, anchorY: rect.top + rect.height / 2, width: panelWidth, height: 0, side });
  };
  const scheduleOpen = (day: number, target: HTMLElement) => {
    // Touch browsers synthesize hover when the menu trigger and a calendar cell
    // occupy the same screen position. Hover previews are desktop-pointer only.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    stopOpen(); stopClose(); setPreview(null);
    openTimer.current = setTimeout(() => { if (target.isConnected) showPreview(day, target); }, 500);
  };
  const leaveDay = () => { stopOpen(); scheduleClose(); };
  const openDayTasks = (day: number) => {
    const first = [...(dueDays.get(day) ?? [])].sort((a, b) => priorityRank(b) - priorityRank(a) || Date.parse(a.dueIso) - Date.parse(b.dueIso))[0];
    if (!first) return;
    stopOpen(); stopClose(); setPreview(null);
    navigate(`/workspace?duty=${encodeURIComponent(first.id)}`);
  };
  const previewItems = preview ? [...(dueDays.get(preview.day) ?? [])].sort((a, b) => priorityRank(b) - priorityRank(a) || Date.parse(a.dueIso) - Date.parse(b.dueIso)) : [];
  const leaderEdgeX = preview ? preview.side === "right" ? preview.left : preview.left + preview.width : 0;
  const leaderEdgeY = preview ? Math.max(preview.top + 16, Math.min(preview.anchorY, preview.top + preview.height - 16)) : 0;

  return (
    <section className="workspace-board" aria-label="Meldungen und Termine">
      <h2 className="workspace-board-title">Meldungen</h2>
      <div className="workspace-board-list">
        {auth.isSentinel && <Link to="/workspace/authority" className="workspace-board-link"><ShieldCheck aria-hidden="true" /><span>Behördenanfragen</span><strong className={requests ? "is-alert" : ""}>{requests}</strong></Link>}
        {canMessage && <Link to="/workspace/messages" className="workspace-board-link"><MessageSquare aria-hidden="true" /><span>Nachrichten</span><strong className={unread ? "is-alert" : ""}>{unread}</strong></Link>}
        <Link to="/workspace" className="workspace-board-link"><ClipboardList aria-hidden="true" /><span>Aufgaben offen</span><strong className={overdue.length ? "is-alert" : ""}>{open.length}</strong></Link>
        <Link to="/workspace" className="workspace-board-link"><CalendarDays aria-hidden="true" /><span>Heute & demnächst</span><strong>{dueSoon.length}</strong></Link>
      </div>
      <div className="workspace-mini" ref={calendarRef} aria-label={`Kalender ${monthLabel}`}>
        <div className="workspace-mini-head"><span>{monthLabel}</span>{overdue.length > 0 && <span className="is-alert">{overdue.length} überfällig</span>}</div>
        <div className="workspace-mini-grid">
          {weekdays.map((day) => <span key={day} className="workspace-mini-weekday" aria-hidden="true">{day}</span>)}
          {Array.from({ length: offset }, (_, index) => <span key={`pad-${index}`} className="workspace-mini-day is-empty" />)}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;
            const items = dueDays.get(day) ?? [];
            const hasDue = items.length > 0;
            const isToday = day === now.getDate();
            const tone = hasDue ? dayTone(items, now) : null;
            const label = new Date(year, month, day).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
            return <button key={day} type="button" aria-current={isToday ? "date" : undefined} aria-label={`${label}: ${hasDue ? `${items.length} ${items.length === 1 ? "Aufgabe oder Termin" : "Aufgaben oder Termine"}, ${tone === "critical" ? "kritisch oder überfällig" : tone === "high" ? "hoch" : "normal"}` : "Keine Aufgaben und Termine"}`} aria-expanded={preview?.day === day} aria-describedby={preview?.day === day ? "workspace-calendar-preview" : undefined} className={`workspace-mini-day${hasDue ? ` has-due is-${tone}` : " is-clear"}${isToday ? " is-today" : ""}`} onMouseEnter={event => scheduleOpen(day, event.currentTarget)} onMouseLeave={leaveDay} onFocus={event => showPreview(day, event.currentTarget)} onBlur={leaveDay} onClick={() => openDayTasks(day)} onKeyDown={event => { if (event.key === "Escape") { stopOpen(); stopClose(); setPreview(null); } }}>{day}</button>;
          })}
        </div>
      </div>
      {preview && createPortal(<><svg className="workspace-calendar-leader" aria-hidden="true"><path d={`M ${preview.anchorX} ${preview.anchorY} L ${leaderEdgeX} ${leaderEdgeY}`} /></svg><aside ref={previewRef} id="workspace-calendar-preview" role="tooltip" className="workspace-calendar-preview" style={{ left: preview.left, top: preview.top }} onMouseEnter={stopClose} onMouseLeave={scheduleClose}>
        <div className="workspace-calendar-preview-head"><strong>{new Date(year, month, preview.day).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}</strong><span>{previewItems.length} {previewItems.length === 1 ? "Eintrag" : "Einträge"}</span></div>
        {previewItems.length > 0 ? <ul>{previewItems.slice(0, 4).map(item => <li key={item.id}><span className={`workspace-calendar-priority is-${dayTone([item], now)}`} aria-hidden="true" /><div><strong>{item.title}</strong><small>{item.category === "Termin" ? "Termin" : "Aufgabe"} · {new Date(item.dueIso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}{item.caseId ? ` · ${item.caseId}` : ""}</small></div></li>)}</ul> : <p className="workspace-calendar-empty">Keine Aufgaben und Termine</p>}
        {previewItems.length > 4 && <p>+ {previewItems.length - 4} weitere {previewItems.length - 4 === 1 ? "Eintrag" : "Einträge"}</p>}
      </aside></>, document.body)}
    </section>
  );
}
