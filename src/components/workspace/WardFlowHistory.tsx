import { useEffect, useState } from "react";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchWardFlow, type WardFlowEvent } from "@/lib/ward-flow";

export function WardFlowHistory({ wardId }: { wardId: string }) {
  const client = useExternalSupabase();
  const [events, setEvents] = useState<WardFlowEvent[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    void fetchWardFlow(client, wardId).then((rows) => { if (active) setEvents(rows); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [client, wardId]);

  if (loading) return <p role="status">Ward-Verlauf wird geladen …</p>;
  if (error) return <p role="alert">Der Ward-Verlauf konnte nicht geladen werden. Bitte erneut versuchen.</p>;
  if (!events.length) return <p>Für diese Tierakte wurden noch keine Workflow-Ereignisse erfasst.</p>;

  return <ol className="grid gap-3">{events.map((event) => <li key={event.id} className="border-l-2 border-border pl-4">
    <strong>{event.details.eventType}</strong>
    <p className="text-xs text-muted-foreground">{new Date(event.occurred_at).toLocaleString("de-DE")} · Erfasst durch {event.actor_name}</p>
    {event.details.origin && <p>Herkunft: {event.details.origin}</p>}
    {event.kind === "responsibility_changed" && <p>Obhut: {event.details.previousHolder} → {event.details.currentHolder}. Der Eigentumsstatus wird dadurch nicht festgelegt.</p>}
    {event.kind === "station_changed" && <p>Neue Einrichtung / Station: {event.details.destination}</p>}
    {event.details.statusChange && <p>Status: {event.details.statusChange}</p>}
  </li>)}</ol>;
}
