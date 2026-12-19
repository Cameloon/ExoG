import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { ARCHIVE_STATUS_LABEL, archivedPayload, fetchDocumentArchive, latestDocuments, type ArchivedDocument } from "@/lib/documents/archive";
import { exportArchivedDocument } from "@/lib/documents/workflow";
import type { WorkspaceData } from "./useWorkspaceData";

export function WardFlowArchive({ data }: { data: WorkspaceData }) {
  const client = useExternalSupabase();
  const [rows, setRows] = useState<ArchivedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!data.auth.user) return;
    let active = true;
    setLoading(true);
    setError("");
    void fetchDocumentArchive(client, data.auth.user.id)
      .then((archive) => {
        if (!active) return;
        const flowRoots = new Set(archive.filter((row) => typeof row.data.workflowEventId === "string").map((row) => row.root_id));
        setRows(latestDocuments(archive).filter((row) => flowRoots.has(row.root_id)));
      })
      .catch(() => { if (active) setError("Workflowdokumente konnten nicht geladen werden."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [client, data.auth.user]);

  const download = async (row: ArchivedDocument) => {
    setBusy(row.id);
    setError("");
    try {
      await exportArchivedDocument(row, {
        animals: [], caseFile: null,
        organization: { name: data.shelter?.name ?? data.profile?.name ?? "ExoGuard", region: data.auth.region ?? "", address: "", phone: "", email: "" },
      });
    } catch { setError("Das PDF konnte nicht erstellt werden."); }
    finally { setBusy(null); }
  };

  return <section className="doc-catalog" aria-label="Automatische Workflowdokumente">
    <header className="doc-catalog-head"><div><p className="doc-kicker">Wardflow · Archiv</p><h3>Automatisch vorbereitete Unterlagen</h3><p>Aufnahme, Herkunft, Zuständigkeit und Statusänderungen erzeugen Entwürfe. Auch Übergaben aus dem eigenen Bestand bleiben hier abrufbar.</p></div></header>
    {error && <p role="alert" className="doc-error">{error}</p>}
    {loading ? <p role="status">Unterlagen werden geladen …</p> : !rows.length && !error ? <p className="wb-empty-inline">Noch keine Workflowdokumente vorhanden.</p> : <div className="doc-archive-list">{rows.map((row) => {
      const values = archivedPayload(row).values;
      return <article key={row.id} className="doc-archive-row">
        <div className="doc-archive-main"><div><strong>{row.title}</strong><p>{row.reference} · {values.eventType || "Workflow-Ereignis"} · {new Date(row.created_at).toLocaleString("de-DE")}</p></div><span className={`doc-chip doc-chip-${row.status}`}>{ARCHIVE_STATUS_LABEL[row.status]}</span></div>
        <div className="doc-archive-actions"><Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void download(row)}><Download className="mr-1 h-3.5 w-3.5" />{busy === row.id ? "Erstellt …" : "PDF + Daten"}</Button></div>
      </article>;
    })}</div>}
    <p className="doc-legal-note">Diese Entwürfe dokumentieren erfasste Vorgänge. Eine Übermittlung, Freigabe oder Eigentumsübertragung erfolgt dadurch nicht.</p>
  </section>;
}
