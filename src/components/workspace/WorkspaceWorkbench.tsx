import { lazy, Suspense, useCallback, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowDown, Check, FileText, House, PawPrint, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { AppFeedback } from "@/components/AppFeedback";
import { toast } from "@/hooks/use-toast";
import { animalRecordChecks } from "@/lib/animal-record-checks";
import { INTAKE_TYPES, intakeType, protectionStatus, documentPlan, type DocumentKey } from "@/lib/animal-workflow";
import { assignWardToEnclosure, saveEnclosures } from "@/lib/enclosures";
import { fetchAllCareLogs, wardToCase } from "@/lib/care-logs";
import { useWorkspaceData, managesAnimal, type WorkspaceAnimal, type WorkspaceData } from "./useWorkspaceData";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import { WorkspaceNavigationGuardContext } from "./navigation-guard";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { AnimalHistory, AnimalPlacement, DeskHousing, DeskAuthority } from "./WorkspaceDesk";
import { DeskCareEntry } from "./WorkspaceDeskCare";
import { TodayOverview, DocumentStation } from "./WorkspaceSections";
import { CaseFiles } from "./CaseFiles";
import { WorkbenchTasks } from "./WorkbenchTasks";
import { IntakeForm } from "./WorkspaceIntake";
import { AvailableAnimals, IncomingInterests, ExternalCare } from "./WorkspacePlacements";
import { WorkspaceAuthorityCase } from "./WorkspaceAuthorityCase";
import "./desk.css";
import "./workspace-care.css";
import "./workbench.css";
const DocumentsHub = lazy(() => import("@/components/dashboard/DocumentsHub").then(m => ({ default: m.DocumentsHub })));
const WorkspaceNetwork = lazy(() => import("./WorkspaceNetwork"));
const WorkspaceSettings = lazy(() => import("./WorkspaceSettings"));
const WorkspacePlacements = lazy(() => import("./WorkspacePlacements"));
const WorkspaceAdmin = lazy(() => import("./WorkspaceAdmin"));
const IdentificationQueue = lazy(() => import("@/components/dashboard/IdentificationQueue").then(m => ({ default: m.IdentificationQueue })));
const statuses: Record<string,string> = { available: "Verfügbar", under_review: "In Prüfung", placed: "Platziert", withdrawn: "Zurückgezogen" };
const quarantine: Record<string,string> = { unknown: "Quarantäne ungeklärt", in_quarantine: "In Quarantäne", suspected: "Verdacht / erkrankt", quarantine_safe: "Quarantäne-Safe dokumentiert" };
type Area = "today" | "animals" | "animal" | "care" | "housing" | "documents" | "authority" | "identification" | "placements" | "contacts";
const titles: Record<Area,string> = { today:"Heute im Tierheim",animals:"Tiere & Fälle",animal:"Tiere & Fälle",care:"Pflege & Medizin",housing:"Plätze & Stationen",documents:"Verwaltung & Berichte",authority:"Meine Behördenvorgänge",identification:"Bestimmungshilfe",placements:"Tiere & Fälle",contacts:"Kontakte & Organisation" };

export default function WorkspaceWorkbench({ area="today" }: { area?: Area }) {
  const data=useWorkspaceData();
  const [params,setParams]=useSearchParams();
  const location=useLocation();
  const navigate=useNavigate();
  const guard=useContext(WorkspaceNavigationGuardContext);
  const [query,setQuery]=useState(params.get("search") ?? "");
  const [filter,setFilter]=useState("all");
  const [editing,setEditing]=useState(false);
  const [creating,setCreating]=useState(false);
  const [notice,setNotice]=useState("");
  const selectedId=params.get("animal") ?? params.get("ward") ?? (area==="animal"?decodeURIComponent(location.pathname.split("/").at(-1)??""):null);
  const requestedCode=params.get("case");
  const explicit=selectedId || requestedCode;
  const selected=data.animals.find(a=>selectedId ? a.id===selectedId : requestedCode ? a.case_code===requestedCode : false) ?? (!explicit?data.animals.find(a=>a.status!=="withdrawn")??data.animals[0]:undefined);
  const own=data.animals.filter(a=>a.owned);
  const unassigned=own.filter(a=>!data.profile?.enclosures.some(e=>e.occupiedBy===a.case_code));
  const search=query.trim().toLocaleLowerCase("de");
  const animals=data.animals.filter(a=>`${a.common_name} ${a.scientific_name??""} ${a.case_code} ${a.region??""} ${data.profile?.enclosures.find(e=>e.occupiedBy===a.case_code)?.id??""}`.toLocaleLowerCase("de").includes(search) && (filter==="all" || filter==="review"?filter==="all"||animalRecordChecks(a).length>0:filter==="unassigned"?unassigned.some(w=>w.id===a.id):a.owned));
  const select=(animal:WorkspaceAnimal)=>{const next=new URLSearchParams(params);next.set("animal",animal.id);next.delete("case");next.delete("ward");setParams(next,{replace:true});setNotice("");};
  const pickTask=(code:string)=>{const a=data.animals.find(w=>w.case_code===code);if(a){if(area==="contacts"||area==="housing")navigate(`/workspace/wards?animal=${a.id}`);else select(a);}else setNotice("Die Tierakte dieser Aufgabe ist nicht in deinem aktuellen Zugriff.");};
  const startEditor=(isNew:boolean)=>{if(guard && !guard.canNavigate())return;setCreating(isNew);setEditing(!isNew);};
  const closeEditor=()=>{if(guard && !guard.canNavigate())return;setCreating(false);setEditing(false);};
  const onComplete=useCallback((id:string)=>{setCreating(false);setEditing(false);setParams(old=>{const next=new URLSearchParams(old);next.set("animal",id);next.delete("case");return next;},{replace:true});},[setParams]);
  useEffect(()=>{setEditing(false);setCreating(false);},[selected?.id]);
  useEffect(()=>{if(area==="today"&&explicit)requestAnimationFrame(()=>document.getElementById("day-selected")?.scrollIntoView({block:"start"}));},[area,explicit]);
  if(data.auth.isAdmin && area==="today")return <Suspense fallback={<LoadingSnake label="Prüfliste laden"/>}><WorkspaceAdmin/></Suspense>;
  if(data.auth.role==="user"&&area==="placements")return <Suspense fallback={<LoadingSnake compact/>}><WorkspacePlacements/></Suspense>;
  if(data.auth.role==="user")return <div className="desk"><header className="desk-heading"><div><h1>Dein Zugang</h1><p>Freigaben und Anträge für deine Arbeit mit Tieren.</p></div></header><div className="desk-section flex flex-wrap gap-3"><Button asChild><Link to="/workspace/access">Antragsstatus öffnen</Link></Button><Button asChild variant="outline"><Link to="/workspace/sentinel/apply">Als Pflegestelle bewerben</Link></Button><Button asChild variant="outline"><Link to="/workspace/shelters/manage">Einrichtung anmelden</Link></Button></div></div>;
  if(data.loading)return <LoadingSnake label="Arbeitsplatz laden"/>;
  if(data.error)return <AppFeedback title="Arbeitsplatz nicht verfügbar" message="Die Daten konnten nicht vollständig geladen werden. Bitte erneut versuchen." onRetry={data.reload}/>;
  return <div className={`workbench workbench-${area}`}>
    <header className="wb-heading"><div><h1>{area==="today"&&data.auth.isBehoerde?"Heute bei der Behörde":titles[area]}</h1><p>{data.shelter?.name??data.profile?.name} <span>·</span> {data.auth.region||"Region nicht hinterlegt"} <span>·</span> {new Date().toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"})}</p></div>{(data.auth.isEinrichtung||data.auth.isBehoerde||data.auth.isAdmin)&&<Button onClick={()=>startEditor(true)} disabled={creating||editing}><Plus className="mr-2 h-4 w-4"/>Tier aufnehmen</Button>}</header>
    {notice&&<p role="status" className="wb-inline-error">{notice}</p>}
    {area==="today"&&!creating&&!editing?<><TodayOverview data={data} onSelect={select}/>{explicit&&selected&&<div id="day-selected" className="day-selected"><AnimalWorkArea key={selected.id} area="today" animal={selected} data={data} onEdit={()=>startEditor(false)} initialTemplate={null}/></div>}</>:area==="documents"&&!creating&&!editing?<><DocumentStation data={data} animal={selected} onSelect={select} initialTemplate={params.get("template") as DocumentKey|null} onEdit={()=>startEditor(false)}/><details className="wb-disclosure"><summary>Konto, Zuständigkeit & Darstellung</summary><Suspense fallback={<LoadingSnake compact/>}><WorkspaceSettings/></Suspense></details></>:area==="housing"&&!creating&&!editing?<div className="housing-station"><section className="wb-integrated desk wb-housing"><DeskHousing data={data}/></section><div className="housing-operations"><WorkbenchTasks data={data} onSelect={pickTask}/><section><h2>Externe Unterbringung</h2><p>Freigaben, Kapazitäten und Aufnahmebereitschaft vor einer Übergabe abstimmen.</p>{data.auth.canBrowseSentinels&&<Suspense fallback={<LoadingSnake compact/>}><WorkspaceNetwork sentinels/></Suspense>}</section></div></div>:area==="authority"&&!creating&&!editing?<div className="authority-station wb-integrated desk"><DeskAuthority data={data}/></div>:area==="placements"&&!creating&&!editing?<div className="placement-station desk"><h2 className="wb-block-title">Vermittlung & Adoption</h2>{data.auth.isSentinel&&<AvailableAnimals data={data}/>} {data.auth.isEinrichtung&&<><IncomingInterests data={data}/><ExternalCare data={data}/></>}</div>:area==="identification"&&!creating&&!editing?(data.auth.isExpert?<Suspense fallback={<LoadingSnake compact/>}><IdentificationQueue/></Suspense>:<AppFeedback title="Fachzugang erforderlich" message="Die Bestimmungshilfe ist für freigegebene Fachpersonen verfügbar."/>):area==="contacts"&&!creating&&!editing?<div className="wb-integrated desk"><div className="wb-contact-grid"><section><Suspense fallback={<LoadingSnake compact/>}><WorkspaceNetwork/></Suspense>{data.auth.canBrowseSentinels&&<details className="wb-disclosure" open><summary>Pflegestellen & Fachkontakte</summary><Suspense fallback={<LoadingSnake compact/>}><WorkspaceNetwork sentinels/></Suspense></details>}</section><aside><WorkbenchTasks data={data} onSelect={pickTask}/><section className="wb-panel"><header className="wb-panel-heading"><h2>Direkte Zusammenarbeit</h2></header><div className="p-4 text-sm"><p className="text-muted-foreground">Anfragen und Rückmeldungen bei der jeweiligen Tierakte dokumentieren.</p>{data.auth.isSentinel&&<Link className="wb-text-action mt-3 inline-block" to="/workspace/sentinel/network">Verbindungen zu Einrichtungen verwalten</Link>}</div></section></aside></div></div>:<>
    <div className="wb-control-bar"><label className="wb-search"><Search className="h-4 w-4"/><span className="sr-only">Arbeitsplatz durchsuchen</span><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tier, Art, Fallnummer, Region oder Anlage suchen"/></label><label><span className="sr-only">Tierauswahl filtern</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Alle Tiere · {data.animals.length}</option><option value="owned">In meiner Pflege · {own.length}</option><option value="review">Offene Aktenhinweise</option><option value="unassigned">Ohne Anlage · {unassigned.length}</option></select></label></div>
    <div className="wb-layout"><aside className="wb-index" aria-label="Tierauswahl"><div className="wb-index-heading"><h2>Tierbestand</h2><span>{animals.length}</span></div><div className="wb-animal-list">{animals.map(a=><button key={a.id} className={`wb-animal ${selected?.id===a.id?"is-selected":""}`} aria-pressed={selected?.id===a.id} onClick={()=>select(a)} disabled={editing||creating}><span className="wb-animal-top"><strong>{a.common_name}</strong>{a.urgency==="critical"&&<AlertCircle className="h-4 w-4 text-destructive" aria-label="Kritisch"/>}</span><small>{a.scientific_name||"Art ungeklärt"}</small><span className="wb-animal-bottom"><code>{a.case_code}</code><span>{a.owned?data.profile?.enclosures.find(e=>e.occupiedBy===a.case_code)?.id??"Ohne Anlage":"Externe Pflege"}</span></span></button>)}{!animals.length&&<p className="wb-empty-inline">{data.animals.length?"Keine passenden Tiere. Suche oder Filter ändern.":"Noch keine Tiere im Zugriff."}</p>}</div>
      {search&&data.duties.some(d=>`${d.title} ${d.caseId}`.toLowerCase().includes(search))&&<section className="wb-index-tasks"><h3>Passende Aufgaben</h3>{data.duties.filter(d=>`${d.title} ${d.caseId}`.toLowerCase().includes(search)).map(d=><button key={d.id} disabled={!d.caseId} onClick={()=>d.caseId&&pickTask(d.caseId)}>{d.title}<small>{d.caseId||"Betriebliche Aufgabe"}</small></button>)}</section>}
      <div className="wb-index-footer"><Link to="/workspace/placements">Vermittlung & Übernahmen</Link>{data.auth.isExpert&&<Link to="/workspace/identification">Bestimmungshilfe</Link>}<Link to="/workspace/wards/advanced">Weitere Tiere & Spezialverwaltung</Link></div></aside>
      <div className="wb-main">
        {(editing||creating)?<section className="wb-editor"><div className="wb-editor-top"><span>{creating?"Neue Aufnahme":"Tierdaten bearbeiten"}</span><Button variant="ghost" size="sm" onClick={closeEditor}><X className="mr-1 h-4 w-4"/>Schließen</Button></div><IntakeForm key={creating?"new":selected?.id} data={data} animal={creating?undefined:selected} onComplete={onComplete}/></section>:<>
        {(area==="animals"||area==="animal")&&<CaseFiles data={data}/>}
        {selected?<AnimalWorkArea key={selected.id} area={area} animal={selected} data={data} onEdit={()=>startEditor(false)} initialTemplate={params.get("template") as DocumentKey|null}/>:<section className="wb-no-animal"><PawPrint className="h-7 w-7"/><h2>{explicit?"Tierakte nicht verfügbar":"Dein Arbeitsplatz ist bereit"}</h2><p>{explicit?"Dieses Tier ist nicht in deinem aktuellen Zugriff. Wähle ein anderes Tier aus der Liste.":"Nimm ein Tier auf oder bearbeite eingehende Anfragen. Aufgaben kannst du bereits jetzt erfassen."}</p><WorkbenchTasks data={data} onSelect={pickTask}/></section>}
        </>}
      </div>
    </div></>}
  </div>;
}

function AnimalWorkArea({animal,data,area,onEdit,initialTemplate}:{animal:WorkspaceAnimal;data:WorkspaceData;area:Area;onEdit:()=>void;initialTemplate:DocumentKey|null}){
  const [historyRevision,setHistoryRevision]=useState(0);
  const [documentOpen,setDocumentOpen]=useState(area==="documents");
  const [documentLoaded,setDocumentLoaded]=useState(area==="documents");
  const [documentDirty,setDocumentDirty]=useState(false);
  const [documentBusy,setDocumentBusy]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [photoUrls,setPhotoUrls]=useState<string[]>([]);
  const [photoError,setPhotoError]=useState(false);
  const [housingBusy,setHousingBusy]=useState(false);
  const [housingError,setHousingError]=useState("");
  const checks=animalRecordChecks(animal);
  const canManage=managesAnimal(data,animal);
  const canReadHistory=animal.owned||data.auth.isAdmin||data.auth.isBehoerde;
  const enclosure=data.profile?.enclosures.find(e=>e.occupiedBy===animal.case_code);
  useWorkspaceDraft(documentDirty,documentBusy||exporting||housingBusy);
  useEffect(()=>{let active=true;setPhotoError(false);if(!animal.images.length){setPhotoUrls([]);return;}void data.client.storage.from("ward-images").createSignedUrls(animal.images,900).then(({data,error})=>{if(!active)return;if(error)setPhotoError(true);else setPhotoUrls((data??[]).flatMap(r=>r.signedUrl?[r.signedUrl]:[]));});return()=>{active=false;};},[animal.images,data.client]);
  useEffect(()=>{if(area==="documents"){setDocumentOpen(true);setDocumentLoaded(true);}},[area]);
  const exportHistory=async()=>{if(exporting||!data.profile)return;setExporting(true);try{const logs=await fetchAllCareLogs(data.client,animal.id);const{exportCareLogsZip}=await import("@/lib/care-log-export");await exportCareLogsZip({caseRecord:wardToCase(animal),logs,sentinel:data.profile});toast({title:"Pflegeverlauf heruntergeladen",description:`${logs.length} Einträge · PDF und Datenpaket`});}catch{toast({title:"Export fehlgeschlagen",description:"Bitte erneut versuchen.",variant:"destructive"});}finally{setExporting(false);}};
  const assign=async(id:string)=>{const slots=data.profile?.enclosures??[];const target=slots.find(e=>e.id===id);if(!animal.owned||!data.auth.user||housingBusy||!target||target.status!=="frei"||target.occupiedBy)return;setHousingBusy(true);setHousingError("");try{const next=assignWardToEnclosure(slots,animal.case_code,id);await saveEnclosures(data.client,data.auth.user.id,next);data.setState(s=>({...s,profile:s.profile?{...s.profile,enclosures:next}:null}));}catch{setHousingError("Zuordnung nicht gespeichert. Bitte erneut versuchen.");}finally{setHousingBusy(false);}};
  const showDocuments=()=>{setDocumentOpen(true);setDocumentLoaded(true);requestAnimationFrame(()=>document.getElementById("wb-documents")?.scrollIntoView({block:"start",behavior:"smooth"}));};
  const facts=<dl className="wb-facts">{[["Aufnahme",INTAKE_TYPES[intakeType(animal.intake_type)]],["Fallstatus",statuses[animal.status??""]??"Unbekannt"],["Alter / Geschlecht",[animal.age_estimate,animal.sex].filter(Boolean).join(" · ")||"Ungeklärt"],["Artenschutz",protectionStatus(animal.cites_listing).label],["Pflegeanforderungen",animal.care_requirements||"Nicht hinterlegt"],["Haltung",animal.space_requirements||"Nicht hinterlegt"],["Herkunft",animal.origin_context||"Nicht hinterlegt"],["Vorgeschichte",animal.background||"Nicht hinterlegt"]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
  return <article className="wb-case" aria-label={`Tierakte ${animal.case_code}`}>
    <header className="wb-case-heading">{photoUrls[0]?<img src={photoUrls[0]} alt={animal.common_name} className="wb-avatar"/>:<div className="wb-avatar wb-avatar-empty"><PawPrint className="h-6 w-6"/></div>}<div className="wb-case-title"><h2>{animal.common_name}</h2><p><i>{animal.scientific_name||"Art noch ungeklärt"}</i><span>·</span><code>{animal.case_code}</code></p></div><div className="wb-case-actions">{canManage&&<Button size="sm" variant="outline" onClick={onEdit}>Tierdaten bearbeiten</Button>}<Button size="sm" variant="outline" onClick={showDocuments}><FileText className="mr-1 h-3.5 w-3.5"/>Dokument erstellen</Button></div></header>
    <div className="wb-case-status"><span className={`wb-status ${animal.urgency==="critical"?"text-destructive":""}`}>{animal.urgency==="critical"?"Kritisch · ":""}{statuses[animal.status??""]??"Status offen"}</span><span>{quarantine[animal.quarantine_status??"unknown"]}</span><span>{animal.legal_custody?"Behördliche Verwahrung":"Verwahrung nicht als behördlich erfasst"}</span></div>
    <div className="wb-case-summary"><section><h3>Unterbringung</h3><div className="wb-place-inline"><House className="h-4 w-4"/><strong>{animal.owned?enclosure?.id??"Noch keine Anlage":"In externer Pflege"}</strong>{animal.owned&&<select aria-label={`Unterbringung der Tierakte ${animal.case_code}`} disabled={housingBusy} value="" onChange={e=>void assign(e.target.value)}><option value="">{enclosure?"Umsetzen …":"Freie Anlage wählen"}</option>{data.profile?.enclosures.filter(e=>e.status==="frei"&&!e.occupiedBy).map(e=><option value={e.id} key={e.id}>{e.id} · {e.type}</option>)}</select>}</div><p>{animal.space_requirements||"Haltungsanforderungen ergänzen."}</p>{housingError&&<p role="alert" className="text-destructive">{housingError}</p>}</section><section><h3>Offene Prüfungen <span>{checks.length}</span></h3>{checks.length?<ul>{checks.map(c=><li key={c}><AlertCircle className="h-3.5 w-3.5"/>{c}</li>)}</ul>:<p className="flex items-center gap-2"><Check className="h-4 w-4"/>Geprüfte Basisangaben vorhanden.</p>}{animal.quarantine_until&&<p>Quarantänetermin: {new Date(animal.quarantine_until).toLocaleDateString("de-DE")}</p>}</section></div>
    <details className="wb-disclosure" open={area==="animals"||area==="animal"}><summary>Stammdaten, Herkunft & Haltungsanforderungen <span>Alles in dieser Akte</span></summary><div className="wb-detail-content">{facts}</div></details>
    {area!=="documents"&&<div className="wb-care-grid"><section className="wb-care-entry">{animal.owned?<DeskCareEntry animal={animal} author={data.profile?.name??""} onSaved={()=>setHistoryRevision(r=>r+1)}/>:<div className="p-5"><h3>Versorgung in externer Pflege</h3><p className="wb-empty-inline">Die zuständige Pflegestelle dokumentiert die tägliche Versorgung. Deine Verwaltungsrechte bleiben erhalten.</p></div>}</section><div className="wb-care-context"><WorkbenchTasks key={animal.id} data={data} caseCode={animal.case_code}/><section className="wb-history"><header className="wb-panel-heading"><h2>Letzte Pflegeeinträge</h2>{canReadHistory&&<Button size="sm" variant="ghost" disabled={exporting} onClick={()=>void exportHistory()}>{exporting?"Exportiert …":"Exportieren"}</Button>}</header>{canReadHistory?<div className="wb-history-scroll"><AnimalHistory key={`${animal.id}-${historyRevision}`} animal={animal}/></div>:<p className="wb-empty-inline">Den Pflegeverlauf führt die zuständige Pflegestelle. Für deine Rolle ist er hier nicht freigegeben.</p>}</section></div></div>}
    <details id="wb-documents" className="wb-disclosure wb-documents" open={documentOpen} onToggle={e=>{setDocumentOpen(e.currentTarget.open);if(e.currentTarget.open)setDocumentLoaded(true);}}><summary>Dokumente, Nachweise & Behördenbericht <span>{documentDirty?"Nicht heruntergeladene Angaben":"Vorlage ausfüllen und direkt exportieren"}</span></summary><div className="wb-document-layout"><div>{documentLoaded&&data.profile&&<Suspense fallback={<LoadingSnake compact label="Dokumentvorlagen laden"/>}><DocumentsHub compact key={animal.id} initialDocument={initialTemplate??documentPlan(wardToCase(animal)).primary} caseRecord={wardToCase(animal)} sentinel={data.profile} onDirtyChange={setDocumentDirty} onBusyChange={setDocumentBusy}/></Suspense>}</div><aside><h3>Für die Weitergabe prüfen</h3><ol><li>Richtigen Fall und Empfänger zuordnen.</li><li>Vorlagenangaben und zugehörige Nachweise prüfen.</li><li>Paket herunterladen; erforderliche Prüfung und Unterschriften ergänzen.</li><li>Über den vereinbarten Kanal übermitteln und Eingang gesondert dokumentieren.</li></ol><p>Der Download ist weder eine gespeicherte Dokumentenablage noch eine behördliche Freigabe.</p><p>Nachweise und Laborbefunde werden in der vorhandenen Tierverwaltung geführt.</p><Link to={`/workspace/wards/advanced?search=${encodeURIComponent(animal.case_code)}`}>Befund- & Transportverwaltung</Link></aside></div></details>
    <details className="wb-disclosure" ><summary>Vermittlung, Bekundungen & externe Pflegestelle <span>{data.interests.filter(i=>i.ward_id===animal.id&&["open","shortlisted"].includes(i.status)).length} offene Bekundungen</span></summary><div className="wb-detail-content desk wb-integrated"><AnimalPlacement data={data} animal={animal}/></div></details>
    {data.auth.isBehoerde&&<details className="wb-disclosure" open={area==="authority"}><summary>Behördenvorgang, Triage & Aufnahme anfragen</summary><div className="wb-detail-content desk wb-integrated"><WorkspaceAuthorityCase key={animal.id} data={data} animal={animal}/></div></details>}
    <details className="wb-disclosure"><summary>Fotos & Nachweise <span>{animal.images.length} Tierfotos</span></summary><div className="wb-detail-content">{photoUrls.length?<div className="wb-photos">{photoUrls.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} loading="lazy" alt={`${animal.common_name} · Foto ${i+1}`}/></a>)}</div>:<p className="wb-empty-inline">{photoError?"Fotos konnten nicht geladen werden.":animal.images.length?"Fotos werden geladen …":"Noch keine Fotos hinterlegt."}</p>}{canManage&&<Button variant="outline" size="sm" onClick={onEdit}>Fotos & Tierdaten bearbeiten</Button>}</div></details>
  </article>;
}
