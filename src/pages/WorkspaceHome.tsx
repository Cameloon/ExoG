import { lazy, Suspense, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Navigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Building2, ClipboardCheck, ClipboardList, FileText, PawPrint, ShieldCheck, Users } from "lucide-react";
import { AppFeedback } from "@/components/AppFeedback";
import { Button } from "@/components/ui/button";
import { LoadingSnake } from "@/components/ui/loading-snake";
import { useAuth } from "@/hooks/auth-context";
import { WorkspaceLink } from "@/components/workspace/WorkspaceLink";
import { useExternalSupabase } from "@/integrations/external/supabase";
import type { Database } from "@/integrations/supabase/types";
import { fetchMyWards, type WardRow } from "@/lib/care-logs";
import { fetchDuties } from "@/lib/duties";
import { fetchMyWardAssignmentRequests } from "@/lib/ward-assignment-requests";
import { fetchMyShelter, fetchRequestsForShelter, fetchShelterWards, fetchWardInterests, fetchWardsByRegion } from "@/lib/shelters";
const SentinelWorkbench = lazy(() => import("@/components/dashboard/SentinelView").then((module) => ({ default: module.SentinelView })));

type Area = { title: string; description: string; to: string; icon: typeof ClipboardList };
type TaskPriority = "critical" | "high" | "normal";
type WorkspaceTask = { id: string; title: string; description: string; to: string; due?: string; priority: TaskPriority };
type WorkspaceSnapshot = {
  tasks: WorkspaceTask[];
  cases?: WorkspaceCase[];
  counts: { label: string; value: number | string }[];
  empty: { title: string; description: string; to: string; action: string };
};
type WorkspaceCase = {
  id: string;
  caseCode: string;
  name: string;
  species: string | null;
  status: string | null;
  urgency: string | null;
  region: string | null;
  workbenchAvailable: boolean;
};
type Client = SupabaseClient<Database>;

const toWorkspaceCase = (
  ward: Pick<WardRow, "id" | "case_code" | "common_name" | "scientific_name" | "status" | "urgency" | "region">,
  workbenchAvailable = true,
): WorkspaceCase => ({
  id: ward.id,
  caseCode: ward.case_code,
  name: ward.common_name,
  species: ward.scientific_name,
  status: ward.status,
  urgency: ward.urgency ?? null,
  region: ward.region,
  workbenchAvailable,
});

async function fetchAllSentinelWards(client: Client, userId: string): Promise<WardRow[]> {
  const rows: WardRow[] = [];
  for (let page = 0; ; page++) {
    const batch = await fetchMyWards(client, userId, page, 100);
    rows.push(...batch);
    if (batch.length < 100) return rows;
  }
}

