import { useState } from "react";
import { Check, Plus, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDuty, setDutyDone } from "@/lib/duties";
import { localDateTime } from "@/lib/animal-workflow";
import type { Duty, DutyPriority } from "@/lib/dashboard-data";
import type { WorkspaceData } from "./useWorkspaceData";
import { useWorkspaceDraft } from "./useWorkspaceDraft";

export function WorkbenchTasks({ data, caseCode, targetDutyId, onSelect }: { data: WorkspaceData; caseCode?: string; targetDutyId?: string; onSelect?: (caseCode: string) => void }) {
  const [scope, setScope] = useState("open");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(localDateTime());
  const [animalCode, setAnimalCode] = useState(caseCode ?? "");
  const [category, setCategory] = useState<Duty["category"]>("Klima");
  const [priority, setPriority] = useState<DutyPriority>("normal");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [changed,setChanged]=useState(false);
  useWorkspaceDraft(changed || Boolean(title.trim()), busy || Boolean(pending));
  const visible = data.duties.filter(d => (!caseCode || d.caseId === caseCode) && (targetDutyId ? d.id === targetDutyId : scope === "done" ? d.done : !d.done && (scope !== "overdue" || Date.parse(d.dueIso) < Date.now()))).sort((a,b) => (Date.parse(a.dueIso) || Infinity) - (Date.parse(b.dueIso) || Infinity));
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || !title.trim() || !data.auth.user) return;
    setBusy(true); setError("");
    try {
      const saved = await addDuty(data.client, { ownerId: data.auth.user.id, title: title.trim(), caseCode: animalCode || null, category, priority, dueIso: due });
      data.setState(s => ({ ...s, duties: [saved, ...s.duties] }));
      window.dispatchEvent(new Event("workspace:board-refresh"));
      setTitle(""); setChanged(false); setCreating(false);
    } catch { setError("Aufgabe nicht gespeichert. Deine Angaben bleiben erhalten."); }
    finally { setBusy(false); }
  };
  const toggle = async (duty: Duty) => {
    if (pending) return; setPending(duty.id); setError("");
    try { await setDutyDone(data.client,duty.id,!duty.done); data.setState(s => ({ ...s, duties: s.duties.map(d => d.id === duty.id ? { ...d, done: !d.done } : d) })); }
    catch { setError("Aufgabe nicht geändert. Bitte erneut versuchen."); }
    finally { setPending(null); }
  };
  return <section className="wb-task-section" aria-label={caseCode ? "Aufgaben für dieses Tier" : "Aufgabenliste"}>
    <header className="wb-panel-heading"><h2>{caseCode ? "Aufgaben für dieses Tier" : "Aufgaben & Termine"}</h2><div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => { setCategory("Klima"); setCreating(!creating); }}><Plus className="mr-1 h-3.5 w-3.5" />Aufgabe</Button><Button size="sm" variant="ghost" onClick={() => { setCategory("Termin"); setCreating(true); }}><Plus className="mr-1 h-3.5 w-3.5" />Termin</Button></div></header>
    <div className="wb-task-filter"><label className="sr-only" htmlFor={`task-scope-${caseCode ?? "all"}`}>Aufgabenstatus</label><select id={`task-scope-${caseCode ?? "all"}`} value={scope} onChange={e => setScope(e.target.value)}><option value="open">Offen</option><option value="overdue">Überfällig</option><option value="done">Erledigt</option></select><span>{visible.length} {visible.length === 1 ? "Aufgabe" : "Aufgaben"}</span></div>
    {creating && <form className="wb-task-form" onSubmit={save} onChange={()=>setChanged(true)}><fieldset disabled={busy} className="grid gap-3"><label>{category === "Termin" ? "Termin" : "Aufgabe"} *<Input autoFocus required value={title} onChange={e => setTitle(e.target.value)} placeholder={category === "Termin" ? "Welcher Termin steht an?" : "Was ist zu erledigen?"} /></label><div className="grid gap-3 sm:grid-cols-2"><label>Tier<select aria-label="Tier" value={animalCode} onChange={e => setAnimalCode(e.target.value)}><option value="">Betriebliche Aufgabe</option>{data.animals.map(a => <option key={a.id} value={a.case_code}>{a.common_name}</option>)}</select></label><label>{category === "Termin" ? "Termin am" : "Fällig am"} *<Input required type="datetime-local" value={due} onChange={e => setDue(e.target.value)} /></label><label>Kategorie<select value={category} onChange={e => setCategory(e.target.value as Duty["category"])}>{["Fütterung","Medizin","Klima","Behörde","Reinigung","Übergabe","Termin"].map(c => <option key={c}>{c}</option>)}</select></label><label>Priorität<select value={priority} onChange={e => setPriority(e.target.value as DutyPriority)}>{["normal","hoch","kritisch"].map(p => <option key={p}>{p}</option>)}</select></label></div><Button type="submit">{busy ? "Speichert …" : category === "Termin" ? "Termin speichern" : "Aufgabe speichern"}</Button></fieldset></form>}
    {error && <p className="wb-inline-error" role="alert">{error}</p>}
    <div className="wb-task-list">{visible.map(d => <div className="wb-task" key={d.id}><button className="wb-complete" aria-label={`${d.done ? "Wieder öffnen" : "Erledigen"}: ${d.title}`} disabled={Boolean(pending)} onClick={() => void toggle(d)}>{d.done && <Check className="h-4 w-4" />}</button><div><strong>{d.title}</strong><p className={!d.done && Date.parse(d.dueIso) < Date.now() ? "text-destructive" : ""}><Clock className="h-3 w-3" />{d.due} · {d.priority}</p>{!caseCode && d.caseId && onSelect && <button className="wb-text-action" onClick={() => onSelect(d.caseId!)}>{d.caseId} · Tier anzeigen</button>}</div></div>)}</div>
    {!visible.length && <p className="wb-empty-inline">{scope === "done" ? "Noch keine erledigten Aufgaben in dieser Auswahl." : "Keine offenen Aufgaben in dieser Auswahl."}</p>}
  </section>;
}
