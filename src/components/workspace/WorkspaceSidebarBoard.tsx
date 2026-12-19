import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, MessageSquare, Plus, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchShelters } from "@/lib/shelters";
import type { Duty, DutyPriority } from "@/lib/dashboard-data";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "./useWorkspaceData";
import { WorkspaceSelect } from "./WorkspaceSelect";
import { WorkspaceLink as Link } from "./WorkspaceLink";

const weekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const taskCategories: Duty["category"][] = ["Fütterung", "Medizin", "Klima", "Behörde", "Reinigung", "Übergabe"];
type CalendarPreview = { day: number; anchorX: number; anchorY: number; left: number; top: number; width: number; height: number; side: "left" | "right" };
const priorityRank = (duty: Duty) => duty.priority === "kritisch" ? 3 : duty.priority === "hoch" ? 2 : 1;
const dayTone = (items: Duty[], now: Date) => {
  if (items.some((item) => priorityRank(item) === 3 || Date.parse(item.dueIso) < now.getTime())) return "critical";
  if (items.some((item) => priorityRank(item) === 2)) return "high";
  return "normal";
};

export function WorkspaceSidebarBoard() {
  // Same store as the desk: one duty list, fully paginated, no refresh event.
  const data = useWorkspace();
  const auth = data.auth;
  const navigate = useNavigate();
  const client = useExternalSupabase();
  const duties = data.duties;
  const requests = data.requests.length;
  const unread = data.unread;
  const [preview, setPreview] = useState<CalendarPreview | null>(null);
  const [pinnedDay, setPinnedDay] = useState<number | null>(null);
  const [createDay, setCreateDay] = useState<number | null>(null);
  const [createDate, setCreateDate] = useState<Date | null>(null);
  const [entryType, setEntryType] = useState<"Termin" | "Aufgabe">("Termin");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryTime, setEntryTime] = useState("09:00");
  const [entryCategory, setEntryCategory] = useState<Duty["category"]>("Klima");
  const [entryPriority, setEntryPriority] = useState<DutyPriority>("normal");
  const [entryRecurrence, setEntryRecurrence] = useState("");
  const [entryReference, setEntryReference] = useState("");
  const [entryBusy, setEntryBusy] = useState(false);
  const [entryError, setEntryError] = useState("");
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [view, setView] = useState(() => {
    const date = new Date();
    return { year: date.getFullYear(), month: date.getMonth() };
  });
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerDown = useRef(false);
  const calendarRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const canMessage = auth.isAdmin || auth.isBehoerde || auth.isSentinel;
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
  useEffect(() => {
    if (!preview) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!target) return;
      if (previewRef.current?.contains(target) || calendarRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('[role="dialog"]')) return;
      setPinnedDay(null);
      setPreview(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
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

  const year = view.year;
  const month = view.month;
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dueDays = new Map<number, Duty[]>();
  for (const duty of open) {
    const due = new Date(duty.dueIso);
    if (!duty.dueIso || Number.isNaN(due.getTime()) || due.getFullYear() !== year || due.getMonth() !== month) continue;
    const day = due.getDate();
    dueDays.set(day, [...(dueDays.get(day) ?? []), duty]);
  }
  const monthLabel = new Date(year, month, 1).toLocaleDateString("de-DE", { month: "long" });
  const stopClose = () => { if (closeTimer.current) clearTimeout(closeTimer.current); closeTimer.current = null; };
  const stopOpen = () => { if (openTimer.current) clearTimeout(openTimer.current); openTimer.current = null; };
  const closePreview = () => { stopOpen(); stopClose(); setPinnedDay(null); setPreview(null); };
  const scheduleClose = () => { stopClose(); if (pinnedDay !== null) return; closeTimer.current = setTimeout(() => setPreview(null), 140); };
  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    closePreview();
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };
  const showPreview = (day: number, target: HTMLElement) => {
    stopOpen(); stopClose();
    const rect = target.getBoundingClientRect();
    const calendar = calendarRef.current?.getBoundingClientRect() ?? rect;
    const panelWidth = 282;
    const side = calendar.right + panelWidth + 64 < window.innerWidth ? "right" : "left";
    const left = side === "right" ? calendar.right + 48 : Math.max(12, calendar.left - panelWidth - 48);
    setPreview({ day, left, top: rect.top, anchorX: side === "right" ? rect.right : rect.left, anchorY: rect.top + rect.height / 2, width: panelWidth, height: 0, side });
  };
  const scheduleOpen = (day: number, target: HTMLElement) => {
    // Touch browsers synthesize hover when the menu trigger and a calendar cell
    // occupy the same screen position. Hover previews are desktop-pointer only.
    if (pinnedDay !== null || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    stopOpen(); stopClose(); setPreview(null);
    openTimer.current = setTimeout(() => { if (target.isConnected) showPreview(day, target); }, 500);
  };
  const leaveDay = () => { stopOpen(); scheduleClose(); };
  const toggleDay = (day: number, target: HTMLElement) => {
    stopOpen(); stopClose();
    if (pinnedDay === day) { setPinnedDay(null); setPreview(null); return; }
    setPinnedDay(day);
    showPreview(day, target);
  };
  const openDuty = (id: string) => {
    closePreview();
    navigate(`/workspace?duty=${encodeURIComponent(id)}`);
  };
  const openCreate = (day: number) => {
    stopClose();
    setPinnedDay(day);
    setCreateDay(day);
    setCreateDate(new Date(year, month, day));
    setEntryType("Termin");
    setEntryTitle("");
    setEntryTime("09:00");
    setEntryCategory("Klima");
    setEntryPriority("normal");
    setEntryRecurrence("");
    setEntryReference("");
    setEntryError("");
  };
  const saveEntry = async (event: FormEvent) => {
    event.preventDefault();
    if (createDay === null || entryBusy || !entryTitle.trim() || !data.auth.user) return;
    const [hours, minutes] = entryTime.split(":").map(Number);
    const due = new Date(createDate?.getFullYear() ?? year, createDate?.getMonth() ?? month, createDate?.getDate() ?? createDay, hours || 0, minutes || 0);
    setEntryBusy(true);
    setEntryError("");
    try {
      const selected = references.find(item => item.value === entryReference);
      await data.saveTask({
        title: entryTitle.trim(),
        caseCode: selected?.caseCode ?? null,
        referenceType: selected?.type ?? null,
        referenceId: selected?.id ?? null,
        referenceLabel: selected?.label ?? null,
        category: entryType === "Termin" ? "Termin" : entryCategory,
        priority: entryPriority,
        recurrenceDays: entryType === "Aufgabe" && entryRecurrence ? Number(entryRecurrence) : null,
        dueIso: due.toISOString(),
      });
      setCreateDay(null);
    } catch {
      setEntryError("Eintrag nicht gespeichert. Deine Angaben bleiben erhalten.");
    } finally {
      setEntryBusy(false);
    }
  };
  const previewItems = preview ? [...(dueDays.get(preview.day) ?? [])].sort((a, b) => priorityRank(b) - priorityRank(a) || Date.parse(a.dueIso) - Date.parse(b.dueIso)) : [];
  const references = [
    ...data.animals.flatMap(animal => [
      { value: `animal:${animal.id}`, type: "animal" as const, id: animal.id, label: `${animal.common_name} · ${animal.case_code}`, caseCode: animal.case_code },
      { value: `record:${animal.id}`, type: "record" as const, id: animal.id, label: `Akte ${animal.case_code} · ${animal.common_name}`, caseCode: animal.case_code },
    ]),
    ...(data.profile?.enclosures ?? []).map(enclosure => ({ value: `enclosure:${enclosure.id}`, type: "enclosure" as const, id: enclosure.id, label: `${enclosure.id} · ${enclosure.type}`, caseCode: null })),
    ...(data.profile?.vetOnCall.name ? [{ value: "contact:vet", type: "contact" as const, id: "vet", label: `${data.profile.vetOnCall.name} · Tierarztkontakt`, caseCode: null }] : []),
    ...(data.shelter ? [{ value: `contact:${data.shelter.id}`, type: "contact" as const, id: data.shelter.id, label: `${data.shelter.name} · Einrichtung`, caseCode: null }] : []),
  ];
  const leaderEdgeX = preview ? preview.side === "right" ? preview.left : preview.left + preview.width : 0;
  const leaderEdgeY = preview ? Math.max(preview.top + 16, Math.min(preview.anchorY, preview.top + preview.height - 16)) : 0;

  return (
    <section className="workspace-board" aria-label="Meldungen und Termine">
      <h2 className="workspace-board-title">Meldungen</h2>
      {data.refreshError && <p role="status" className="text-xs text-muted-foreground">Aktualisierung fehlgeschlagen. Die zuletzt geladenen Daten bleiben sichtbar. <button type="button" className="underline" onClick={data.reload}>Erneut versuchen</button></p>}
      <div className="workspace-board-list">
        {auth.isSentinel && <Link to="/workspace/authority" className="workspace-board-link"><ShieldCheck aria-hidden="true" /><span>Behördenanfragen</span><strong className={requests ? "is-alert" : ""}>{requests}</strong></Link>}
        {canMessage && <Link to="/workspace/messages" className="workspace-board-link"><MessageSquare aria-hidden="true" /><span>Nachrichten</span><strong className={unread ? "is-alert" : ""}>{unread}</strong></Link>}
        <div className="workspace-board-link"><ClipboardList aria-hidden="true" /><span>Aufgaben offen</span><strong className={overdue.length ? "is-alert" : ""}>{open.length}</strong></div>
        <div className="workspace-board-link"><CalendarDays aria-hidden="true" /><span>Heute & demnächst</span><strong>{dueSoon.length}</strong></div>
      </div>
      <div className="workspace-mini" ref={calendarRef} aria-label={`Kalender ${monthLabel}`}>
        <div className="workspace-mini-head">
          <button type="button" className="workspace-mini-arrow" aria-label="Vorheriger Monat" onClick={() => shiftMonth(-1)}><ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /></button>
          <span className="workspace-mini-month">{monthLabel}</span>
          {yearPickerOpen ? <WorkspaceSelect aria-label="Jahr auswählen" className="workspace-mini-year-select" value={String(year)} onChange={value => { closePreview(); setView(current => ({ ...current, year: Number(value) })); setYearPickerOpen(false); }}><option value={String(year)}>{year}</option>{Array.from({ length: 41 }, (_, index) => new Date().getFullYear() - 20 + index).filter(optionYear => optionYear !== year).map(optionYear => <option key={optionYear} value={String(optionYear)}>{optionYear}</option>)}</WorkspaceSelect> : <button type="button" className="workspace-mini-year" aria-label={`Jahr ${year} ändern`} aria-expanded={yearPickerOpen} onClick={() => setYearPickerOpen(true)}>{year}</button>}
          <button type="button" className="workspace-mini-arrow" aria-label="Nächster Monat" onClick={() => shiftMonth(1)}><ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
        </div>
        {overdue.length > 0 && <p className="workspace-mini-overdue">{overdue.length} überfällig</p>}
        <div className="workspace-mini-grid">
          {weekdays.map((day) => <span key={day} className="workspace-mini-weekday" aria-hidden="true">{day}</span>)}
          {Array.from({ length: offset }, (_, index) => <span key={`pad-${index}`} className="workspace-mini-day is-empty" />)}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;
            const items = dueDays.get(day) ?? [];
            const hasDue = items.length > 0;
            const isToday = day === now.getDate() && month === now.getMonth() && year === now.getFullYear();
            const tone = hasDue ? dayTone(items, now) : null;
            const label = new Date(year, month, day).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
            return <button key={day} type="button" aria-current={isToday ? "date" : undefined} aria-haspopup="dialog" aria-label={`${label}: ${hasDue ? `${items.length} ${items.length === 1 ? "Aufgabe oder Termin" : "Aufgaben oder Termine"}, ${tone === "critical" ? "kritisch oder überfällig" : tone === "high" ? "hoch" : "normal"}` : "Keine Aufgaben und Termine"}`} aria-expanded={preview?.day === day} aria-describedby={preview?.day === day ? "workspace-calendar-preview" : undefined} className={`workspace-mini-day${hasDue ? ` has-due is-${tone}` : " is-clear"}${isToday ? " is-today" : ""}`} onMouseEnter={event => scheduleOpen(day, event.currentTarget)} onMouseLeave={leaveDay} onPointerDown={() => { pointerDown.current = true; }} onPointerUp={() => { pointerDown.current = false; }} onFocus={event => { if (!pointerDown.current && pinnedDay === null) showPreview(day, event.currentTarget); }} onBlur={leaveDay} onClick={event => toggleDay(day, event.currentTarget)} onKeyDown={event => { if (event.key === "Escape") closePreview(); }}>{day}</button>;
          })}
        </div>
      </div>
      {preview && createPortal(<><svg className="workspace-calendar-leader" aria-hidden="true"><path d={`M ${preview.anchorX} ${preview.anchorY} L ${leaderEdgeX} ${leaderEdgeY}`} /></svg><aside ref={previewRef} id="workspace-calendar-preview" role="dialog" data-pinned={pinnedDay === preview.day} aria-label={`Einträge am ${new Date(year, month, preview.day).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}`} className="workspace-calendar-preview" style={{ left: preview.left, top: preview.top }} onMouseEnter={stopClose} onMouseLeave={scheduleClose} onClick={event => { if (event.target instanceof Element && event.target.closest("button")) return; if (pinnedDay === preview.day) closePreview(); else { stopClose(); setPinnedDay(preview.day); } }}>
        <div className="workspace-calendar-preview-head">
          <div><strong>{new Date(year, month, preview.day).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}</strong><span>{previewItems.length} {previewItems.length === 1 ? "Eintrag" : "Einträge"}</span></div>
          <button type="button" className="workspace-calendar-add" aria-label="Termin oder Aufgabe für diesen Tag anlegen" title="Termin oder Aufgabe hinzufügen" onClick={event => { event.stopPropagation(); openCreate(preview.day); }}><Plus className="h-3.5 w-3.5" aria-hidden="true" /></button>
        </div>
        {previewItems.length > 0 ? <ul>{previewItems.slice(0, 4).map(item => <li key={item.id}><button type="button" className="workspace-calendar-item" onClick={event => { event.stopPropagation(); openDuty(item.id); }}><span className={`workspace-calendar-priority is-${dayTone([item], now)}`} aria-hidden="true" /><div><strong>{item.title}</strong><small>{item.category === "Termin" ? "Termin" : "Aufgabe"} · {new Date(item.dueIso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}{item.referenceLabel ? ` · ${item.referenceLabel}` : item.caseId ? ` · ${item.caseId}` : ""}</small></div></button></li>)}</ul> : <p className="workspace-calendar-empty">Keine Aufgaben und Termine</p>}
        {previewItems.length > 4 && <p>+ {previewItems.length - 4} weitere {previewItems.length - 4 === 1 ? "Eintrag" : "Einträge"}</p>}
      </aside></>, document.body)}
      <Dialog open={createDay !== null} onOpenChange={open => { if (!open) setCreateDay(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{entryType === "Termin" ? "Termin eintragen" : "Aufgabe eintragen"}</DialogTitle></DialogHeader>
          <form className="grid gap-4" onSubmit={saveEntry}>
            <p className="text-xs text-muted-foreground">{createDate?.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={entryType === "Termin" ? "default" : "outline"} onClick={() => setEntryType("Termin")}>Termin</Button>
              <Button type="button" variant={entryType === "Aufgabe" ? "default" : "outline"} onClick={() => setEntryType("Aufgabe")}>Aufgabe</Button>
            </div>
            <label className="grid gap-1 text-sm">Titel<Input autoFocus required value={entryTitle} onChange={event => setEntryTitle(event.target.value)} placeholder={entryType === "Termin" ? "Welcher Termin steht an?" : "Was ist zu erledigen?"} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">Zuordnen zu<WorkspaceSelect value={entryReference} onChange={setEntryReference}><option value="">Keine Zuordnung</option>{references.map(item => <option key={item.value} value={item.value}>{item.type === "animal" ? "Tier" : item.type === "record" ? "Akte" : item.type === "enclosure" ? "Anlage" : "Kontakt"}: {item.label}</option>)}</WorkspaceSelect></label>
              <label className="grid gap-1 text-sm">Uhrzeit<Input required type="time" value={entryTime} onChange={event => setEntryTime(event.target.value)} /></label>
              {entryType === "Aufgabe" && <label className="grid gap-1 text-sm">Kategorie<WorkspaceSelect value={entryCategory} onChange={value => setEntryCategory(value as Duty["category"])}>{taskCategories.map(category => <option key={category} value={category}>{category}</option>)}</WorkspaceSelect></label>}
              <label className="grid gap-1 text-sm">Priorität<WorkspaceSelect value={entryPriority} onChange={value => setEntryPriority(value as DutyPriority)}><option value="normal">Normal</option><option value="hoch">Hoch</option><option value="kritisch">Kritisch</option></WorkspaceSelect></label>
              {entryType === "Aufgabe" && <label className="grid gap-1 text-sm">Wiederholung<WorkspaceSelect value={entryRecurrence} onChange={setEntryRecurrence}><option value="">Einmalig</option><option value="1">Täglich</option><option value="7">Wöchentlich</option><option value="14">Alle 14 Tage</option><option value="30">Alle 30 Tage</option></WorkspaceSelect></label>}
            </div>
            {entryError && <p role="alert" className="text-sm text-destructive">{entryError}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateDay(null)}>Abbrechen</Button>
              <Button type="submit" disabled={entryBusy || !entryTitle.trim() || !data.auth.user}>{entryBusy ? "Speichert …" : "Speichern"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
