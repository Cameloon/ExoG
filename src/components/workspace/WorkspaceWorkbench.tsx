import { lazy, Suspense, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, PawPrint, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { AppFeedback } from "@/components/AppFeedback";
import { animalRecordChecks } from "@/lib/animal-record-checks";
import { useWorkspace, type WorkspaceAnimal } from "./useWorkspaceData";
import { useWorkspaceSelection } from "./useWorkspaceSelection";
import { WorkspaceNavigationGuardContext } from "./navigation-guard";
import { WorkspaceLink as Link } from "./WorkspaceLink";
import { DeskHousing, DeskAuthority } from "./AnimalRecordParts";
import { TodayOverview, DocumentStation } from "./WorkspaceSections";
import { CaseFiles } from "./CaseFiles";
import { WorkbenchTasks } from "./WorkbenchTasks";
import { IntakeForm } from "./WorkspaceIntake";
import { AvailableAnimals, IncomingInterests, ExternalCare } from "./WorkspacePlacements";
import { WorkspaceAnimalRecord } from "./WorkspaceAnimalRecord";
import "./desk.css";
import "./workspace-care.css";
import "./workbench.css";
const WorkspaceNetwork = lazy(() => import("./WorkspaceNetwork"));
const WorkspaceSettings = lazy(() => import("./WorkspaceSettings"));
const WorkspacePlacements = lazy(() => import("./WorkspacePlacements"));
const WorkspaceAdmin = lazy(() => import("./WorkspaceAdmin"));
const IdentificationQueue = lazy(() =>
  import("@/components/dashboard/IdentificationQueue").then((m) => ({
    default: m.IdentificationQueue,
  })),
);
export type WorkbenchArea =
  | "today"
  | "animals"
  | "animal"
  | "care"
  | "housing"
  | "documents"
  | "authority"
  | "identification"
  | "placements"
  | "contacts";
const titles: Record<WorkbenchArea, string> = {
  today: "Heute im Tierheim",
  animals: "Tiere & Fälle",
  animal: "Tiere & Fälle",
  care: "Pflege & Medizin",
  housing: "Plätze & Stationen",
  documents: "Verwaltung & Berichte",
  authority: "Meine Behördenvorgänge",
  identification: "Bestimmungshilfe",
  placements: "Tiere & Fälle",
  contacts: "Kontakte & Organisation",
};

export default function WorkspaceWorkbench({ area = "today" }: { area?: WorkbenchArea }) {
  const data = useWorkspace();
  const [params] = useSearchParams();
  const {
    animalId: selectedId,
    caseCode: requestedCode,
    template,
    selectAnimal,
  } = useWorkspaceSelection();
  const navigate = useNavigate();
  const guard = useContext(WorkspaceNavigationGuardContext);
  const [query, setQuery] = useState(params.get("search") ?? "");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const [contactView, setContactView] = useState<"shelters" | "sentinels">("shelters");
  const [slowLoading, setSlowLoading] = useState(false);
  const explicit = selectedId || requestedCode;
  const selected = explicit
    ? data.animals.find((animal) => {
        if (selectedId) return animal.id === selectedId;
        return animal.case_code === requestedCode;
      })
    : (data.animals.find((animal) => animal.status !== "withdrawn") ?? data.animals[0]);
  const own = data.animals.filter((a) => a.owned);
  const unassigned = own.filter(
    (a) => !data.profile?.enclosures.some((e) => e.occupiedBy === a.case_code),
  );
  const search = query.trim().toLocaleLowerCase("de");
  const animals = data.animals.filter((animal) => {
    const enclosure = data.profile?.enclosures.find((item) => item.occupiedBy === animal.case_code);
    const searchable = `${animal.common_name} ${animal.scientific_name ?? ""} ${animal.case_code} ${animal.region ?? ""} ${enclosure?.id ?? ""}`;
    if (!searchable.toLocaleLowerCase("de").includes(search)) return false;
    switch (filter) {
      case "all":
        return true;
      case "review":
        return animalRecordChecks(animal).length > 0;
      case "unassigned":
        return unassigned.some((item) => item.id === animal.id);
      default:
        return animal.owned;
    }
  });
  const select = (animal: WorkspaceAnimal) => {
    selectAnimal(animal.id);
    setNotice("");
  };
  const pickTask = (code: string) => {
    const animal = data.animals.find((item) => item.case_code === code);
    if (!animal) {
      setNotice("Die Tierakte dieser Aufgabe ist nicht in deinem aktuellen Zugriff.");
      return;
    }
    if (area === "contacts" || area === "housing") {
      navigate(`/workspace/wards?animal=${animal.id}`);
      return;
    }
    select(animal);
  };
  const startEditor = (isNew: boolean) => {
    if (guard && !guard.canNavigate()) return;
    setCreating(isNew);
    setEditing(!isNew);
  };
  const closeEditor = () => {
    if (guard && !guard.canNavigate()) return;
    setCreating(false);
    setEditing(false);
  };
  const onComplete = useCallback(
    (id: string) => {
      setCreating(false);
      setEditing(false);
      selectAnimal(id);
    },
    [selectAnimal],
  );
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [selected?.id]);
  useEffect(() => {
    if (area === "today" && explicit)
      requestAnimationFrame(() =>
        document.getElementById("day-selected")?.scrollIntoView({ block: "start" }),
      );
  }, [area, explicit]);
  useEffect(() => {
    if (!data.loading) {
      setSlowLoading(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowLoading(true), 5000);
    return () => window.clearTimeout(timer);
  }, [data.loading]);
  if (data.auth.isAdmin && area === "today")
    return (
      <Suspense fallback={<LoadingSnake label="Prüfliste laden" />}>
        <WorkspaceAdmin />
      </Suspense>
    );
  if (data.auth.role === "user" && area === "placements")
    return (
      <Suspense fallback={<LoadingSnake compact />}>
        <WorkspacePlacements />
      </Suspense>
    );
  if (data.auth.role === "user")
    return (
      <div className="desk">
        <header className="desk-heading">
          <div>
            <h1>Dein Zugang</h1>
            <p>Freigaben und Anträge für deine Arbeit mit Tieren.</p>
          </div>
        </header>
        <div className="desk-section flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/workspace/access">Antragsstatus öffnen</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/workspace/sentinel/apply">Als Pflegestelle bewerben</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/workspace/shelters/manage">Einrichtung anmelden</Link>
          </Button>
        </div>
      </div>
    );
  if (data.loading)
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 px-4 text-center">
        <LoadingSnake label="Arbeitsplatz laden" />
        {slowLoading && (
          <div role="status" className="max-w-sm border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              Die Verbindung dauert länger als gewöhnlich. Die Daten werden weiter geladen.
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={data.reload}>
              Erneut versuchen
            </Button>
          </div>
        )}
      </div>
    );
  if (data.error)
    return (
      <AppFeedback
        title="Arbeitsplatz nicht verfügbar"
        message="Die Daten konnten nicht vollständig geladen werden. Bitte erneut versuchen."
        onRetry={data.reload}
      />
    );
  function renderAnimalWorkspace() {
    return (
      <>
        <div className="wb-control-bar">
          <label className="wb-search">
            <Search className="h-4 w-4" />
            <span className="sr-only">Arbeitsplatz durchsuchen</span>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tier, Art, Fallnummer, Region oder Anlage suchen"
            />
          </label>
          <label>
            <span className="sr-only">Tierauswahl filtern</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">Alle Tiere · {data.animals.length}</option>
              <option value="owned">In meiner Pflege · {own.length}</option>
              <option value="review">Offene Aktenhinweise</option>
              <option value="unassigned">Ohne Anlage · {unassigned.length}</option>
            </select>
          </label>
        </div>
        <div className="wb-layout">
          <aside className="wb-index" aria-label="Tierauswahl">
            <div className="wb-index-heading">
              <h2>Tierbestand</h2>
              <span>{animals.length}</span>
            </div>
            <div className="wb-animal-list">
              {animals.map((a) => (
                <button
                  key={a.id}
                  className={`wb-animal ${selected?.id === a.id ? "is-selected" : ""}`}
                  aria-pressed={selected?.id === a.id}
                  onClick={() => select(a)}
                  disabled={editing || creating}
                >
                  <span className="wb-animal-top">
                    <strong>{a.common_name}</strong>
                    {a.urgency === "critical" && (
                      <AlertCircle className="h-4 w-4 text-destructive" aria-label="Kritisch" />
                    )}
                  </span>
                  <small>{a.scientific_name || "Art ungeklärt"}</small>
                  <span className="wb-animal-bottom">
                    <code>{a.case_code}</code>
                    <span>
                      {a.owned
                        ? (data.profile?.enclosures.find((e) => e.occupiedBy === a.case_code)?.id ??
                          "Ohne Anlage")
                        : "Externe Pflege"}
                    </span>
                  </span>
                </button>
              ))}
              {!animals.length && (
                <p className="wb-empty-inline">
                  {data.animals.length
                    ? "Keine passenden Tiere. Suche oder Filter ändern."
                    : "Noch keine Tiere im Zugriff."}
                </p>
              )}
            </div>
            {search &&
              data.duties.some((d) => `${d.title} ${d.caseId}`.toLowerCase().includes(search)) && (
                <section className="wb-index-tasks">
                  <h3>Passende Aufgaben</h3>
                  {data.duties
                    .filter((d) => `${d.title} ${d.caseId}`.toLowerCase().includes(search))
                    .map((d) => (
                      <button
                        key={d.id}
                        disabled={!d.caseId}
                        onClick={() => d.caseId && pickTask(d.caseId)}
                      >
                        {d.title}
                        <small>{d.caseId || "Betriebliche Aufgabe"}</small>
                      </button>
                    ))}
                </section>
              )}
            <div className="wb-index-footer">
              <Link to="/workspace/placements">Vermittlung & Übernahmen</Link>
              {data.auth.isExpert && <Link to="/workspace/identification">Bestimmungshilfe</Link>}
              <Link to="/workspace/wards/advanced">Weitere Tiere & Spezialverwaltung</Link>
            </div>
          </aside>
          <div className="wb-main">
            {editing || creating ? (
              <section className="wb-editor">
                <div className="wb-editor-top">
                  <span>{creating ? "Neue Aufnahme" : "Tierdaten bearbeiten"}</span>
                  <Button variant="ghost" size="sm" onClick={closeEditor}>
                    <X className="mr-1 h-4 w-4" />
                    Schließen
                  </Button>
                </div>
                <IntakeForm
                  key={creating ? "new" : selected?.id}
                  data={data}
                  animal={creating ? undefined : selected}
                  onComplete={onComplete}
                />
              </section>
            ) : (
              <>
                {(area === "animals" || area === "animal") && <CaseFiles data={data} />}
                {selected ? (
                  <WorkspaceAnimalRecord
                    key={selected.id}
                    area={area}
                    animal={selected}
                    data={data}
                    onEdit={() => startEditor(false)}
                    initialTemplate={template}
                  />
                ) : (
                  <section className="wb-no-animal">
                    <PawPrint className="h-7 w-7" />
                    <h2>
                      {explicit ? "Tierakte nicht verfügbar" : "Dein Arbeitsplatz ist bereit"}
                    </h2>
                    <p>
                      {explicit
                        ? "Dieses Tier ist nicht in deinem aktuellen Zugriff. Wähle ein anderes Tier aus der Liste."
                        : "Nimm ein Tier auf oder bearbeite eingehende Anfragen. Aufgaben kannst du bereits jetzt erfassen."}
                    </p>
                    <WorkbenchTasks data={data} onSelect={pickTask} />
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  function renderArea() {
    if (editing || creating) return renderAnimalWorkspace();
    switch (area) {
      case "today":
        return (
          <>
            <TodayOverview data={data} onSelect={select} />
            {explicit && selected && (
              <div id="day-selected" className="day-selected">
                <WorkspaceAnimalRecord
                  key={selected.id}
                  area="today"
                  animal={selected}
                  data={data}
                  onEdit={() => startEditor(false)}
                  initialTemplate={null}
                />
              </div>
            )}
          </>
        );
      case "documents":
        return (
          <>
            <DocumentStation
              data={data}
              animal={selected}
              onSelect={select}
              initialTemplate={template}
              onEdit={() => startEditor(false)}
            />
            <details className="wb-disclosure">
              <summary>Konto, Zuständigkeit & Darstellung</summary>
              <Suspense fallback={<LoadingSnake compact />}>
                <WorkspaceSettings />
              </Suspense>
            </details>
          </>
        );
      case "housing":
        return (
          <div className="housing-station">
            <section className="wb-integrated desk wb-housing">
              <DeskHousing data={data} />
            </section>
            <div className="housing-operations">
              <WorkbenchTasks data={data} onSelect={pickTask} />
              <section>
                <h2>Externe Unterbringung</h2>
                <p>Freigaben, Kapazitäten und Aufnahmebereitschaft vor einer Übergabe abstimmen.</p>
                <Link className="wb-text-action mt-3 inline-block" to="/workspace/contacts">
                  {data.auth.canBrowseSentinels ? "Pflegestellen & Fachkontakte ansehen" : "Einrichtungen ansehen"}
                </Link>
              </section>
            </div>
          </div>
        );
      case "authority":
        return (
          <div className="authority-station wb-integrated desk">
            <DeskAuthority data={data} />
          </div>
        );
      case "placements":
        return (
          <div className="placement-station desk">
            <h2 className="wb-block-title">Vermittlung & Adoption</h2>
            {data.auth.isSentinel && <AvailableAnimals data={data} />}{" "}
            {data.auth.isEinrichtung && (
              <>
                <IncomingInterests data={data} />
                <ExternalCare data={data} />
              </>
            )}
          </div>
        );
      case "identification":
        if (!data.auth.isExpert)
          return (
            <AppFeedback
              title="Fachzugang erforderlich"
              message="Die Bestimmungshilfe ist für freigegebene Fachpersonen verfügbar."
            />
          );
        return (
          <Suspense fallback={<LoadingSnake compact />}>
            <IdentificationQueue />
          </Suspense>
        );
      case "contacts": {
        const sentinels = contactView === "sentinels" && data.auth.canBrowseSentinels;
        return (
          <div className="wb-integrated desk">
            <div className="wb-contact-grid">
              <section>
                <div className="workspace-view-switcher mb-3" role="group" aria-label="Kontaktansicht">
                  <button type="button" className={`workspace-view-link ${sentinels ? "" : "is-active"}`} aria-pressed={!sentinels} onClick={() => setContactView("shelters")}>Einrichtungen</button>
                  {data.auth.canBrowseSentinels && (
                    <button type="button" className={`workspace-view-link ${sentinels ? "is-active" : ""}`} aria-pressed={sentinels} onClick={() => setContactView("sentinels")}>Pflegestellen</button>
                  )}
                </div>
                <Suspense fallback={<LoadingSnake compact />}>
                  <WorkspaceNetwork key={sentinels ? "sentinels" : "shelters"} sentinels={sentinels} />
                </Suspense>
              </section>
              <aside>
                <WorkbenchTasks data={data} onSelect={pickTask} />
                <section className="wb-panel">
                  <header className="wb-panel-heading">
                    <h2>Direkte Zusammenarbeit</h2>
                  </header>
                  <div className="p-4 text-sm">
                    <p className="text-muted-foreground">
                      Anfragen und Rückmeldungen bei der jeweiligen Tierakte dokumentieren.
                    </p>
                    {data.auth.isSentinel && (
                      <Link
                        className="wb-text-action mt-3 inline-block"
                        to="/workspace/sentinel/network"
                      >
                        Verbindungen zu Einrichtungen verwalten
                      </Link>
                    )}
                  </div>
                </section>
              </aside>
            </div>
          </div>
        );
      }
      case "animals":
      case "animal":
      case "care":
        return renderAnimalWorkspace();
    }
  }

  return (
    <div className={`workbench workbench-${area}`}>
      <header className="wb-heading">
        <div>
          <h1>
            {area === "today" && data.auth.isBehoerde
              ? "Heute bei der Behörde"
              : area === "today" && data.auth.isSentinel
                ? "Heute in der Pflege"
                : titles[area]}
          </h1>
          <p>
            {data.shelter?.name ?? data.profile?.name} <span>·</span>{" "}
            {data.auth.region || "Region nicht hinterlegt"} <span>·</span>{" "}
            {new Date().toLocaleDateString("de-DE", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        </div>
        {(data.auth.isEinrichtung || data.auth.isBehoerde || data.auth.isAdmin) && (
          <Button onClick={() => startEditor(true)} disabled={creating || editing}>
            <Plus className="mr-2 h-4 w-4" />
            Tier aufnehmen
          </Button>
        )}
      </header>
      {notice && (
        <p role="status" className="wb-inline-error">
          {notice}
        </p>
      )}
      {renderArea()}
    </div>
  );
}