const areasFor = (role: string, canBrowseSentinels: boolean): Area[] => {
  if (role === "sentinel") return [
    { title: "Pflege & offene Anfragen", description: "Pflichten, Pflegeprotokolle, Dokumente und Behördenanfragen.", to: "/workspace/care", icon: ClipboardCheck },
    { title: "Tiere & Terrarien", description: "Versorgte Tiere ansehen und jedes Tier einem Terrarium zuordnen.", to: "/workspace/wards", icon: PawPrint },
    { title: "Einrichtungen", description: "Anfragen verwalten und passende Einrichtungen finden.", to: "/workspace/sentinel/network", icon: Building2 },
  ];
  if (role === "behoerde") return [
    { title: "Regionale Vorgänge", description: "Triage, Dringlichkeit und den nächsten zulässigen Schritt prüfen.", to: "/workspace/behoerde", icon: ClipboardList },
    { title: "Tier aufnehmen", description: "Eine neue Aufnahme dokumentieren und ihren Status festlegen.", to: "/workspace/wards?new=1", icon: PawPrint },
    { title: "Sentinels finden", description: "Freigegebene Pflegestellen in der passenden Region suchen.", to: "/workspace/sentinels", icon: Users },
    { title: "Standortprofil", description: "Behördenstandort, Region und Kontaktangaben verwalten.", to: "/workspace/shelters", icon: Building2 },
  ];
  if (role === "einrichtung") return [
    { title: "Standort & Anfragen", description: "Profil, Tieranfragen und Netzwerkzugänge verwalten.", to: "/workspace/shelters", icon: Building2 },
    { title: "Tiere verwalten", description: "Aufnahmen, Tierbestand und Dokumente bearbeiten.", to: "/workspace/wards", icon: PawPrint },
    { title: "Pflege dokumentieren", description: "Pflegeverläufe und offene Aufgaben für eigene Tiere öffnen.", to: "/workspace/care", icon: ClipboardCheck },
    ...(canBrowseSentinels ? [{ title: "Sentinels finden", description: "Freigegebene Pflegestellen im Netzwerk ansehen.", to: "/workspace/sentinels", icon: Users }] : []),
  ];
  if (role === "admin") return [
    { title: "Anträge, Standorte & Rollen", description: "Sentinel-Zugänge, Einrichtungsfreigaben, Adressänderungen und Rollen prüfen.", to: "/workspace/admin", icon: ShieldCheck },
    { title: "Tierbestand", description: "Tieraufnahmen und zugehörige Dokumente verwalten.", to: "/workspace/wards", icon: PawPrint },
    ...(canBrowseSentinels ? [{ title: "Sentinel-Netzwerk", description: "Freigegebene Profile und Zuständigkeiten einsehen.", to: "/workspace/sentinels", icon: Users }] : []),
  ];
  return [
    { title: "Antragsstatus", description: "Den Stand deiner Zugänge und den nächsten Schritt prüfen.", to: "/workspace/access", icon: FileText },
    { title: "Sentinel werden", description: "Den Antrag für eine geprüfte Pflegestelle starten.", to: "/workspace/sentinel/apply", icon: PawPrint },
    { title: "Einrichtung anmelden", description: "Zugang für ein Tierheim oder eine Pflegestation beantragen.", to: "/workspace/shelters", icon: Building2 },
  ];
};

const rank: Record<TaskPriority, number> = { critical: 0, high: 1, normal: 2 };
const priorityLabel: Record<TaskPriority, string> = { critical: "Kritisch", high: "Hoch", normal: "Normal" };
const priorityFor = (value: string | null | undefined): TaskPriority =>
  ["critical", "kritisch"].includes(value ?? "") ? "critical"
    : ["urgent", "hoch", "high"].includes(value ?? "") ? "high" : "normal";

