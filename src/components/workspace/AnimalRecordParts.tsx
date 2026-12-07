import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, FileText, HandHeart, Plus, ShieldCheck } from "lucide-react";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { managesAnimal, type WorkspaceData, type WorkspaceAnimal } from "./useWorkspaceData";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import { SentinelPicker } from "@/components/SentinelPicker";
import { fetchSentinels } from "@/lib/sentinel-directory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EnclosureSlot } from "@/lib/dashboard-data";
import { ENCLOSURE_TYPES, ENCLOSURE_STATUSES, assignWardToEnclosure } from "@/lib/enclosures";
import { plural } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { WorkspaceAuthorityCase } from "./WorkspaceAuthorityCase";
import { WorkspaceSelect } from "./WorkspaceSelect";
export { AnimalHistory } from "./WorkspaceCareHistory";
import "./desk.css";
const statusLabels: Record<string, string> = { available: "Verfügbar", under_review: "In Prüfung", placed: "Platziert", withdrawn: "Zurückgezogen" };
const quarantineLabels: Record<string, string> = { unknown: "Noch ungeklärt", in_quarantine: "In Quarantäne", quarantine_safe: "Als sicher dokumentiert", suspected: "Verdacht / erkrankt" };
const interestLabels: Record<string, string> = { open: "Offen", shortlisted: "In Auswahl", matched: "Bestätigt", declined: "Abgelehnt", withdrawn: "Zurückgezogen" };
const animalHref = (a: WorkspaceAnimal) => `/workspace/wards/${encodeURIComponent(a.id)}`;
const COMMON_ENCLOSURE_SIZES = ["40x30x30", "60x40x40", "60x45x45", "80x40x40", "80x50x50", "100x50x50", "100x60x60", "120x60x60", "150x60x60", "150x80x80", "200x80x80"];
const normalizeSize = (value: string) => value.trim().replace(/\s*[xX×]\s*/g, "x");
const sizeLabel = (value: string) => normalizeSize(value).replace(/x/g, " × ");
function EnclosureSizeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const preset = COMMON_ENCLOSURE_SIZES.includes(normalizeSize(value)) ? normalizeSize(value) : "";
  const [custom, setCustom] = useState(!preset);
  return <label>Maße in cm
    <WorkspaceSelect value={custom ? "" : preset} onChange={next => { setCustom(!next); onChange(next); }}>
      <option value="">Eigene Eingabe</option>
      {COMMON_ENCLOSURE_SIZES.map(size => <option key={size} value={size}>{sizeLabel(size)}</option>)}
    </WorkspaceSelect>
    {custom && <Input required inputMode="numeric" aria-label="Eigene Maße (Länge x Breite x Höhe)" pattern="[0-9]+\s*[xX×]\s*[0-9]+\s*[xX×]\s*[0-9]+" title="Format: ZahlxZahlxZahl, z. B. 120x60x60" placeholder="z. B. 120x60x60" value={value} onChange={event => onChange(event.target.value)} />}
  </label>;
}
function Heading({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return <header className="desk-heading"><div><h1>{title}</h1><p>{description}</p></div>{children && <div className="desk-heading-actions">{children}</div>}</header>;
}
function Empty({ title, children }: { title: string; children: React.ReactNode }) { return <div className="desk-empty"><h2>{title}</h2>{children}</div>; }
export function AnimalPlacement({ data, animal }: { data: WorkspaceData; animal: WorkspaceAnimal }) {
  const client = useExternalSupabase();
  const canManage = managesAnimal(data, animal);
  const [assignTo, setAssignTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  const interests = data.interests.filter(i => i.ward_id === animal.id);
  useWorkspaceDraft(Boolean(assignTo), busy);
  useEffect(() => {
    const ids = Array.from(new Set([...data.interests.filter(i => i.ward_id === animal.id).map(i => i.applicant_id), ...(animal.owner_id ? [animal.owner_id] : [])]));
    if (!ids.length) return;
    let live = true;
    void fetchSentinels(client, ids).then(rows => { if (live) setNames(Object.fromEntries(rows.map(r => [r.user_id, r.full_name]))); }).catch(() => {});
    return () => { live = false; };
  }, [client, data.interests, animal.owner_id, animal.id]);
  const assign = async () => {
    if (!assignTo || busy || !data.auth.user) return;
    if (!window.confirm("Tier dieser Pflegestelle zuweisen? Die Versorgung geht mit der Zuweisung auf die Pflegestelle über; Eigentum und behördliche Verfügung bleiben unberührt.")) return;
    setBusy(true); setError("");
    try { await data.assignOwner(animal.id, assignTo); toast({ title: "Tier zugewiesen", description: "Die Pflegestelle führt nun die Versorgung." }); setAssignTo(""); }
    catch { setError("Zuweisung nicht gespeichert. Bitte erneut versuchen."); }
    finally { setBusy(false); }
  };
  const decide = async (id: string, status: "matched" | "declined") => {
    if (busy) return;
    if (status === "matched" && !window.confirm("Tier verbindlich dieser Pflegestelle zuweisen und die Bekundung bestätigen?")) return;
    setBusy(true);
    try { await data.decideInterest(id, status); toast({ title: status === "matched" ? "Tier zugewiesen und bestätigt" : "Bekundung abgelehnt" }); }
    catch { toast({ title: "Aktion fehlgeschlagen", description: "Bitte erneut versuchen.", variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const holder = animal.owned ? "Im eigenen Bestand" : names[animal.owner_id ?? ""] ? `Bei ${names[animal.owner_id!]}` : "Bei einer freigegebenen Pflegestelle";
  return <section id="placement" className="desk-section"><div className="desk-section-title"><h2>Vermittlung & Pflegestelle</h2><span className="desk-muted">{animal.placement_type === "endstelle" ? "Dauerhafte Unterbringung" : "Pflegestelle"}</span></div>
    <dl className="desk-facts"><div><dt>Aktuelle Pflege</dt><dd>{holder}</dd></div><div><dt>Fallstatus</dt><dd>{statusLabels[animal.status ?? ""] ?? "Unbekannt"}</dd></div></dl>
    {!animal.owned && canManage && <p className="desk-muted mt-3">Den Pflegeverlauf führt die Pflegestelle. Als Einrichtung siehst du Stammdaten, Dokumente und den Vermittlungsstand; die tägliche Versorgung dokumentiert die Pflegestelle.</p>}
    {canManage && (data.auth.isEinrichtung || data.auth.isAdmin) && <div className="mt-6"><h3 className="text-sm font-medium">Eingehende Bekundungen für dieses Tier</h3>{interests.length ? interests.map(i => <div className="desk-row" key={i.id}><HandHeart className="h-4 w-4" /><div><h3>{names[i.applicant_id] ?? "Pflegestelle"}</h3><p>{interestLabels[i.status] ?? i.status}{i.consultation_requested ? " · Beratung gewünscht" : ""} · {i.message}</p></div><div className="desk-row-actions">{["open", "shortlisted"].includes(i.status) && <><Button size="sm" disabled={busy} onClick={() => void decide(i.id, "matched")}>Zuweisen</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(i.id, "declined")}>Ablehnen</Button></>}</div></div>) : <p className="desk-muted mt-2">Noch keine Bekundungen für dieses Tier.</p>}</div>}
    {canManage && (data.auth.isEinrichtung || data.auth.isAdmin) && <div className="mt-6 max-w-lg"><h3 className="mb-3 text-sm font-medium">Direkt einer Pflegestelle zuweisen</h3><SentinelPicker value={assignTo} onChange={setAssignTo} disabled={busy} /><Button className="mt-4" disabled={busy || !assignTo} onClick={() => void assign()}>{busy ? "Weist zu …" : "Tier zuweisen"}</Button>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}<p className="desk-muted mt-3">Die Zuweisung überträgt die Pflege ausdrücklich. Eine behördliche Verwahrung oder Auflage wird dadurch nicht aufgehoben.</p></div>}
    {!canManage && <p className="desk-muted mt-3">Die Vermittlung dieses Tieres steuert die zuständige Einrichtung oder Behörde.</p>}
  </section>;
}
export function DeskHousing({ data }: { data: WorkspaceData }) {
  const [editor,setEditor] = useState<{ original: string | null; slot: EnclosureSlot } | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [filter,setFilter] = useState("all");
  const enclosures = data.profile?.enclosures ?? [];
  const unassigned = data.animals.filter(a => a.owned && !enclosures.some(e => e.occupiedBy === a.case_code));
  useWorkspaceDraft(Boolean(editor), busy);
  const persist = async (next: EnclosureSlot[]) => { if (busy || !data.auth.user) return false; setBusy(true); setError(""); try { await data.persistEnclosures(next); return true; } catch { setError("Unterbringung nicht gespeichert. Bitte erneut versuchen."); return false; } finally { setBusy(false); } };
  const save = async (event: React.FormEvent) => { event.preventDefault(); if (!editor) return; const sizeCm = normalizeSize(editor.slot.sizeCm); if (!/^\d+x\d+x\d+$/.test(sizeCm)) { setError("Bitte Maße im Format ZahlxZahlxZahl angeben, z. B. 120x60x60."); return; } const slot = { ...editor.slot, id: editor.slot.id.trim(), sizeCm }; if (!slot.id || enclosures.some(e => e.id === slot.id && e.id !== editor.original)) { setError("Bitte ein eindeutiges Anlagenkürzel angeben."); return; } if (editor.slot.occupiedBy && slot.status !== "belegt") { setError("Ordne das Tier zuerst einer anderen Anlage zu."); return; } if (await persist(editor.original === null ? [...enclosures,slot] : enclosures.map(e => e.id === editor.original ? slot : e))) setEditor(null); };
  const assign = async (caseCode: string, id: string) => { const target = enclosures.find(e => e.id === id); if (!target || target.status !== "frei" || target.occupiedBy) return; await persist(assignWardToEnclosure(enclosures, caseCode, id)); };
  return <><Heading title="Unterbringung" description="Freie Plätze, belegte Anlagen und Sperrzeiten auf einen Blick. Prüfe die Haltungsanforderungen, bevor du ein Tier zuordnest."><Button onClick={() => { setError(""); setEditor({ original: null, slot: { id: "", type: "Terrarium-Trocken", sizeCm: "", status: "frei" } }); }} disabled={busy || Boolean(editor)}><Plus className="mr-2 h-4 w-4" />Anlage anlegen</Button></Heading><div className="desk-countline"><span><strong>{enclosures.filter(e => e.status === "frei").length}</strong> frei</span><span><strong>{enclosures.filter(e => e.status === "belegt").length}</strong> belegt</span><span><strong>{enclosures.filter(e => ["wartung","reinigung"].includes(e.status)).length}</strong> gesperrt</span><span><strong>{unassigned.length}</strong> {plural(unassigned.length, "Tier ohne Anlage", "Tiere ohne Anlage")}</span></div>
    {editor && <form className="desk-inline-form" onSubmit={save}><h2>{editor.original ? `Anlage ${editor.original} bearbeiten` : "Neue Anlage"}</h2><fieldset disabled={busy} className="desk-fields"><label>Kürzel<Input required value={editor.slot.id} onChange={e => setEditor({ ...editor, slot: { ...editor.slot, id: e.target.value } })} autoFocus /></label><label>Anlagentyp<WorkspaceSelect value={editor.slot.type} onChange={value => setEditor({ ...editor, slot: { ...editor.slot, type: value as EnclosureSlot["type"] } })}>{ENCLOSURE_TYPES.map(t => <option key={t}>{t}</option>)}</WorkspaceSelect></label><EnclosureSizeField value={editor.slot.sizeCm} onChange={sizeCm => setEditor({ ...editor, slot: { ...editor.slot, sizeCm } })} /><label>Status<WorkspaceSelect value={editor.slot.status} disabled={Boolean(editor.slot.occupiedBy)} onChange={value => setEditor({ ...editor, slot: { ...editor.slot, status: value as EnclosureSlot["status"] } })}>{ENCLOSURE_STATUSES.filter(s => s !== "belegt" || editor.slot.occupiedBy).map(s => <option key={s}>{s}</option>)}</WorkspaceSelect></label><div className="wide flex gap-3"><Button type="submit">{busy ? "Speichert …" : "Anlage speichern"}</Button><Button type="button" variant="ghost" onClick={() => { if (window.confirm("Anlagenentwurf verwerfen?")) setEditor(null); }}>Abbrechen</Button>{editor.original && !editor.slot.occupiedBy && <Button variant="ghost" type="button" onClick={async () => { if (window.confirm(`Anlage ${editor.original} entfernen?`) && await persist(enclosures.filter(e => e.id !== editor.original))) setEditor(null); }}>Entfernen</Button>}</div></fieldset></form>}
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}<div className="desk-columns"><section className="desk-section"><div className="desk-section-title"><h2>Belegungsübersicht</h2><WorkspaceSelect aria-label="Anlagenstatus filtern" value={filter} onChange={setFilter}><option value="all">Alle Anlagen</option>{ENCLOSURE_STATUSES.map(s => <option key={s}>{s}</option>)}</WorkspaceSelect></div>{enclosures.length ? <div className="desk-housing">{enclosures.filter(e => filter === "all" || e.status === filter).map(e => { const animal = data.animals.find(a => a.case_code === e.occupiedBy); return <article key={e.id} className="desk-slot"><header><h3>{e.id}</h3><span className="desk-status">{e.status}</span></header><p>{e.type} · {e.sizeCm ? `${sizeLabel(e.sizeCm)} cm` : "Maße fehlen"}</p><div className="mt-5 text-sm">{animal ? <Link className="underline underline-offset-4" to={animalHref(animal)}>{animal.common_name} · {animal.case_code}</Link> : e.status === "frei" ? "Bereit zur Zuordnung" : "Nicht für eine Zuordnung verfügbar"}</div><footer><Button size="sm" variant="outline" disabled={busy || Boolean(editor)} onClick={() => setEditor({ original: e.id, slot: { ...e } })}>Bearbeiten</Button>{animal && <WorkspaceSelect aria-label={`${animal.common_name} umsetzen`} value="" disabled={busy || Boolean(editor)} onChange={value => void assign(animal.case_code, value)}><option value="">Tier umsetzen …</option>{enclosures.filter(slot => slot.status === "frei" && !slot.occupiedBy).map(slot => <option key={slot.id} value={slot.id}>{slot.id} · {slot.type}</option>)}</WorkspaceSelect>}{animal && <Button size="sm" variant="ghost" disabled={busy || Boolean(editor)} onClick={() => { if (window.confirm(`${animal.common_name} aus Anlage ${e.id} austragen und die Anlage zur Reinigung sperren? Die Tierakte bleibt bestehen.`)) void persist(enclosures.map(slot => slot.id === e.id ? { ...slot, occupiedBy: undefined, status: "reinigung" } : slot)); }}>Platz freigeben</Button>}</footer></article>; })}</div> : <Empty title="Noch keine Anlagen eingerichtet"><p>Lege die tatsächlich vorhandenen Anlagen an. Reinigung und Wartung sperren eine Anlage für neue Zuordnungen.</p></Empty>}{enclosures.length > 0 && !enclosures.some(e => filter === "all" || e.status === filter) && <p className="desk-muted py-8">Keine Anlage mit diesem Status.</p>}</section><aside className="desk-context"><section><h2>Noch zuzuordnen</h2>{unassigned.map(a => <div key={a.id} className="border-b border-border py-4"><Link to={animalHref(a)} className="text-sm underline">{a.common_name}</Link><p>{a.space_requirements || "Haltungsanforderungen fehlen"}</p><p>{quarantineLabels[a.quarantine_status ?? "unknown"]}</p><WorkspaceSelect className="mt-3 w-full" aria-label={`Anlage für ${a.case_code}`} value="" disabled={busy || Boolean(editor) || !enclosures.some(e => e.status === "frei")} onChange={value => void assign(a.case_code, value)}><option value="">Freie Anlage wählen</option>{enclosures.filter(e => e.status === "frei" && !e.occupiedBy).map(e => <option key={e.id} value={e.id}>{e.id} · {e.type}</option>)}</WorkspaceSelect></div>)}{!unassigned.length && <p>Alle eigenen Tiere sind zugeordnet.</p>}</section><section><h2>Vor jeder Umsetzung</h2><p>Art, Anlagentyp, Maße, Quarantäne und Reinigung prüfen. Ein freier Platz bestätigt noch keine fachliche Eignung.</p></section></aside></div></>;
}
export function DeskAuthority({ data }: { data: WorkspaceData }) {
  const [params] = useSearchParams();
  const selected = data.animals.find(a => a.id === params.get("ward"));
  const [busy,setBusy] = useState<string | null>(null);
  const [error,setError] = useState("");
  const respond = async (id: string, accept: boolean) => { if (busy) return; setBusy(id); setError(""); try { const result = await data.respondToRequest(id,accept); toast({ title: result === "accepted" ? "Anfrage angenommen" : result === "declined" ? "Anfrage abgelehnt" : "Anfrage nicht mehr verfügbar" }); } catch { setError("Antwort nicht gespeichert. Bitte erneut versuchen."); } finally { setBusy(null); } };
  if (selected && data.auth.isBehoerde) return <WorkspaceAuthorityCase key={selected.id} data={data} animal={selected} />;
  return <><Heading title="Behördenvorgänge" description="Aufnahme abstimmen, den aktuellen Stand melden und Unterlagen vorbereiten. Jede tatsächliche Zuordnung braucht eine ausdrückliche Antwort."><Button asChild variant="outline"><Link to="/workspace/documents">Bericht vorbereiten</Link></Button>{data.auth.isBehoerde && <Button asChild><Link to="/workspace/wards">Fall für Triage auswählen</Link></Button>}</Heading><div className="desk-columns"><div><section className="desk-section"><div className="desk-section-title"><h2>Eingehende Tieranfragen</h2><span className="desk-muted">{data.requests.length} offen</span></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{data.requests.map(request => <article key={request.id} className="desk-row"><ShieldCheck className="h-5 w-5" /><div><h3>{request.ward.common_name}</h3><p>{request.ward.case_code} · {request.ward.region || "Region offen"}</p><p>{request.message || "Keine weitere Nachricht hinterlegt."}</p></div><div className="desk-row-actions"><Button disabled={Boolean(busy)} onClick={() => void respond(request.id,true)}>Annehmen</Button><Button variant="outline" disabled={Boolean(busy)} onClick={() => void respond(request.id,false)}>Ablehnen</Button></div></article>)}{!data.requests.length && <Empty title="Keine offenen Tieranfragen"><p>Neue Anfragen von Behörden erscheinen hier, sobald sie an dich gerichtet sind.</p></Empty>}</section><section className="desk-section"><div className="desk-section-title"><h2>Fälle für die Abstimmung</h2></div>{data.animals.map(a => <Link key={a.id} className="desk-row" to={data.auth.isBehoerde ? `/workspace/authority?ward=${a.id}` : `/workspace/documents?case=${encodeURIComponent(a.case_code)}&template=report`}><FileText className="h-5 w-5" /><div><h3>{a.common_name}</h3><p>{a.case_code} · {data.auth.isBehoerde ? "Triage, Transport und Zuweisung bearbeiten" : "Statusbericht und Rückfragen vorbereiten"}</p></div><ArrowRight className="h-4 w-4" /></Link>)}</section></div><aside className="desk-context"><section><h2>Vor der Annahme</h2><p>Freie Anlage, Haltungsanforderungen und personelle Versorgung prüfen. Nach der Annahme das Tier einer Anlage zuordnen.</p><Button asChild variant="outline" className="mt-4"><Link to="/workspace/housing">Unterbringung prüfen</Link></Button></section><section><h2>Verbindung zur Behörde</h2><p>Tieranfragen innerhalb von ExoGuard werden gespeichert. Für externe Fachverfahren ist noch keine Schnittstelle eingerichtet. Ein Dokumentdownload löst keinen Versand aus.</p></section></aside></div></>;
}
