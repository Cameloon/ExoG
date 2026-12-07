import { useId } from "react";
import { Label } from "@/components/ui/label";
import { WorkspaceSelect } from "@/components/workspace/WorkspaceSelect";
import { BUNDESLAENDER, LANDKREISE } from "@/lib/germanRegions";

type Props = {
  state: string;
  district: string;
  onState: (v: string) => void;
  onDistrict: (v: string) => void;
  stateLabel?: string;
  districtLabel?: string;
  required?: boolean;
};

// Two-step region picker backed by the single source of truth in
// src/lib/germanRegions.ts. Stores "Bundesland" + "Landkreis" separately.
export const RegionSelect = ({
  state, district, onState, onDistrict,
  stateLabel = "Bundesland", districtLabel = "Landkreis / Kreis",
  required = true,
}: Props) => {
  const districts = state ? LANDKREISE[state] ?? [] : [];
  const isCityState = districts.length === 0;
  const stateId = useId();
  const districtId = useId();

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        <Label htmlFor={stateId} className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{stateLabel}</Label>
        <WorkspaceSelect
          id={stateId}
          value={state}
          onChange={onState}
          required={required}
          className="mt-2"
        >
          <option value="" disabled>{required ? "Bundesland wählen …" : "—"}</option>
          {BUNDESLAENDER.map((s) => <option key={s} value={s}>{s}</option>)}
        </WorkspaceSelect>
      </div>

      <div>
        <Label htmlFor={districtId} className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{districtLabel}</Label>
        {isCityState ? (
          <input
            id={districtId}
            value={district}
            onChange={(e) => onDistrict(e.target.value)}
            placeholder="Stadt (z.B. Berlin)" className="mt-2 h-10 w-full border border-border bg-background px-3 text-sm"
          />
        ) : (
          <WorkspaceSelect
            id={districtId}
            value={district}
            onChange={onDistrict}
            required={required}
            disabled={!state}
            className="mt-2"
          >
            <option value="" disabled>{state ? "Landkreis wählen …" : "zuerst Bundesland"}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </WorkspaceSelect>
        )}
      </div>
    </div>
  );
};
