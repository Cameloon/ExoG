import JSZip from "jszip";
import type { WorkspaceAnimal } from "@/components/workspace/useWorkspaceData";
/** A structured record of known provenance facts, never a substitute for third-party evidence. */
export async function exportOriginRecord(animal:WorkspaceAnimal,details:{sourceName:string;sourceReference:string;acquiredAt:string;identification:string;notes:string}){
  const {default:jsPDF}=await import("jspdf");
  const generatedAt=new Date().toISOString();
  const record={schema:"exoguard.origin-record/1.0",status:"draft",generatedAt,caseCode:animal.case_code,animalId:animal.id,animalName:animal.common_name,species:animal.scientific_name||null,citesListing:animal.cites_listing||null,intakeType:animal.intake_type||null,originContext:animal.origin_context||null,sourceName:details.sourceName||null,sourceReference:details.sourceReference||null,acquiredAt:details.acquiredAt||null,identification:details.identification||null,notes:details.notes||null,evidenceVerified:false};
  const pdf=new jsPDF({unit:"pt",format:"a4"});let y=52;pdf.setFontSize(18);pdf.text("Herkunftsdatenblatt – Entwurf",48,y);y+=25;pdf.setFontSize(10);pdf.text("Zusammenstellung bekannter Angaben; kein amtlicher oder geprüfter Herkunftsnachweis.",48,y);y+=34;
  for(const [label,value] of Object.entries({"Fallnummer":record.caseCode,"Tier":record.animalName,"Wissenschaftlicher Name":record.species,"CITES / EU-Anhang":record.citesListing,"Aufnahmeart":record.intakeType,"Bekannte Herkunft":record.originContext,"Herkunftsstelle / Vorhalter":record.sourceName,"Referenz des vorliegenden Nachweises":record.sourceReference,"Erwerbs- / Übernahmedatum":record.acquiredAt,"Kennzeichen":record.identification,"Zusätzliche Angaben":record.notes})){
    pdf.setFont("helvetica","bold");pdf.text(label,48,y);pdf.setFont("helvetica","normal");const lines=pdf.splitTextToSize(value||"Nicht dokumentiert",310);pdf.text(lines,240,y);y+=Math.max(22,lines.length*13+8);if(y>730){pdf.addPage();y=52}
  }
  pdf.setFontSize(9);pdf.text("Belege, Bescheinigungen und rechtliche Freigaben gesondert prüfen.",48,790);
  const zip=new JSZip();zip.file("herkunftsdatenblatt.pdf",pdf.output("arraybuffer"));zip.file("herkunftsdatenblatt.json",JSON.stringify(record,null,2));
  const blob=await zip.generateAsync({type:"blob"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${animal.case_code.replace(/[^a-z0-9_-]/gi,"_")}-herkunftsdatenblatt-entwurf.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
