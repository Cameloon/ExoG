import { useEffect, useState } from "react";
import { FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { ARCHIVE_STATUS_LABEL, archivedPayload, fetchDocumentArchive, latestDocuments, type ArchivedDocument } from "@/lib/documents/archive";
import { templateById } from "@/lib/documents/catalog";
import { exportArchivedDocument } from "@/lib/documents/workflow";
import type { WorkspaceAnimal, WorkspaceData } from "./useWorkspaceData";

export function AnimalDocumentsDialog({ animal, data }: { animal: WorkspaceAnimal; data: WorkspaceData }) {
  const client = useExternalSupabase();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ArchivedDocument[]>([]);
  const [selected, setSelected] = useState<ArchivedDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open || !data.auth.user) return;
    let live = true;
    setLoading(true);
    setError("");
    void fetchDocumentArchive(client, data.auth.user.id).then(result => {
      if (!live) return;
      const related = latestDocuments(result).filter(row => row.ward_id === animal.id || row.animal_ids.includes(animal.id));
      setRows(related);
      setSelected(related[0] ?? null);
    }).catch(() => { if (live) setError("Dokumente konnten nicht geladen werden."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [open, client, data.auth.user, animal.id]);
  const download = async (row: ArchivedDocument) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await exportArchivedDocument(row, {
        animals: [], caseFile: null,
        organization: { name: data.shelter?.name ?? data.profile?.name ?? "ExoGuard", region: data.auth.region ?? "", address: "", phone: "", email: "" },
      });
    } catch { setError("PDF konnte nicht erstellt werden. Bitte erneut versuchen."); }
    finally { setBusy(false); }
  };
  const fields = selected ? templateById(selected.template_id)?.fields ?? [] : [];
  const values = selected ? Object.entries(archivedPayload(selected).values) : [];
  return <Dialog open={open} onOpenChange={value => { setOpen(value); setSelected(null); }}>
    <DialogTrigger asChild><Button size="sm" variant="ghost"><FileText className="mr-1 h-4 w-4" aria-hidden="true" />Dokumente</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[min(94vw,760px)] max-w-none overflow-y-auto rounded-none">
      <DialogHeader><DialogTitle>Dokumente · {animal.common_name}</DialogTitle><DialogDescription>{animal.case_code} · Archivierte Versionen dieser Tierakte und zugehöriger Fallakten</DialogDescription></DialogHeader>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {loading ? <p role="status">Dokumente werden geladen …</p> : rows.length === 0 && !error ? <p className="text-sm text-muted-foreground">Für dieses Tier sind noch keine Dokumente archiviert.</p> : rows.length > 0 ? <div className="grid gap-4 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        <div className="grid content-start gap-1" aria-label="Archivierte Dokumente">{rows.map(row => <button key={row.id} type="button" className="border border-border p-3 text-left text-sm hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-pressed={selected?.id === row.id} onClick={() => setSelected(row)}><strong className="block">{row.title}</strong><small className="text-muted-foreground">Version {row.version} · {ARCHIVE_STATUS_LABEL[row.status]}</small></button>)}</div>
        <section className="min-w-0 border border-border p-4" aria-label="Dokumentvorschau">{selected ? <><h3 className="text-lg font-medium">{selected.title}</h3><p className="mt-1 text-xs text-muted-foreground">{selected.reference || "Ohne Referenz"} · {new Date(selected.created_at).toLocaleString("de-DE")}</p>{values.length ? <dl className="mt-4 grid gap-3 text-sm">{values.map(([key, value]) => <div key={key} className="border-t border-border pt-2"><dt className="text-xs text-muted-foreground">{fields.find(field => field.key === key)?.label ?? key}</dt><dd className="whitespace-pre-wrap break-words">{String(value)}</dd></div>)}</dl> : <p className="mt-4 text-sm text-muted-foreground">Für diese Version wurden keine zusätzlichen Formularangaben gespeichert.</p>}<Button className="mt-5" variant="outline" disabled={busy} onClick={() => void download(selected)}><Download className="mr-2 h-4 w-4" />{busy ? "Erstellt …" : "PDF herunterladen"}</Button></> : <p className="text-sm text-muted-foreground">Wähle ein Dokument, um seine gespeicherten Angaben zu sehen.</p>}</section>
      </div> : null}
    </DialogContent>
  </Dialog>;
}
