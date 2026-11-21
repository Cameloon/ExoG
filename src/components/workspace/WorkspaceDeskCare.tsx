import { useState } from "react";
import { WorkspaceCareComposer } from "./WorkspaceCareComposer";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { addCareLog } from "@/lib/care-logs";
import { validateRationale } from "@/lib/care-log-validation";
import type { CareLog } from "@/lib/dashboard-data";
import type { WorkspaceAnimal } from "./useWorkspaceData";
import { toast } from "@/hooks/use-toast";
export function DeskCareEntry({ animal, author, onSaved }: { animal: WorkspaceAnimal; author: string; onSaved?: () => void }) {
  const client = useExternalSupabase();
  const [type,setType] = useState<CareLog["type"]>("Beobachtung");
  const [note,setNote] = useState(""); const [rationale,setRationale] = useState("");
  const [tempC,setTempC] = useState(""); const [humidity,setHumidity] = useState("");
  const [feedItem,setFeedItem] = useState(""); const [feedAmountG,setFeedAmountG] = useState("");
  const [behavior,setBehavior] = useState<NonNullable<CareLog["metrics"]>["behavior"] | "">("");
  const [saving,setSaving] = useState(false); const [error,setError] = useState<string | null>(null);
  useWorkspaceDraft(Boolean(note || rationale || tempC || humidity || feedItem || feedAmountG || behavior), saving);
  const save = async () => {
    if (saving || !note.trim() || !animal.owned) return;
    for (const [value,min,max,label] of [[tempC,-50,60,"Temperatur"],[humidity,0,100,"Luftfeuchte"],[feedAmountG,0,100000,"Futtermenge"]] as const) if (value && (!Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max)) { setError(`${label}: Wert zwischen ${min} und ${max} eingeben.`); return; }
    const metrics: CareLog["metrics"] = { tempC: tempC ? Number(tempC) : undefined, humidity: humidity ? Number(humidity) : undefined, feedItem: feedItem.trim() || undefined, feedAmountG: feedAmountG ? Number(feedAmountG) : undefined, behavior: behavior || undefined };
    const validation = validateRationale(type,rationale,metrics);
    if (!validation.ok) { setError(validation.reason); return; }
    setSaving(true); setError(null);
    try { await addCareLog(client,{ wardId: animal.id, authorName: author, type, note: note.trim(), rationale: rationale.trim(), metrics }); setNote(""); setRationale(""); setTempC(""); setHumidity(""); setFeedItem(""); setFeedAmountG(""); setBehavior(""); setType("Beobachtung"); onSaved?.(); toast({ title: "Pflegeeintrag gespeichert", description: "Der Eintrag ist im Pflegeverlauf der Tierakte verfügbar." }); } catch { setError("Eintrag nicht gespeichert. Deine Angaben bleiben erhalten. Bitte erneut versuchen."); } finally { setSaving(false); }
  };
  return <WorkspaceCareComposer type={type} onType={setType} note={note} onNote={setNote} rationale={rationale} onRationale={setRationale} tempC={tempC} onTempC={setTempC} humidity={humidity} onHumidity={setHumidity} feedItem={feedItem} onFeedItem={setFeedItem} feedAmountG={feedAmountG} onFeedAmountG={setFeedAmountG} behavior={behavior} onBehavior={setBehavior} saving={saving} error={error} onSave={() => void save()} />;
}
