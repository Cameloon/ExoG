import { lazy, Suspense, useEffect, useState } from "react";
import { AlertCircle, Check, FileText, House, PawPrint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { toast } from "@/hooks/use-toast";
import { animalRecordChecks } from "@/lib/animal-record-checks";
import { preferredScrollBehavior } from "@/lib/motion";
import {
  INTAKE_TYPES,
  intakeType,
  protectionStatus,
  documentPlan,
  type DocumentKey,
} from "@/lib/animal-workflow";
import { fetchAllCareLogs, wardToCase } from "@/lib/care-logs";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { managesAnimal, type WorkspaceAnimal, type WorkspaceData } from "./useWorkspaceData";
import { useWardPhotos } from "./useWardPhotos";
import { useWorkspaceDraft } from "./useWorkspaceDraft";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { AnimalHistory, AnimalPlacement } from "./AnimalRecordParts";
import { DeskCareEntry } from "./WorkspaceDeskCare";
import { WorkbenchTasks } from "./WorkbenchTasks";
import { WorkspaceAuthorityCase } from "./WorkspaceAuthorityCase";
import type { WorkbenchArea } from "./WorkspaceWorkbench";
const DocumentsHub = lazy(() =>
  import("@/components/dashboard/DocumentsHub").then((m) => ({ default: m.DocumentsHub })),
);
const statuses: Record<string, string> = {
  available: "Verfügbar",
  under_review: "In Prüfung",
  placed: "Platziert",
  withdrawn: "Zurückgezogen",
};
const quarantine: Record<string, string> = {
  unknown: "Quarantäne ungeklärt",
  in_quarantine: "In Quarantäne",
  suspected: "Verdacht / erkrankt",
  quarantine_safe: "Quarantäne-Safe dokumentiert",
};

export function WorkspaceAnimalRecord({
  animal,
  data,
  area,
  onEdit,
  initialTemplate,
}: {
  animal: WorkspaceAnimal;
  data: WorkspaceData;
  area: WorkbenchArea;
  onEdit: () => void;
  initialTemplate: DocumentKey | null;
}) {
  const [historyRevision, setHistoryRevision] = useState(0);
  const [documentOpen, setDocumentOpen] = useState(area === "documents");
  const [documentLoaded, setDocumentLoaded] = useState(area === "documents");
  const [documentDirty, setDocumentDirty] = useState(false);
  const [documentBusy, setDocumentBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { urls: photoMap, error: photoError } = useWardPhotos(animal.images);
  const photoUrls = animal.images
    .map((path) => photoMap[path])
    .filter((url): url is string => Boolean(url));
  const client = useExternalSupabase();
  const [housingBusy, setHousingBusy] = useState(false);
  const [housingError, setHousingError] = useState("");
  const checks = animalRecordChecks(animal);
  const canManage = managesAnimal(data, animal);
  const canReadHistory = animal.owned || data.auth.isAdmin || data.auth.isBehoerde;
  const enclosure = data.profile?.enclosures.find((e) => e.occupiedBy === animal.case_code);
  useWorkspaceDraft(documentDirty, documentBusy || exporting || housingBusy);
  useEffect(() => {
    if (area === "documents") {
      setDocumentOpen(true);
      setDocumentLoaded(true);
    }
  }, [area]);
  const exportHistory = async () => {
    if (exporting || !data.profile) return;
    setExporting(true);
    try {
      const logs = await fetchAllCareLogs(client, animal.id);
      const { exportCareLogsZip } = await import("@/lib/care-log-export");
      await exportCareLogsZip({ caseRecord: wardToCase(animal), logs, sentinel: data.profile });
      toast({
        title: "Pflegeverlauf heruntergeladen",
        description: `${logs.length} Einträge · PDF und Datenpaket`,
      });
    } catch {
      toast({
        title: "Export fehlgeschlagen",
        description: "Bitte erneut versuchen.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };
  const assign = async (id: string) => {
    const target = (data.profile?.enclosures ?? []).find((e) => e.id === id);
    if (
      !animal.owned ||
      !data.auth.user ||
      housingBusy ||
      !target ||
      target.status !== "frei" ||
      target.occupiedBy
    )
      return;
    setHousingBusy(true);
    setHousingError("");
    try {
      await data.assignEnclosure(animal.case_code, id);
    } catch {
      setHousingError("Zuordnung nicht gespeichert. Bitte erneut versuchen.");
    } finally {
      setHousingBusy(false);
    }
  };
  const showDocuments = () => {
    setDocumentOpen(true);
    setDocumentLoaded(true);
    requestAnimationFrame(() =>
      document
        .getElementById("wb-documents")
        ?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() }),
    );
  };
  const facts = (
    <dl className="wb-facts">
      {[
        ["Aufnahme", INTAKE_TYPES[intakeType(animal.intake_type)]],
        ["Fallstatus", statuses[animal.status ?? ""] ?? "Unbekannt"],
        [
          "Alter / Geschlecht",
          [animal.age_estimate, animal.sex].filter(Boolean).join(" · ") || "Ungeklärt",
        ],
        ["Artenschutz", protectionStatus(animal.cites_listing).label],
        ["Pflegeanforderungen", animal.care_requirements || "Nicht hinterlegt"],
        ["Haltung", animal.space_requirements || "Nicht hinterlegt"],
        ["Herkunft", animal.origin_context || "Nicht hinterlegt"],
        ["Vorgeschichte", animal.background || "Nicht hinterlegt"],
      ].map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <article className="wb-case" aria-label={`Tierakte ${animal.case_code}`}>
      <header className="wb-case-heading">
        {photoUrls[0] ? (
          <img src={photoUrls[0]} alt={animal.common_name} className="wb-avatar" />
        ) : (
          <div className="wb-avatar wb-avatar-empty">
            <PawPrint className="h-6 w-6" />
          </div>
        )}
        <div className="wb-case-title">
          <h2>{animal.common_name}</h2>
          <p>
            <i>{animal.scientific_name || "Art noch ungeklärt"}</i>
            <span>·</span>
            <code>{animal.case_code}</code>
          </p>
        </div>
        <div className="wb-case-actions">
          {canManage && (
            <Button size="sm" variant="outline" onClick={onEdit}>
              Tierdaten bearbeiten
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={showDocuments}>
            <FileText className="mr-1 h-3.5 w-3.5" />
            Dokument erstellen
          </Button>
        </div>
      </header>
      <div className="wb-case-status">
        <span className={`wb-status ${animal.urgency === "critical" ? "text-destructive" : ""}`}>
          {animal.urgency === "critical" ? "Kritisch · " : ""}
          {statuses[animal.status ?? ""] ?? "Status offen"}
        </span>
        <span>{quarantine[animal.quarantine_status ?? "unknown"]}</span>
        <span>
          {animal.legal_custody
            ? "Behördliche Verwahrung"
            : "Verwahrung nicht als behördlich erfasst"}
        </span>
      </div>
      <div className="wb-case-summary">
        <section>
          <h3>Unterbringung</h3>
          <div className="wb-place-inline">
            <House className="h-4 w-4" />
            <strong>
              {animal.owned ? (enclosure?.id ?? "Noch keine Anlage") : "In externer Pflege"}
            </strong>
            {animal.owned && (
              <select
                aria-label={`Unterbringung der Tierakte ${animal.case_code}`}
                disabled={housingBusy}
                value=""
                onChange={(e) => void assign(e.target.value)}
              >
                <option value="">{enclosure ? "Umsetzen …" : "Freie Anlage wählen"}</option>
                {data.profile?.enclosures
                  .filter((e) => e.status === "frei" && !e.occupiedBy)
                  .map((e) => (
                    <option value={e.id} key={e.id}>
                      {e.id} · {e.type}
                    </option>
                  ))}
              </select>
            )}
          </div>
          <p>{animal.space_requirements || "Haltungsanforderungen ergänzen."}</p>
          {housingError && (
            <p role="alert" className="text-destructive">
              {housingError}
            </p>
          )}
        </section>
        <section>
          <h3>
            Offene Prüfungen <span>{checks.length}</span>
          </h3>
          {checks.length ? (
            <ul>
              {checks.map((c) => (
                <li key={c}>
                  <AlertCircle className="h-3.5 w-3.5" />
                  {c}
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2">
              <Check className="h-4 w-4" />
              Geprüfte Basisangaben vorhanden.
            </p>
          )}
          {animal.quarantine_until && (
            <p>Quarantänetermin: {new Date(animal.quarantine_until).toLocaleDateString("de-DE")}</p>
          )}
        </section>
      </div>
      <details className="wb-disclosure" open={area === "animals" || area === "animal"}>
        <summary>
          Stammdaten, Herkunft & Haltungsanforderungen <span>Alles in dieser Akte</span>
        </summary>
        <div className="wb-detail-content">{facts}</div>
      </details>
      {area !== "documents" && (
        <div className="wb-care-grid">
          <section className="wb-care-entry">
            {animal.owned ? (
              <DeskCareEntry
                animal={animal}
                author={data.profile?.name ?? ""}
                onSaved={() => setHistoryRevision((r) => r + 1)}
              />
            ) : (
              <div className="p-5">
                <h3>Versorgung in externer Pflege</h3>
                <p className="wb-empty-inline">
                  Die zuständige Pflegestelle dokumentiert die tägliche Versorgung. Deine
                  Verwaltungsrechte bleiben erhalten.
                </p>
              </div>
            )}
          </section>
          <div className="wb-care-context">
            <WorkbenchTasks key={animal.id} data={data} caseCode={animal.case_code} />
            <section className="wb-history">
              <header className="wb-panel-heading">
                <h2>Letzte Pflegeeinträge</h2>
                {canReadHistory && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={exporting}
                    onClick={() => void exportHistory()}
                  >
                    {exporting ? "Exportiert …" : "Exportieren"}
                  </Button>
                )}
              </header>
              {canReadHistory ? (
                <div className="wb-history-scroll">
                  <AnimalHistory animal={animal} revision={historyRevision} />
                </div>
              ) : (
                <p className="wb-empty-inline">
                  Den Pflegeverlauf führt die zuständige Pflegestelle. Für deine Rolle ist er hier
                  nicht freigegeben.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
      <details
        id="wb-documents"
        className="wb-disclosure wb-documents"
        open={documentOpen}
        onToggle={(e) => {
          setDocumentOpen(e.currentTarget.open);
          if (e.currentTarget.open) setDocumentLoaded(true);
        }}
      >
        <summary>
          Dokumente, Nachweise & Behördenbericht{" "}
          <span>
            {documentDirty
              ? "Nicht heruntergeladene Angaben"
              : "Vorlage ausfüllen und direkt exportieren"}
          </span>
        </summary>
        <div className="wb-document-layout">
          <div>
            {documentLoaded && data.profile && (
              <Suspense fallback={<LoadingSnake compact label="Dokumentvorlagen laden" />}>
                <DocumentsHub
                  compact
                  key={animal.id}
                  initialDocument={initialTemplate ?? documentPlan(wardToCase(animal)).primary}
                  caseRecord={wardToCase(animal)}
                  sentinel={data.profile}
                  onDirtyChange={setDocumentDirty}
                  onBusyChange={setDocumentBusy}
                />
              </Suspense>
            )}
          </div>
          <aside>
            <h3>Für die Weitergabe prüfen</h3>
            <ol>
              <li>Richtigen Fall und Empfänger zuordnen.</li>
              <li>Vorlagenangaben und zugehörige Nachweise prüfen.</li>
              <li>Paket herunterladen; erforderliche Prüfung und Unterschriften ergänzen.</li>
              <li>Über den vereinbarten Kanal übermitteln und Eingang gesondert dokumentieren.</li>
            </ol>
            <p>
              Der Download ist weder eine gespeicherte Dokumentenablage noch eine behördliche
              Freigabe.
            </p>
            <p>Nachweise und Laborbefunde werden in der vorhandenen Tierverwaltung geführt.</p>
            <Link to={`/workspace/wards/advanced?search=${encodeURIComponent(animal.case_code)}`}>
              Befund- & Transportverwaltung
            </Link>
          </aside>
        </div>
      </details>
      <details className="wb-disclosure">
        <summary>
          Vermittlung, Bekundungen & externe Pflegestelle{" "}
          <span>
            {
              data.interests.filter(
                (i) => i.ward_id === animal.id && ["open", "shortlisted"].includes(i.status),
              ).length
            }{" "}
            offene Bekundungen
          </span>
        </summary>
        <div className="wb-detail-content desk wb-integrated">
          <AnimalPlacement data={data} animal={animal} />
        </div>
      </details>
      {data.auth.isBehoerde && (
        <details className="wb-disclosure" open={area === "authority"}>
          <summary>Behördenvorgang, Triage & Aufnahme anfragen</summary>
          <div className="wb-detail-content desk wb-integrated">
            <WorkspaceAuthorityCase key={animal.id} data={data} animal={animal} />
          </div>
        </details>
      )}
      <details className="wb-disclosure">
        <summary>
          Fotos & Nachweise <span>{animal.images.length} Tierfotos</span>
        </summary>
        <div className="wb-detail-content">
          {photoUrls.length ? (
            <div className="wb-photos">
              {photoUrls.map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  <img src={url} loading="lazy" alt={`${animal.common_name} · Foto ${i + 1}`} />
                </a>
              ))}
            </div>
          ) : (
            <p className="wb-empty-inline">
              {photoError
                ? "Fotos konnten nicht geladen werden."
                : animal.images.length
                  ? "Fotos werden geladen …"
                  : "Noch keine Fotos hinterlegt."}
            </p>
          )}
          {canManage && (
            <Button variant="outline" size="sm" onClick={onEdit}>
              Fotos & Tierdaten bearbeiten
            </Button>
          )}
        </div>
      </details>
    </article>
  );
}
