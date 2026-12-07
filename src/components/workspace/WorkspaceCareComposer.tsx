import { useId, useState } from "react";
import { Droplets, Eye, Utensils, Thermometer, Stethoscope, Brush, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CareLog } from "@/lib/dashboard-data";
import { CARE_METRIC_RANGES, RATIONALE_RULES, careMetricsFromFields, validateRationale } from "@/lib/care-log-validation";
import { WorkspaceSelect } from "./WorkspaceSelect";

type Props = {
  type: CareLog["type"]; onType: (value: CareLog["type"]) => void;
  note: string; onNote: (value: string) => void;
  rationale: string; onRationale: (value: string) => void;
  tempC: string; onTempC: (value: string) => void;
  humidity: string; onHumidity: (value: string) => void;
  feedItem: string; onFeedItem: (value: string) => void;
  feedAmountG: string; onFeedAmountG: (value: string) => void;
  behavior: NonNullable<CareLog["metrics"]>["behavior"] | ""; onBehavior: (value: NonNullable<CareLog["metrics"]>["behavior"] | "") => void;
  saving: boolean; error: string | null; onSave: () => void;
};
const actions = [
  { label: "Beobachtung", type: "Beobachtung", icon: Eye },
  { label: "Fütterung", type: "Fütterung", icon: Utensils },
  { label: "Wasser", type: "Reinigung", icon: Droplets },
  { label: "Klima", type: "Klima", icon: Thermometer },
  { label: "Reinigung", type: "Reinigung", icon: Brush },
  { label: "Medizin", type: "Medizin", icon: Stethoscope },
] as const;
export function WorkspaceCareComposer(p: Props) {
  const id = useId();
  const [water, setWater] = useState(false);
  const rule = RATIONALE_RULES[p.type];
  const validation = validateRationale(p.type, p.rationale, careMetricsFromFields(p));
  const field = (key: string, label: string, value: string, change: (value: string) => void, placeholder: string, number = false) => (
    <div><label htmlFor={`${id}-${key}`} className="text-xs text-muted-foreground">{label}</label>
      <Input id={`${id}-${key}`} value={value} onChange={e => change(e.target.value)} type={number ? "number" : "text"} step={number ? "any" : undefined} min={key === "temp" ? CARE_METRIC_RANGES.tempC.min : key === "humidity" ? CARE_METRIC_RANGES.humidity.min : key === "amount" ? CARE_METRIC_RANGES.feedAmountG.min : undefined} max={key === "temp" ? CARE_METRIC_RANGES.tempC.max : key === "humidity" ? CARE_METRIC_RANGES.humidity.max : key === "amount" ? CARE_METRIC_RANGES.feedAmountG.max : undefined} placeholder={placeholder} className="mt-2" /></div>
  );
  return <form className="workspace-composer" onSubmit={e => { e.preventDefault(); p.onSave(); }}>
    <h4 className="text-lg font-medium">Versorgung erfassen</h4>
    <p className="mt-1 text-sm text-muted-foreground">Was hast du für dieses Tier gemacht?</p>
    <fieldset disabled={p.saving} className="mt-4 min-w-0">
      <legend className="sr-only">Pflegemaßnahme</legend>
      <div className="workspace-care-actions">
        {actions.map(({ label, type, icon: Icon }) => <button key={label} type="button" aria-pressed={p.type === type && (type !== "Reinigung" || water === (label === "Wasser"))} onClick={() => { setWater(label === "Wasser"); p.onType(type); }}>
          <Icon className="h-4 w-4" aria-hidden="true" />{label}
        </button>)}
      </div>
      {water && p.type === "Reinigung" && <p className="mt-3 text-xs text-muted-foreground">Wasser auffüllen oder wechseln: Umfang und Hygiene beschreiben. Der Eintrag wird unter Reinigung geführt.</p>}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {p.type === "Fütterung" && <>{field("feed", "Futterart *", p.feedItem, p.onFeedItem, "z. B. Heuschrecken")}{field("amount", "Menge (g)", p.feedAmountG, p.onFeedAmountG, "z. B. 35", true)}</>}
        {p.type === "Klima" && <>{field("temp", "Temperatur (°C)", p.tempC, p.onTempC, "z. B. 28.5", true)}{field("humidity", "Luftfeuchte (%)", p.humidity, p.onHumidity, "z. B. 70", true)}</>}
      </div>
      {p.type === "Beobachtung" && <div className="mt-4"><label htmlFor={`${id}-behavior`} className="text-xs text-muted-foreground">Verhalten (optional)</label><WorkspaceSelect id={`${id}-behavior`} className="mt-2" value={p.behavior} onChange={value => p.onBehavior(value as Props["behavior"] & NonNullable<CareLog["metrics"]>["behavior"])}><option value="">Bitte wählen</option>{["ruhig", "aktiv", "aggressiv", "apathisch", "stressbereit"].map(value => <option key={value}>{value}</option>)}</WorkspaceSelect></div>}
      <div className="mt-5"><label htmlFor={`${id}-note`} className="text-sm font-medium">{water && p.type === "Reinigung" ? "Wasserversorgung" : "Beobachtung / Notiz"} *</label><Textarea id={`${id}-note`} value={p.note} onChange={e => p.onNote(e.target.value)} placeholder="Werte, Auffälligkeiten, Sichtkontakt…" className="mt-2 min-h-24" required /></div>
      <div className="mt-4"><label htmlFor={`${id}-reason`} className="text-sm font-medium">Details & Begründung *</label><p id={`${id}-hint`} className="mt-1 text-xs leading-relaxed text-muted-foreground">{rule.hint}</p><Textarea id={`${id}-reason`} aria-describedby={`${id}-hint`} value={p.rationale} onChange={e => p.onRationale(e.target.value)} className="mt-2 min-h-24" required />
        <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">{validation.ok ? "Angaben vollständig. Bereit zum Speichern." : validation.reason}</p>
      </div>
      {p.error && <p role="alert" className="mt-4 text-sm text-destructive">{p.error}</p>}
      <Button type="submit" className="mt-5 w-full" disabled={p.saving || !p.note.trim() || !validation.ok}><Check className="mr-2 h-4 w-4" />{p.saving ? "Wird gespeichert …" : "Pflegeeintrag speichern"}</Button>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Der gespeicherte Eintrag bleibt im Verlauf erhalten und kann nicht nachträglich bearbeitet werden.</p>
    </fieldset>
  </form>;
}
