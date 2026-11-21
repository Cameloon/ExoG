import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, HandHeart, PawPrint, ShieldCheck, X } from "lucide-react";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchAvailableWards, submitWardInterest, withdrawWardInterest, setInterestStatus } from "@/lib/shelters";
import { fetchSentinels } from "@/lib/sentinel-directory";
import type { Ward } from "@/lib/types";
import { INTAKE_TYPES, intakeType } from "@/lib/animal-workflow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppFeedback } from "@/components/AppFeedback";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { toast } from "@/hooks/use-toast";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { useWorkspaceData } from "./useWorkspaceData";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import "./desk.css";

const interestLabels: Record<string, string> = { open: "Offen", shortlisted: "In Auswahl", matched: "Bestätigt", declined: "Abgelehnt", withdrawn: "Zurückgezogen" };

export default function WorkspacePlacements() {
  const data = useWorkspaceData();
  if (data.auth.role === "user") return <div className="desk"><header className="desk-heading"><div><h1>Vermittlung & Adoption</h1><p>Tiere aus Einrichtungen ansehen und eine Übernahme anfragen. Dafür ist ein freigegebener Zugang als Pflegestelle oder Einrichtung nötig.</p></div></header><section className="desk-section"><div className="desk-empty"><h2>Freigegebener Zugang erforderlich</h2><p>Zum Schutz der Tiere und der beteiligten Personen werden Übernahmen nur an geprüfte Zugänge vermittelt. Stelle einen Antrag, um Tiere ansehen und anfragen zu können.</p><div className="flex flex-wrap justify-center gap-3"><Button asChild><Link to="/workspace/sentinel/apply">Als Pflegestelle bewerben</Link></Button><Button asChild variant="outline"><Link to="/workspace/shelters">Einrichtung anmelden</Link></Button></div></div></section></div>;
  if (data.loading) return <div className="desk py-12"><LoadingSnake label="Vermittlung laden" /></div>;
  if (data.error) return <AppFeedback title="Vermittlung nicht verfügbar" message="Die Daten konnten nicht geladen werden. Bitte erneut versuchen." onRetry={data.reload} />;
  return <div className="desk"><header className="desk-heading"><div><h1>Vermittlung & Adoption</h1><p>Verfügbare Tiere finden, Übernahmen anfragen und als Einrichtung eingehende Bekundungen bestätigen. Eine Bestätigung überträgt die Pflege ausdrücklich – Eigentum und behördliche Verfügung bleiben unberührt.</p></div></header>
    {data.auth.isSentinel && <AvailableAnimals data={data} />}
    {data.auth.isEinrichtung && data.shelter && <IncomingInterests data={data} />}
    {data.auth.isEinrichtung && <ExternalCare data={data} />}
    {!data.auth.isSentinel && !data.auth.isEinrichtung && <section className="desk-section"><div className="desk-empty"><h2>Keine Vermittlungsrolle</h2><p>Behörden steuern Unterbringungen über die Behördenvorgänge; die Administration prüft Zugänge. Die Übernahme von Tieren erfolgt durch freigegebene Pflegestellen und Einrichtungen.</p><div className="flex flex-wrap justify-center gap-3">{data.auth.isBehoerde && <Button asChild><Link to="/workspace/authority">Behördenvorgänge öffnen</Link></Button>}{data.auth.isAdmin && <Button asChild variant="outline"><Link to="/workspace/admin">Zugänge prüfen</Link></Button>}</div></div></section>}
  </div>;
}

