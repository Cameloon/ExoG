import { useCallback, useEffect, useRef, useState } from "react";
import { AppFeedback } from "@/components/AppFeedback";
import { Button } from "@/components/ui/button";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchCareLogPage, fetchFeedingStats30d, type CareLogCursor, type FeedingStats } from "@/lib/care-logs";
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
  const [feeding, setFeeding] = useState<{ wardId: string; stats: FeedingStats | null }>({ wardId: animal.id, stats: null });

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

  useEffect(() => {
    const controller = new AbortController();
    setFeeding({ wardId: animal.id, stats: null });
    void fetchFeedingStats30d(client, animal.id, controller.signal).then(stats => {
      if (!controller.signal.aborted) setFeeding({ wardId: animal.id, stats });
    }).catch(() => { if (!controller.signal.aborted) setFeeding({ wardId: animal.id, stats: null }); });
    return () => controller.abort();
  }, [client, animal.id, revision]);

  if (history.wardId !== animal.id) return <LoadingSnake compact label="Verlauf laden" />;
  const { logs, loading, error, cursor, next } = history;
  const weights = logs.filter(log => typeof log.metrics?.weightG === "number").reverse().slice(-8);
  const feeds = logs.filter(log => log.type === "Fütterung" && log.metrics?.feedOutcome);
  const sheds = logs.filter(log => log.type === "Häutung");
  const weightValues = weights.map(log => log.metrics!.weightG!);
  const low = Math.min(...weightValues);
  const span = Math.max(1, Math.max(...weightValues) - low);
  const weightPoints = weights.map((log, index) => `${weights.length === 1 ? 50 : 8 + index * 84 / (weights.length - 1)},${48 - (log.metrics!.weightG! - low) / span * 40}`).join(" ");
  const feedingStats = feeding.wardId === animal.id ? feeding.stats : null;
  return <>
    {logs.length > 0 && <section className="care-health-summary" aria-label="Gesundheitsübersicht"><h3>Gesundheit im Verlauf</h3><div className="care-health-facts"><span>Letztes Gewicht <strong>{weights.length ? `${weights.at(-1)?.metrics?.weightG} g` : "Noch nicht erfasst"}</strong></span><span>Letzte Häutung <strong>{sheds[0] ? `${sheds[0].metrics?.shedStatus ?? "erfasst"} · ${sheds[0].ts}` : "Noch nicht erfasst"}</strong></span><span>Fütterung <strong>{feeds.length ? `${feeds[0].metrics?.feedOutcome} · ${feeds[0].ts}` : "Noch nicht erfasst"}</strong></span></div>{weights.length > 1 && <div className="care-weight-trend"><svg viewBox="0 0 100 56" role="img" aria-label={`Gewichtsverlauf von ${weightValues[0]} auf ${weightValues.at(-1)} Gramm`} preserveAspectRatio="none"><polyline points={weightPoints} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg><small>Gewicht · letzte {weights.length} Messungen im geladenen Verlauf</small></div>}</section>}
    {feedingStats && <section className="care-health-summary" aria-label="Fütterungen der letzten 30 Tage"><h3>Fütterung · letzte 30 Tage</h3><div className="care-health-facts"><span>Angenommen<strong>{feedingStats.accepted}</strong></span><span>Teilweise<strong>{feedingStats.partial}</strong></span><span>Verweigert<strong>{feedingStats.refused}</strong></span></div>{feedingStats.withoutResult > 0 && <p className="mt-2 text-xs text-muted-foreground">{feedingStats.withoutResult} ältere Einträge ohne dokumentiertes Ergebnis.</p>}</section>}
    {logs.length > 0 && <div className="desk-timeline">{logs.map((log, i) => <article key={`${log.signature}-${i}`}>
      <header><strong>{log.type}</strong><small>{log.ts} · {log.author}</small></header>
      <p>{log.note}</p>{log.rationale && <p className="desk-muted">{log.rationale}</p>}
      <small>{[log.metrics?.tempC !== undefined && `${log.metrics.tempC} °C`, log.metrics?.humidity !== undefined && `${log.metrics.humidity} % rF`, log.metrics?.feedItem, log.metrics?.feedOutcome, log.metrics?.weightG !== undefined && `${log.metrics.weightG} g`, log.metrics?.shedStatus, log.metrics?.enclosureLabel].filter(Boolean).join(" · ")}</small>
    </article>)}</div>}
    {loading ? <LoadingSnake compact label="Verlauf laden" />
      : error ? <AppFeedback title="Verlauf nicht verfügbar" message="Bitte erneut versuchen." onRetry={() => void load(cursor)} />
        : !logs.length ? <p className="desk-muted">Noch keine Pflegeeinträge dokumentiert.</p>
          : next && <Button variant="outline" onClick={() => void load(next)}>Ältere Einträge laden</Button>}
  </>;
}
