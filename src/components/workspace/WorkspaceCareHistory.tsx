import { useCallback, useEffect, useRef, useState } from "react";
import { AppFeedback } from "@/components/AppFeedback";
import { Button } from "@/components/ui/button";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchCareLogPage, type CareLogCursor } from "@/lib/care-logs";
import type { CareLog } from "@/lib/dashboard-data";
import type { WorkspaceAnimal } from "./useWorkspaceData";

type History = {
  wardId: string;
  logs: CareLog[];
  cursor: CareLogCursor | null;
  next: CareLogCursor | null;
  loading: boolean;
  error: boolean;
};

export function AnimalHistory({ animal, revision = 0 }: { animal: Pick<WorkspaceAnimal, "id">; revision?: number }) {
  const client = useExternalSupabase();
  const request = useRef<AbortController | null>(null);
  const [history, setHistory] = useState<History>({ wardId: animal.id, logs: [], cursor: null, next: null, loading: true, error: false });

  const load = useCallback(async (cursor: CareLogCursor | null) => {
    request.current?.abort();
    const abort = new AbortController();
    request.current = abort;
    setHistory(old => ({
      wardId: animal.id, logs: old.wardId === animal.id ? old.logs : [], cursor,
      next: null, loading: true, error: false,
    }));
    try {
      const result = await fetchCareLogPage(client, animal.id, cursor, 25, abort.signal);
      if (!abort.signal.aborted) {
        setHistory(old => ({ ...old, logs: cursor ? [...old.logs, ...result.logs] : result.logs, next: result.next, loading: false }));
      }
    } catch {
      if (!abort.signal.aborted) setHistory(old => ({ ...old, loading: false, error: true }));
    }
  }, [client, animal.id]);

  useEffect(() => {
    void load(null);
    return () => request.current?.abort();
  }, [load, revision]);

  if (history.wardId !== animal.id) return <LoadingSnake compact label="Verlauf laden" />;
  const { logs, loading, error, cursor, next } = history;
  return <>
    {logs.length > 0 && <div className="desk-timeline">{logs.map((log, i) => <article key={`${log.signature}-${i}`}>
      <header><strong>{log.type}</strong><small>{log.ts} · {log.author}</small></header>
      <p>{log.note}</p>{log.rationale && <p className="desk-muted">{log.rationale}</p>}
      <small>{[log.metrics?.tempC !== undefined && `${log.metrics.tempC} °C`, log.metrics?.humidity !== undefined && `${log.metrics.humidity} % rF`, log.metrics?.feedItem].filter(Boolean).join(" · ")}</small>
    </article>)}</div>}
    {loading ? <LoadingSnake compact label="Verlauf laden" />
      : error ? <AppFeedback title="Verlauf nicht verfügbar" message="Bitte erneut versuchen." onRetry={() => void load(cursor)} />
        : !logs.length ? <p className="desk-muted">Noch keine Pflegeeinträge dokumentiert.</p>
          : next && <Button variant="outline" onClick={() => void load(next)}>Ältere Einträge laden</Button>}
  </>;
}