export function AvailableAnimals({ data }: { data: ReturnType<typeof useWorkspaceData> }) {
  const client = useExternalSupabase();
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("");
  const [wards, setWards] = useState<Ward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [consult, setConsult] = useState(false);
  const [busy, setBusy] = useState(false);
  useWorkspaceDraft(Boolean(openId && message.trim()), busy);
  useEffect(() => {
    let live = true; setLoading(true); setError(false);
    const timer = setTimeout(() => {
      void fetchAvailableWards(client, { search, region: region || null }).then(rows => { if (live) setWards(rows); }).catch(() => { if (live) setError(true); }).finally(() => { if (live) setLoading(false); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [client, search, region, retry]);
  const myByWard = useMemo(() => new Map(data.myInterests.map(i => [i.ward_id, i])), [data.myInterests]);
  const regions = useMemo(() => Array.from(new Set(wards.map(w => w.region).filter(Boolean))).sort() as string[], [wards]);
  const submit = async (wardId: string) => {
    if (busy || !data.auth.user || !message.trim()) return;
    setBusy(true);
    try { await submitWardInterest(client, { wardId, applicantId: data.auth.user.id, message: message.trim(), consultationRequested: consult }); toast({ title: "Bekundung eingereicht", description: "Die Einrichtung kann die Übernahme nun bestätigen oder ablehnen." }); setOpenId(null); setMessage(""); setConsult(false); data.reload(); }
    catch { toast({ title: "Bekundung fehlgeschlagen", description: "Bitte erneut versuchen.", variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const withdraw = async (id: string) => {
    if (busy || !window.confirm("Eigene Bekundung zurückziehen?")) return;
    setBusy(true);
    try { await withdrawWardInterest(client, id); toast({ title: "Bekundung zurückgezogen" }); data.reload(); }
    catch { toast({ title: "Zurückziehen fehlgeschlagen", description: "Bitte erneut versuchen.", variant: "destructive" }); }
    finally { setBusy(false); }
  };
  return <section className="desk-section"><div className="desk-section-title"><h2>Tiere zur Übernahme</h2><span className="desk-muted">{wards.length} verfügbar</span></div>
    <div className="desk-toolbar"><label>Tier suchen<Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, Art oder Fallnummer" /></label><label>Region<select value={region} onChange={e => setRegion(e.target.value)}><option value="">Alle Regionen</option>{regions.map(r => <option key={r}>{r}</option>)}</select></label></div>
    {error ? <AppFeedback title="Tiere nicht geladen" message="Bitte erneut versuchen." onRetry={() => setRetry(r => r + 1)} /> : loading ? <LoadingSnake compact label="Verfügbare Tiere laden" /> : !wards.length ? <div className="desk-empty"><h2>Keine verfügbaren Tiere</h2><p>Aktuell werden keine Tiere zur Übernahme angeboten. Neue Angebote erscheinen hier, sobald eine Einrichtung sie freigibt.</p></div> : wards.map(w => {
      const mine = myByWard.get(w.id);
      const active = mine && ["open", "shortlisted"].includes(mine.status);
      return <article className="desk-row" key={w.id}><PawPrint className="h-5 w-5" /><div><h3>{w.common_name}</h3><p>{w.scientific_name || "Art noch ungeklärt"} · {w.case_code} · {w.region || "Region offen"}</p><p>{INTAKE_TYPES[intakeType(w.intake_type)]} · {w.placement_type === "endstelle" ? "Dauerhafte Unterbringung gesucht" : "Pflegestelle gesucht"}{w.urgency === "critical" ? " · Kritisch" : ""}</p>
        {mine && <p className="desk-status">Deine Bekundung: {interestLabels[mine.status] ?? mine.status}</p>}
        {openId === w.id && <div className="desk-inline-form mt-4"><fieldset disabled={busy} className="grid gap-4"><label className="grid gap-2 text-sm">Nachricht an die Einrichtung *<Textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Eignung, Haltung und Erfahrung kurz beschreiben" /></label><label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={consult} onChange={e => setConsult(e.target.checked)} className="h-4 w-4" />Beratungsgespräch gewünscht</label><div className="flex flex-wrap gap-3"><Button disabled={!message.trim()} onClick={() => void submit(w.id)}>{busy ? "Sendet …" : "Bekundung senden"}</Button><Button variant="ghost" onClick={() => { if (!message.trim() || window.confirm("Entwurf verwerfen?")) { setOpenId(null); setMessage(""); } }}>Abbrechen</Button></div></fieldset></div>}
      </div><div className="desk-row-actions">{active ? <Button variant="outline" disabled={busy} onClick={() => void withdraw(mine!.id)}>Zurückziehen</Button> : mine?.status === "matched" ? <span className="desk-status">Übernommen</span> : <Button variant="outline" disabled={busy} onClick={() => { if (message.trim() && !window.confirm("Nicht gesendete Bekundung verwerfen?")) return; setOpenId(openId === w.id ? null : w.id); setMessage(""); setConsult(false); }}>Interesse bekunden</Button>}</div></article>;
    })}
  </section>;
}

export function IncomingInterests({ data }: { data: ReturnType<typeof useWorkspaceData> }) {
  const client = useExternalSupabase();
  const [names, setNames] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const open = data.interests.filter(i => ["open", "shortlisted"].includes(i.status));
  useEffect(() => {
    const ids = Array.from(new Set(data.interests.map(i => i.applicant_id)));
    if (!ids.length) return;
    let live = true;
    void fetchSentinels(client, ids).then(rows => { if (live) setNames(Object.fromEntries(rows.map(r => [r.user_id, r.full_name]))); }).catch(() => {});
    return () => { live = false; };
  }, [client, data.interests]);
  const decide = async (id: string, status: "matched" | "declined") => {
    if (busy) return;
    if (status === "matched" && !window.confirm("Tier verbindlich dieser Pflegestelle zuweisen und die Bekundung bestätigen?")) return;
    setBusy(id);
    try { await setInterestStatus(client, id, status); toast({ title: status === "matched" ? "Tier zugewiesen und bestätigt" : "Bekundung abgelehnt" }); data.reload(); }
    catch { toast({ title: "Aktion fehlgeschlagen", description: "Bitte erneut versuchen.", variant: "destructive" }); }
    finally { setBusy(null); }
  };
  return <section className="desk-section"><div className="desk-section-title"><h2>Eingehende Bekundungen</h2><span className="desk-muted">{open.length} offen</span></div>
    {!data.interests.length ? <div className="desk-empty"><h2>Keine Bekundungen</h2><p>Sobald eine Pflegestelle Interesse an einem deiner Tiere bekundet, erscheint die Anfrage hier.</p></div> : data.interests.map(i => <article className="desk-row" key={i.id}><HandHeart className="h-5 w-5" /><div><h3>{i.ward?.common_name ?? "Tier"} · {i.ward?.case_code ?? ""}</h3><p>{names[i.applicant_id] ?? "Pflegestelle"} · {interestLabels[i.status] ?? i.status}{i.consultation_requested ? " · Beratung gewünscht" : ""}</p><p>{i.message}</p></div><div className="desk-row-actions">{["open", "shortlisted"].includes(i.status) ? <><Button disabled={Boolean(busy)} onClick={() => void decide(i.id, "matched")}><Check className="mr-1 h-4 w-4" />Zuweisen</Button><Button variant="outline" disabled={Boolean(busy)} onClick={() => void decide(i.id, "declined")}><X className="mr-1 h-4 w-4" />Ablehnen</Button></> : <span className="desk-status">{interestLabels[i.status] ?? i.status}</span>}</div></article>)}
  </section>;
}

export function ExternalCare({ data }: { data: ReturnType<typeof useWorkspaceData> }) {
  const external = data.animals.filter(a => !a.owned && a.shelter_id === data.shelter?.id);
  return <section className="desk-section"><div className="desk-section-title"><h2>Tiere in externer Pflege</h2><span className="desk-muted">{external.length} bei Pflegestellen</span></div>
    {!external.length ? <p className="desk-muted">Alle Tiere deiner Einrichtung sind im eigenen Bestand. Übertragene Tiere erscheinen hier mit ihrer aktuellen Pflegestelle.</p> : external.map(a => <Link className="desk-row" key={a.id} to={`/workspace/wards/${a.id}`}><ShieldCheck className="h-5 w-5" /><div><h3>{a.common_name}</h3><p>{a.case_code} · {a.status === "placed" ? "Platziert" : "In Prüfung"} · Pflege durch eine freigegebene Pflegestelle</p></div><ArrowRight className="h-4 w-4" /></Link>)}
  </section>;
}