async function fetchWorkspaceSnapshot(client: Client, role: string, userId: string, region: string | null, includeCases = false): Promise<WorkspaceSnapshot> {
  if (includeCases) {
    let cases: WorkspaceCase[] = [];
    if (role === "sentinel") cases = (await fetchAllSentinelWards(client, userId)).map((ward) => toWorkspaceCase(ward));
    else if (role === "behoerde" && region) cases = (await fetchWardsByRegion(client, region)).map((ward) => toWorkspaceCase(ward));
    else if (role === "einrichtung") {
      const shelter = await fetchMyShelter(client, userId);
      if (shelter) cases = (await fetchShelterWards(client, shelter.id))
        .map((ward) => toWorkspaceCase(ward, ward.owner_id === userId));
    }
    return {
      tasks: [],
      cases,
      counts: [],
      empty: { title: "Keine Fälle", description: "Fälle erscheinen hier, sobald sie für deine Rolle vorliegen.", to: "/workspace", action: "Arbeitsplatz öffnen" },
    };
  }

  if (role === "sentinel") {
    const [wardCount, duties, requests] = await Promise.all([
      client.from("ward_listings").select("id", { count: "exact", head: true }).eq("owner_id", userId),
      fetchDuties(client, userId),
      fetchMyWardAssignmentRequests(client, userId),
    ]);
    if (wardCount.error) throw wardCount.error;
    const openDuties = duties.filter((duty) => !duty.done)
      .sort((a, b) => {
        const priority = rank[priorityFor(a.priority)] - rank[priorityFor(b.priority)];
        if (priority) return priority;
        const aDue = Date.parse(a.dueIso);
        const bDue = Date.parse(b.dueIso);
        return (Number.isFinite(aDue) ? aDue : Number.POSITIVE_INFINITY)
          - (Number.isFinite(bDue) ? bDue : Number.POSITIVE_INFINITY);
      });
    const tasks = [
      ...requests.map((request) => ({
        id: request.id,
        title: `Anfrage: ${request.ward?.common_name ?? "Tier"}`,
        description: `${request.ward?.case_code ?? "Fall"} · Bitte bestätige oder lehne die Anfrage ab.`,
        to: "/workspace/care",
        due: "Neue Anfrage",
        priority: priorityFor(request.ward?.urgency),
      })),
      ...openDuties.map((duty) => ({
        id: duty.id,
        title: duty.title,
        description: [duty.caseId, duty.category].filter(Boolean).join(" · "),
        to: "/workspace/care",
        due: duty.due,
        priority: priorityFor(duty.priority),
      })),
    ].sort((a, b) => rank[a.priority] - rank[b.priority]).slice(0, 6);
    return {
      tasks,
      counts: [
        { label: "Tiere in Pflege", value: wardCount.count ?? 0 },
        { label: "Offene Anfragen", value: requests.length },
        { label: "Offene Aufgaben", value: openDuties.length },
      ],
      empty: {
        title: "Keine offenen Pflegeaufgaben",
        description: "Pflegeprotokolle, Tierzuordnungen und neue Behördenanfragen findest du im Pflegebereich.",
        to: "/workspace/care",
        action: "Pflegebereich öffnen",
      },
    };
  }

  if (role === "behoerde") {
    if (!region) return {
      tasks: [],
      cases: [],
      counts: [],
      empty: {
        title: "Zuständigkeit fehlt",
        description: "Hinterlege deine Region im Konto, damit die richtigen Vorgänge angezeigt werden.",
        to: "/workspace/account",
        action: "Konto öffnen",
      },
    };
    const wards = await fetchWardsByRegion(client, region);
    const active = wards.filter((ward) => ward.status === "available" || ward.status === "under_review");
    const tasks = active.map((ward) => ({
      id: ward.id,
      title: ward.common_name,
      description: `${ward.case_code} · ${ward.status === "under_review" ? "In Prüfung" : "Triage"} · ${ward.region ?? region}`,
      to: "/workspace/behoerde",
      priority: priorityFor(ward.urgency),
    })).sort((a, b) => rank[a.priority] - rank[b.priority]).slice(0, 6);
    return {
      tasks,
      counts: [
        { label: "Aktive Vorgänge", value: active.length },
        { label: "Kritische Vorgänge", value: active.filter((ward) => priorityFor(ward.urgency) === "critical").length },
        { label: "Region", value: region },
      ],
      empty: {
        title: "Keine offenen Vorgänge in deiner Region",
        description: "Neue Aufnahmen und regionale Vorgänge erscheinen hier, sobald sie vorliegen.",
        to: "/workspace/behoerde",
        action: "Vorgänge öffnen",
      },
    };
  }

  if (role === "einrichtung") {
    const shelter = await fetchMyShelter(client, userId);
    if (!shelter) return {
      tasks: [{
        id: "shelter-profile",
        title: "Standortprofil vervollständigen",
        description: "Hinterlege Kontaktdaten, Zuständigkeit und Kapazitäten.",
        to: "/workspace/shelters",
        priority: "high",
      }],
      counts: [],
      empty: { title: "", description: "", to: "/workspace/shelters", action: "Standortprofil öffnen" },
    };
    const [requests, interests, wards] = await Promise.all([
      fetchRequestsForShelter(client, shelter.id),
      fetchWardInterests(client, shelter.id),
      fetchShelterWards(client, shelter.id),
    ]);
    const openRequests = requests.filter((request) => request.status === "open");
    const openInterests = interests.filter((interest) => interest.status === "open" || interest.status === "shortlisted");
    return {
      tasks: [
        ...openInterests.map((interest) => ({
          id: interest.id,
          title: `Tieranfrage: ${interest.ward?.common_name ?? "Tier"}`,
          description: `${interest.ward?.case_code ?? "Fall"} · Anfrage prüfen`,
          to: "/workspace/shelters",
          priority: "normal" as const,
        })),
        ...openRequests.map((request) => ({
          id: request.id,
          title: "Sentinel-Anfrage beantworten",
          description: "Eine Pflegestelle wartet auf deine Rückmeldung.",
          to: "/workspace/shelters",
          priority: "normal" as const,
        })),
      ].slice(0, 6),
      counts: [
        { label: "Tiere am Standort", value: wards.length },
        { label: "Offene Tieranfragen", value: openInterests.length },
        { label: "Sentinel-Anfragen", value: openRequests.length },
      ],
      empty: {
        title: "Keine offenen Anfragen",
        description: "Neue Tier- und Sentinel-Anfragen erscheinen hier.",
        to: "/workspace/shelters",
        action: "Standort öffnen",
      },
    };
  }

  if (role === "admin") {
    const [applications, shelterRequests, changeRequests] = await Promise.all([
      client.from("sentinel_applications").select("id", { count: "exact", head: true }).in("status", ["pending", "under_review"]),
      client.from("pending_shelter_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      client.from("sentinel_change_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    const error = applications.error ?? shelterRequests.error ?? changeRequests.error;
    if (error) throw error;
    const tasks: WorkspaceTask[] = [];
    if (applications.count) tasks.push({ id: "applications", title: "Sentinel-Anträge prüfen", description: `${applications.count} offen oder in Prüfung`, to: "/workspace/admin", priority: "high" });
    if (shelterRequests.count) tasks.push({ id: "shelters", title: "Einrichtungszugänge prüfen", description: `${shelterRequests.count} warten auf Freigabe`, to: "/workspace/admin", priority: "normal" });
    if (changeRequests.count) tasks.push({ id: "addresses", title: "Adressänderungen prüfen", description: `${changeRequests.count} warten auf Entscheidung`, to: "/workspace/admin", priority: "normal" });
    return {
      tasks,
      counts: [
        { label: "Sentinel-Anträge", value: applications.count ?? 0 },
        { label: "Einrichtungszugänge", value: shelterRequests.count ?? 0 },
        { label: "Adressänderungen", value: changeRequests.count ?? 0 },
      ],
      empty: {
        title: "Keine offenen Prüfungen",
        description: "Neue Anträge und Änderungen erscheinen hier, sobald sie eingereicht werden.",
        to: "/workspace/admin",
        action: "Adminbereich öffnen",
      },
    };
  }

  const [sentinelApplication, shelterApplication] = await Promise.all([
    client.from("sentinel_applications").select("status").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    client.from("pending_shelter_requests").select("status").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const error = sentinelApplication.error ?? shelterApplication.error;
  if (error) throw error;
  const applicantTask = (kind: "Sentinel" | "Einrichtung", status: string | null): WorkspaceTask => {
    const destination = kind === "Sentinel" ? "/workspace/sentinel/apply" : "/workspace/shelters";
    if (!status) return {
      id: kind,
      title: `${kind}-Zugang beantragen`,
      description: kind === "Sentinel" ? "Den Antrag für eine geprüfte Pflegestelle starten." : "Zugang für einen Tierheim- oder Einrichtungsstandort beantragen.",
      to: destination,
      priority: "normal",
    };
    if (status === "pending" || status === "under_review") return {
      id: kind,
      title: `${kind}-Antrag wird geprüft`,
      description: "Der Antrag ist eingegangen. Du musst ihn nicht erneut einreichen.",
      to: "/workspace/access",
      priority: "normal",
    };
    if (status === "rejected") return {
      id: kind,
      title: `${kind}-Antrag erneut prüfen`,
      description: "Öffne den Antrag, lies die Rückmeldung und korrigiere deine Angaben.",
      to: destination,
      priority: "high",
    };
    return {
      id: kind,
      title: `${kind}-Zugang freigegeben`,
      description: "Aktualisiere deinen Zugang, um die freigegebenen Arbeitsbereiche zu öffnen.",
      to: "/workspace/access",
      priority: "normal",
    };
  };
  const sentinelStatus = sentinelApplication.data?.status ?? null;
  const shelterStatus = shelterApplication.data?.status ?? null;
  return {
    tasks: [applicantTask("Sentinel", sentinelStatus), applicantTask("Einrichtung", shelterStatus)],
    counts: [{ label: "Anträge mit Status", value: Number(Boolean(sentinelStatus)) + Number(Boolean(shelterStatus)) }],
    empty: {
      title: "Keine offenen Schritte",
      description: "Deine Anträge und Zugänge werden hier angezeigt.",
      to: "/workspace/access",
      action: "Antragsstatus öffnen",
    },
  };
}

const headingFor = (role: string) => ({
  sentinel: "Meine Arbeit",
  behoerde: "Vorgänge im Blick",
  einrichtung: "Standort & Zusammenarbeit",
  admin: "Prüfungen & Verwaltung",
  user: "Meine nächsten Schritte",
}[role] ?? "Arbeitsplatz");

const roleLabel: Record<string, string> = {
  admin: "Administration",
  behoerde: "Behörde",
  einrichtung: "Einrichtung",
  sentinel: "Sentinel",
  user: "Antragsteller",
};

const leadFor = (role: string) => ({
  sentinel: "Offene Aufgaben und Behördenanfragen, nach Dringlichkeit sortiert.",
  behoerde: "Offene Vorgänge deiner Region, mit dringenden Fällen zuerst.",
  einrichtung: "Offene Tier- und Sentinel-Anfragen sowie aktueller Bestand.",
  admin: "Prüfungen und administrative Entscheidungen, die auf Bearbeitung warten.",
  user: "Antragsstatus und nächste Schritte für deine Zugänge.",
}[role] ?? "Wähle einen Arbeitsbereich.");

const CASE_PHASES = [
  { status: "under_review", label: "In Prüfung" },
  { status: "available", label: "Verfügbar · Triage" },
  { status: "placed", label: "Platziert · Pflege" },
  { status: "withdrawn", label: "Zurückgezogen" },
] as const;

const WorkspacePhaseBoard = ({ cases, role }: { cases: WorkspaceCase[]; role: string }) => (
  <div className="workspace-phase-board" aria-label="Fälle nach Status">
    {CASE_PHASES.map((phase) => {
      const phaseCases = cases.filter((item) => item.status === phase.status);
      return (
        <section className="workspace-phase-column" key={phase.status} aria-labelledby={`phase-${phase.status}`}>
          <div className="workspace-phase-heading">
            <h2 id={`phase-${phase.status}`}>{phase.label}</h2>
            <span className="font-mono text-[10px] text-muted-foreground">{phaseCases.length}</span>
          </div>
          {phaseCases.length ? phaseCases.map((item) => {
            const content = (
              <>
                <span className="workspace-case-code">{item.caseCode}</span>
                <strong>{item.name}</strong>
                {item.species && <small><i>{item.species}</i></small>}
                <small>{item.region ?? "Region unbekannt"}</small>
                <small className={`workspace-task-priority ${priorityFor(item.urgency)}`}>{priorityLabel[priorityFor(item.urgency)]}</small>
                {!item.workbenchAvailable && <small>Pflege-Ansicht für diesen Zugang nicht verfügbar.</small>}
              </>
            );
            const to = role === "behoerde"
              ? `/workspace/behoerde?ward=${encodeURIComponent(item.id)}`
              : `/workspace/care?case=${encodeURIComponent(item.caseCode)}`;
            return item.workbenchAvailable ? (
              <WorkspaceLink key={item.id} to={to} className="workspace-phase-card">{content}</WorkspaceLink>
            ) : (
              <div key={item.id} className="workspace-phase-card">{content}</div>
            );
          }) : <p className="p-4 text-xs text-muted-foreground">Keine Fälle in dieser Phase.</p>}
        </section>
      );
    })}
  </div>
);

export default function WorkspaceHome() {
  const auth = useAuth();
  const supabase = useExternalSupabase();
  const [searchParams] = useSearchParams();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const areas = areasFor(auth.role, auth.canBrowseSentinels);
  const userId = auth.user?.id;
  const requestedView = searchParams.get("view");
  const isViewRole = auth.role === "behoerde" || auth.role === "sentinel" || auth.role === "einrichtung";
  const phaseView = auth.role === "behoerde"
    ? requestedView !== "workbench"
    : (auth.role === "sentinel" || auth.role === "einrichtung") && requestedView === "phases";
  const redirectToWorkbench = auth.role === "behoerde" && requestedView === "workbench";
  const sentinelWorkbench = (auth.role === "sentinel" || auth.role === "einrichtung") && requestedView !== "phases";
  const shouldLoadSnapshot = phaseView || !isViewRole;

  useEffect(() => {
    if (redirectToWorkbench || !shouldLoadSnapshot) {
      setSnapshot(null);
      setLoading(false);
      setError(false);
      return;
    }
    if (auth.loading || !userId) {
      setLoading(auth.loading);
      return;
    }
    let active = true;
    setSnapshot(null);
    setLoading(true);
    setError(false);
    void fetchWorkspaceSnapshot(supabase, auth.role, userId, auth.region, phaseView)
      .then((next) => { if (active) setSnapshot(next); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.loading, auth.region, auth.role, phaseView, redirectToWorkbench, revision, shouldLoadSnapshot, supabase, userId]);

  const tasks = snapshot?.tasks ?? [];
  const primary = tasks[0];

  if (redirectToWorkbench) return <Navigate to="/workspace/behoerde" replace />;

  if (sentinelWorkbench) {
    return (
      <div className="workspace-home workspace-workbench-home">
        <h1>Fall-Werkbank</h1>
        <p className="workspace-home-lede">Pflege, Dokumente und Verlauf für deine Fälle an einem Ort.</p>
        <div className="mt-6">
          <Suspense fallback={<LoadingSnake label="Lade Fall-Werkbank" compact />}>
            <SentinelWorkbench live initialTab="care" />
          </Suspense>
        </div>
      </div>
    );
  }

  if (phaseView) {
    return (
      <div className="workspace-home" data-testid="workspace-phase-home" aria-busy={loading}>
        <h1>Fallphasen</h1>
        <p className="workspace-home-lede">
          Fälle nach dem gespeicherten Status ordnen. Für zugängliche Fälle öffnet ein Klick Pflegeverlauf, Dokumente und nächste Aktionen.
        </p>
        {error && <AppFeedback title="Fallphasen nicht verfügbar" message="Die Fälle konnten nicht geladen werden. Bitte versuche es erneut." onRetry={() => setRevision((n) => n + 1)} />}
        {loading && <div className="mt-6"><LoadingSnake label="Lade Fallphasen" compact /></div>}
        {snapshot && !error && auth.role === "behoerde" && !auth.region ? (
          <section className="workspace-work-list mt-6" aria-labelledby="workspace-region-required">
            <div className="workspace-work-list-header">
              <h2 id="workspace-region-required">Zuständigkeit fehlt</h2>
            </div>
            <div className="p-4">
              <p className="text-sm text-muted-foreground">Hinterlege deine Region im Konto, damit die richtigen Vorgänge angezeigt werden.</p>
              <Button asChild className="mt-4">
                <WorkspaceLink to="/workspace/account">Konto öffnen <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></WorkspaceLink>
              </Button>
            </div>
          </section>
        ) : snapshot && !error ? (
          <div className="mt-6"><WorkspacePhaseBoard cases={snapshot.cases ?? []} role={auth.role} /></div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="workspace-home" data-testid="workspace-home" aria-busy={loading}>
      <div className="workspace-home-grid">
        <section>
          <h1>{headingFor(auth.role)}</h1>
          <p className="workspace-home-lede">{leadFor(auth.role)}</p>
          {error && <AppFeedback title="Arbeitsbereich nicht verfügbar" message="Aktuelle Aufgaben konnten nicht geladen werden. Bitte versuche es erneut." onRetry={() => setRevision((n) => n + 1)} />}
          {!error && (
            <section className="workspace-next" aria-labelledby="workspace-next-title" aria-busy={loading}>
              {loading && <LoadingSnake label="Lade aktuelle Aufgaben" compact />}
              {snapshot && (
              <>
                <div>
                  <span className="workspace-next-label">{primary ? "Nächster Schritt" : "Aktueller Stand"}</span>
                  <h2 id="workspace-next-title">{primary?.title ?? snapshot.empty.title}</h2>
                  <p>
                    {primary
                      ? <>{primary.description}{primary.due ? ` · ${primary.due}` : ""}<span className={`workspace-task-priority ${primary.priority}`}> · {priorityLabel[primary.priority]}</span></>
                      : snapshot.empty.description}
                  </p>
                </div>
                <Button asChild>
                  <WorkspaceLink to={primary?.to ?? snapshot.empty.to}>
                    {primary ? "Aufgabe öffnen" : snapshot.empty.action}
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </WorkspaceLink>
                </Button>
              </>
            )}
            </section>
          )}
          <section className="workspace-work-list" aria-labelledby="workspace-task-title">
            <div className="workspace-work-list-header">
              <h2 id="workspace-task-title">Weitere offene Aufgaben</h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {loading ? "…" : error ? "Nicht verfügbar" : Math.max(tasks.length - 1, 0)}
              </span>
            </div>
            {!loading && !error && tasks.length <= 1 && (
              <p className="p-4 text-sm text-muted-foreground">
                {tasks.length ? "Keine weiteren offenen Aufgaben." : snapshot?.empty.description}
              </p>
            )}
            {!loading && !error && tasks.slice(1).map((task) => (
              <WorkspaceLink key={task.id} to={task.to} className="workspace-work-row">
                <span className={`workspace-task-dot ${task.priority}`} aria-hidden="true" />
                <div><h3>{task.title}</h3><p>{task.description}{task.due ? ` · ${task.due}` : ""}<span className={`workspace-task-priority ${task.priority}`}> · {priorityLabel[task.priority]}</span></p></div>
                <ArrowRight className="workspace-row-arrow h-4 w-4" aria-hidden="true" />
              </WorkspaceLink>
            ))}
          </section>
          <section className="workspace-work-list" aria-labelledby="workspace-area-title">
            <div className="workspace-work-list-header">
              <h2 id="workspace-area-title">Arbeitsbereiche</h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{areas.length}</span>
            </div>
            {areas.map(({ title, description, to, icon: Icon }) => (
              <WorkspaceLink key={to} to={to} className="workspace-work-row">
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                <div><h3>{title}</h3><p>{description}</p></div>
                <ArrowRight className="workspace-row-arrow h-4 w-4" aria-hidden="true" />
              </WorkspaceLink>
            ))}
          </section>
        </section>
        <aside className="workspace-context" aria-label="Kontoinformationen">
          {snapshot && (
            <section>
              <h2>Aktueller Stand</h2>
              {snapshot.counts.length ? (
                <dl>
                  {snapshot.counts.map((count) => <div key={count.label}><dt>{count.label}</dt><dd>{count.value}</dd></div>)}
                </dl>
              ) : <p>Für diese Rolle liegen noch keine Zähler vor.</p>}
            </section>
          )}
          <section>
            <h2>Dein Zugang</h2>
            <dl>
              <div><dt>Rolle</dt><dd>{roleLabel[auth.role]}</dd></div>
              <div><dt>Region</dt><dd>{auth.region || "Noch nicht festgelegt"}</dd></div>
              <div><dt>Konto</dt><dd>{auth.user?.displayName ?? auth.user?.email ?? "Angemeldet"}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
