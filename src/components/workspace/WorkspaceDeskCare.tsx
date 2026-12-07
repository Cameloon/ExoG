import { useId, useRef, useState } from "react";
import { Droplets, Eye, Utensils, Thermometer, Stethoscope, Brush, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { addCareLog } from "@/lib/care-logs";
import { CARE_METRIC_RANGES, RATIONALE_RULES, careMetricsFromFields, validateRationale, type CareMetricFields } from "@/lib/care-log-validation";
import type { CareLog } from "@/lib/dashboard-data";
import type { WorkspaceAnimal } from "./useWorkspaceData";
import { toast } from "@/hooks/use-toast";
import { WorkspaceSelect } from "./WorkspaceSelect";

type CareDraft = CareMetricFields & { type: CareLog["type"]; note: string; rationale: string; water: boolean };
const emptyDraft: CareDraft = {
  type: "Beobachtung", note: "", rationale: "", water: false,
  tempC: "", humidity: "", feedItem: "", feedAmountG: "", behavior: "",
};
const actions = [
  { label: "Beobachtung", type: "Beobachtung", icon: Eye },
  { label: "Fütterung", type: "Fütterung", icon: Utensils },
  { label: "Wasser", type: "Reinigung", icon: Droplets },
  { label: "Klima", type: "Klima", icon: Thermometer },
  { label: "Reinigung", type: "Reinigung", icon: Brush },
  { label: "Medizin", type: "Medizin", icon: Stethoscope },
] as const;

export function DeskCareEntry({ animal, author, onSaved }: { animal: WorkspaceAnimal; author: string; onSaved?: () => void }) {
  const client = useExternalSupabase();
  const id = useId();
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const { type, water } = draft;
  const metrics = careMetricsFromFields(draft);
  const rule = RATIONALE_RULES[type];
  const validation = validateRationale(type, draft.rationale, metrics);
  useWorkspaceDraft(Boolean(draft.note || draft.rationale || draft.tempC || draft.humidity || draft.feedItem || draft.feedAmountG || draft.behavior), saving);

  const change = (patch: Partial<CareDraft>) => {
    setDraft(old => ({ ...old, ...patch }));
    setError(null);
  };
  const save = async () => {
    if (pending.current || !draft.note.trim() || !animal.owned) return;
    if (!validation.ok) { setError(validation.reason); return; }
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      await addCareLog(client, { wardId: animal.id, authorName: author, type, note: draft.note.trim(), rationale: draft.rationale.trim(), metrics });
    } catch {
      setError("Eintrag nicht gespeichert. Deine Angaben bleiben erhalten. Bitte erneut versuchen.");
      return;
    } finally {
      pending.current = false;
      setSaving(false);
    }
    setDraft(emptyDraft);
    toast({ title: "Pflegeeintrag gespeichert", description: "Der Eintrag ist im Pflegeverlauf der Tierakte verfügbar." });
    onSaved?.();
  };
  const field = (key: "tempC" | "humidity" | "feedItem" | "feedAmountG", label: string, placeholder: string) => {
    const range = key === "feedItem" ? undefined : CARE_METRIC_RANGES[key];
    return <div><label htmlFor={`${id}-${key}`} className="text-xs text-muted-foreground">{label}</label>
      <Input id={`${id}-${key}`} value={draft[key]} onChange={e => change({ [key]: e.target.value })}
        type={range ? "number" : "text"} step={range ? "any" : undefined} min={range?.min} max={range?.max}
        placeholder={placeholder} className="mt-2" /></div>;
  };

  return <form className="workspace-composer" onSubmit={e => { e.preventDefault(); void save(); }}>
    <h4 className="text-lg font-medium">Versorgung erfassen</h4>
    <p className="mt-1 text-sm text-muted-foreground">Was hast du für dieses Tier gemacht?</p>
    <fieldset disabled={saving || !animal.owned} className="mt-4 min-w-0">
      <legend className="sr-only">Pflegemaßnahme</legend>
      <div className="workspace-care-actions">
        {actions.map(({ label, type: actionType, icon: Icon }) => <button key={label} type="button"
          aria-pressed={type === actionType && (type !== "Reinigung" || water === (label === "Wasser"))}
          onClick={() => change({ type: actionType, water: label === "Wasser" })}>
          <Icon className="h-4 w-4" aria-hidden="true" />{label}
        </button>)}
      </div>
      {water && type === "Reinigung" && <p className="mt-3 text-xs text-muted-foreground">Wasser auffüllen oder wechseln: Umfang und Hygiene beschreiben. Der Eintrag wird unter Reinigung geführt.</p>}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {type === "Fütterung" && <>{field("feedItem", "Futterart *", "z. B. Heuschrecken")}{field("feedAmountG", "Menge (g)", "z. B. 35")}</>}
        {type === "Klima" && <>{field("tempC", "Temperatur (°C)", "z. B. 28.5")}{field("humidity", "Luftfeuchte (%)", "z. B. 70")}</>}
      </div>
      {type === "Beobachtung" && <div className="mt-4"><label htmlFor={`${id}-behavior`} className="text-xs text-muted-foreground">Verhalten (optional)</label>
        <WorkspaceSelect id={`${id}-behavior`} className="mt-2" value={draft.behavior}
          onChange={value => change({ behavior: value as CareDraft["behavior"] })}>
          <option value="">Bitte wählen</option>{["ruhig", "aktiv", "aggressiv", "apathisch", "stressbereit"].map(value => <option key={value}>{value}</option>)}
        </WorkspaceSelect></div>}
      <div className="mt-5"><label htmlFor={`${id}-note`} className="text-sm font-medium">{water && type === "Reinigung" ? "Wasserversorgung" : "Beobachtung / Notiz"} *</label>
        <Textarea id={`${id}-note`} value={draft.note} onChange={e => change({ note: e.target.value })} placeholder="Werte, Auffälligkeiten, Sichtkontakt…" className="mt-2 min-h-24" required /></div>
      <div className="mt-4"><label htmlFor={`${id}-reason`} className="text-sm font-medium">Details & Begründung *</label>
        <p id={`${id}-hint`} className="mt-1 text-xs leading-relaxed text-muted-foreground">{rule.hint}</p>
        <Textarea id={`${id}-reason`} aria-describedby={`${id}-hint`} value={draft.rationale} onChange={e => change({ rationale: e.target.value })} className="mt-2 min-h-24" required />
        <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">{validation.ok ? "Angaben vollständig. Bereit zum Speichern." : validation.reason}</p>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      <Button type="submit" className="mt-5 w-full" disabled={saving || !animal.owned || !draft.note.trim() || !validation.ok}>
        <Check className="mr-2 h-4 w-4" />{saving ? "Wird gespeichert …" : "Pflegeeintrag speichern"}
      </Button>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Der gespeicherte Eintrag bleibt im Verlauf erhalten und kann nicht nachträglich bearbeitet werden.</p>
    </fieldset>
  </form>;
}
