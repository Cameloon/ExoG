import { useEffect, useState } from "react";
import { useExternalSupabase } from "@/integrations/external/supabase";

type Entry = { id: string; type: string; note: string; created_at: string; metrics: { tempC?: number; humidity?: number } | null };

export function EnclosureCareHistory({ enclosureId }: { enclosureId: string }) {
  const client = useExternalSupabase();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened) return;
    let active = true;
    setLoading(true);
    void client.from("care_logs").select("id, type, note, created_at, metrics")
      .contains("metrics", { enclosureId }).order("created_at", { ascending: false }).limit(8)
      .then(({ data, error: loadError }) => {
        if (!active) return;
        setLoading(false);
        setError(Boolean(loadError));
        setEntries((data ?? []) as Entry[]);
      });
    return () => { active = false; };
  }, [client, enclosureId, opened]);
  return <details className="desk-enclosure-history" onToggle={event => setOpened(event.currentTarget.open)}>
    <summary>Pflegeverlauf der Anlage</summary>
    {loading ? <p>Verlauf wird geladen …</p> : error ? <p>Verlauf konnte nicht geladen werden.</p> : entries.length ? <ul>{entries.map(entry => <li key={entry.id}><strong>{entry.type}</strong><time>{new Date(entry.created_at).toLocaleDateString("de-DE")}</time><p>{entry.note}</p>{entry.metrics && (entry.metrics.tempC !== undefined || entry.metrics.humidity !== undefined) && <small>{[entry.metrics.tempC !== undefined && `${entry.metrics.tempC} °C`, entry.metrics.humidity !== undefined && `${entry.metrics.humidity} % rF`].filter(Boolean).join(" · ")}</small>}</li>)}</ul> : <p>Noch keine Pflegeeinträge für diese Anlage.</p>}
  </details>;
}
