import { lazy, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, AlertCircle, House, FileText, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { animalRecordChecks } from "@/lib/animal-record-checks";
import { documentPlan, type DocumentKey } from "@/lib/animal-workflow";
import { CATALOG } from "@/lib/documents/catalog";
import { wardToCase } from "@/lib/care-logs";
import { WorkbenchTasks } from "./WorkbenchTasks";
import { WorkspaceDocumentCatalog, RegisterStation } from "./WorkspaceDocumentCatalog";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import type { WorkspaceData, WorkspaceAnimal } from "./useWorkspaceData";
const DocumentsHub=lazy(()=>import("@/components/dashboard/DocumentsHub").then(m=>({default:m.DocumentsHub})));

export function TodayOverview({data,onSelect}:{data:WorkspaceData;onSelect:(animal:WorkspaceAnimal)=>void}){
  const [params]=useSearchParams();
  const selectedDutyId=params.get("duty");
  useEffect(()=>{
    if(!selectedDutyId)return;
    const id=selectedDutyId;
      if(!id)return;
      const duty=data.duties.find(item=>item.id===id);
      if(!duty)return;
      requestAnimationFrame(()=>{
        const row=Array.from(document.querySelectorAll<HTMLElement>('.day-agenda .wb-task')).find(item=>item.textContent?.includes(duty.title));
        row?.scrollIntoView({behavior:'smooth',block:'center'});
        row?.classList.add('is-calendar-target');
        if(row)setTimeout(()=>row.classList.remove('is-calendar-target'),1800);
      });
  },[data.duties,selectedDutyId]);
  const critical=data.animals.filter(a=>a.urgency==="critical");
  const checks=data.animals.filter(a=>animalRecordChecks(a).length);
  const unassigned=data.animals.filter(a=>a.owned&&!data.profile?.enclosures.some(e=>e.occupiedBy===a.case_code));
  return <div className="day-board">
    <section className="day-brief"><div><h2>Was heute Aufmerksamkeit braucht</h2><p>Aufgaben abschließen, Auffälligkeiten prüfen und offene Aufnahmen koordinieren.</p></div><div className="day-signals"><span><strong>{critical.length}</strong>Kritische Tiere</span><span><strong>{checks.length}</strong>Akten mit Hinweisen</span><span><strong>{data.requests.length}</strong>Aufnahmeanfragen</span></div></section>
    <div className="day-columns"><div className="day-agenda"><WorkbenchTasks data={data} caseCode={selectedDutyId ? data.duties.find(item=>item.id===selectedDutyId)?.caseId : undefined} targetDutyId={selectedDutyId??undefined} onSelect={code=>{const a=data.animals.find(w=>w.case_code===code);if(a)onSelect(a);}}/></div><section className="day-attention"><header><AlertCircle className="h-4 w-4"/><h2>Tiere im Fokus</h2></header>{[...critical,...checks.filter(a=>!critical.includes(a))].slice(0,8).map(a=><button key={a.id} onClick={()=>onSelect(a)}><span><strong>{a.common_name}</strong><small>{a.case_code} · {a.urgency==="critical"?"Kritische Dringlichkeit":animalRecordChecks(a)[0]}</small></span><ArrowRight className="h-4 w-4"/></button>)}{!checks.length&&!critical.length&&<p className="wb-empty-inline">Keine kritischen Tiere oder offenen Basisangaben.</p>}<Link to="/workspace/wards" className="day-all">Gesamten Bestand ansehen <ArrowRight className="h-3.5 w-3.5"/></Link></section></div>
    <div className="day-handoffs"><Link to="/workspace/housing"><House/><div><h3>Unterbringung vorbereiten</h3><p>{unassigned.length} Tiere ohne Anlagenzuordnung</p></div><ArrowRight/></Link><Link to="/workspace/authority"><ShieldCheck/><div><h3>Aufnahmen abstimmen</h3><p>{data.requests.length} interne Behördenanfragen</p></div><ArrowRight/></Link><Link to="/workspace/documents"><FileText/><div><h3>Unterlagen fertigstellen</h3><p>Vorlagen, Nachweise und Statusberichte</p></div><ArrowRight/></Link></div>
  </div>;
}

export function DocumentStation({data,animal,onSelect,initialTemplate,onEdit}:{data:WorkspaceData;animal?:WorkspaceAnimal;onSelect:(animal:WorkspaceAnimal)=>void;initialTemplate:DocumentKey|null;onEdit:()=>void}){
  return <section className="document-station"><header className="document-station-head"><div><h2>Vom Vorgang zur fertigen Unterlage</h2><p>Registervorlage wählen, Falldaten automatisch übernehmen, Version archivieren und Paket herunterladen.</p></div><label>Tier / Fall<select aria-label="Tier für Dokumente" value={animal?.id??""} onChange={e=>{const a=data.animals.find(w=>w.id===e.target.value);if(a)onSelect(a);}}><option value="" disabled>Tier auswählen</option>{data.animals.map(a=><option key={a.id} value={a.id}>{a.common_name} · {a.case_code}</option>)}</select></label></header>{animal?<DocumentEditor key={animal.id} data={data} animal={animal} initialTemplate={initialTemplate} onEdit={onEdit}/>:<p className="wb-empty-inline">Wähle eine Tierakte für tierbezogene Dokumente. Die gesetzlichen Register unten werden aus dem gesamten sichtbaren Bestand erzeugt.</p>}<RegisterStation data={data}/><details className="legacy-documents org-documents"><summary>Betriebsakte & Organisationsnachweise <span>Erlaubnis, Sachkunde, Zulassungen, Pläne</span></summary><OrganizationDocuments data={data}/></details></section>;
}
function OrganizationDocuments({data}:{data:WorkspaceData}){
  const [dirty,setDirty]=useState(false);const [busy,setBusy]=useState(false);useWorkspaceDraft(dirty,busy);
  return <WorkspaceDocumentCatalog data={data} scope="organization" onDirtyChange={setDirty} onBusyChange={setBusy}/>;
}
function DocumentEditor({data,animal,initialTemplate,onEdit}:{data:WorkspaceData;animal:WorkspaceAnimal;initialTemplate:DocumentKey|null;onEdit:()=>void}){
  const [hubDirty,setHubDirty]=useState(false);const [catalogDirty,setCatalogDirty]=useState(false);const [busy,setBusy]=useState(false);const [originOpen,setOriginOpen]=useState(false);const [sourceName,setSourceName]=useState("");const [sourceReference,setSourceReference]=useState("");const [acquiredAt,setAcquiredAt]=useState("");const [identification,setIdentification]=useState("");const [originNotes,setOriginNotes]=useState("");useWorkspaceDraft(hubDirty||catalogDirty||Boolean(sourceName||sourceReference||acquiredAt||identification||originNotes),busy);
  const checks=animalRecordChecks(animal);
  const catalogInitial=CATALOG.find(t=>t.existing===initialTemplate)?.id??null;
  return <div className="document-station-body"><div className="document-paper"><WorkspaceDocumentCatalog data={data} animal={animal} initialTemplateId={catalogInitial} onDirtyChange={setCatalogDirty} onBusyChange={setBusy}/><details className="legacy-documents" open><summary>Spezialformulare mit Pflichtfeldprüfung <span>Aufnahme, Fundtier, Sicherstellung, CITES, Adoption und Behördenbericht</span></summary>{data.profile&&<Suspense fallback={<LoadingSnake compact label="Dokumentvorlagen laden"/>}><DocumentsHub compact initialDocument={initialTemplate??documentPlan(wardToCase(animal)).primary} caseRecord={wardToCase(animal)} sentinel={data.profile} onDirtyChange={setHubDirty} onBusyChange={setBusy}/></Suspense>}</details></div><aside className="document-context"><section><h3>{animal.common_name}</h3><p>{animal.scientific_name||"Art ungeklärt"}</p><code>{animal.case_code}</code><Button variant="outline" size="sm" onClick={onEdit}>Tierdaten bearbeiten</Button></section><section><h3>Herkunftsdatenblatt</h3><p>Bekannte Tier-, Art- und CITES-Daten werden übernommen. Fehlende Belege bleiben ausdrücklich offen.</p><Button size="sm" variant="outline" onClick={()=>setOriginOpen(v=>!v)}>{originOpen?"Angaben schließen":"Entwurf vorbereiten"}</Button>{originOpen&&<div className="origin-fields"><label>Herkunftsstelle / Vorhalter<Input value={sourceName} onChange={e=>setSourceName(e.target.value)}/></label><label>Referenz eines vorhandenen Nachweises<Input value={sourceReference} onChange={e=>setSourceReference(e.target.value)}/></label><label>Erwerbs- / Übernahmedatum<Input type="date" value={acquiredAt} onChange={e=>setAcquiredAt(e.target.value)}/></label><label>Ring, Chip oder anderes Kennzeichen<Input value={identification} onChange={e=>setIdentification(e.target.value)}/></label><label>Zusätzliche Angaben<Textarea value={originNotes} onChange={e=>setOriginNotes(e.target.value)}/></label><Button size="sm" disabled={busy} onClick={async()=>{setBusy(true);try{const {exportOriginRecord}=await import("@/lib/documents/origin-record");await exportOriginRecord(animal,{sourceName,sourceReference,acquiredAt,identification,notes:originNotes});setSourceName("");setSourceReference("");setAcquiredAt("");setIdentification("");setOriginNotes("");}finally{setBusy(false)}}}>PDF + Daten herunterladen</Button></div>}</section><section><h3>Vor der Erstellung</h3>{checks.length?<ul>{checks.map(c=><li key={c}>{c}</li>)}</ul>:<p>Geprüfte Basisangaben vorhanden.</p>}<p>Technische Vollständigkeit ersetzt keine fachliche oder behördliche Freigabe.</p></section><section><h3>Prüfen & weitergeben</h3><ol><li>Empfänger und Fallbezug prüfen.</li><li>Nachweise ergänzen und erforderliche Unterschriften einholen.</li><li>Über den vereinbarten Kanal übermitteln und Eingang separat dokumentieren.</li></ol><p>Gespeicherte Versionen bleiben Entwürfe. Ein Download ist kein Nachweis eines behördlichen Eingangs.</p><Link to={`/workspace/wards/advanced?search=${encodeURIComponent(animal.case_code)}`}>Laborbefunde & Transport</Link></section></aside></div>;
}
