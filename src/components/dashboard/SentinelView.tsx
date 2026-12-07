import { animalRecordChecks } from "@/lib/animal-record-checks";
import { WorkspaceCareComposer } from "@/components/workspace/WorkspaceCareComposer";
import "@/components/workspace/workspace-care.css";
import { WorkspaceLink as Link } from "@/components/workspace/WorkspaceLink";
import { WorkspaceNavigationGuardContext } from "@/components/workspace/navigation-guard";
import { WorkspaceSelect } from "@/components/workspace/WorkspaceSelect";
import { useLocation } from "react-router-dom";
import { AppFeedback } from "@/components/AppFeedback";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Activity,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  Thermometer,
  Utensils,
  PawPrint,
  Plus,
  Droplets,
  Eye,
  Fingerprint,
  AlertCircle,
  Download,
  ImagePlus,
  X,
} from "lucide-react";
import { CASES, CARE_LOGS, ME_SENTINEL, DUTIES, ACTIVITY_7D, type CareLog, type Duty, type DutyPriority, type EnclosureSlot, type SentinelProfile } from "@/lib/dashboard-data";
import { RATIONALE_RULES, validateRationale, sign } from "@/lib/care-log-validation";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/auth-context";
import { useExternalSupabase } from "@/integrations/external/supabase";
import {
  addCareLog,
  fetchAllCareLogs,
  fetchCareLogPage,
  type CareLogCursor,
  fetchLiveSentinelProfile,
  fetchMyWards,
  wardToCase,
  type WardRow,
} from "@/lib/care-logs";
import { assignWardToEnclosure, capacityFromEnclosures, reflectWardAssignments, saveEnclosures } from "@/lib/enclosures";
import { fetchMyWardAssignmentRequests, respondToWardAssignmentRequest, type IncomingWardAssignmentRequest } from "@/lib/ward-assignment-requests";
import { sniffImage, uploadId } from "@/lib/uploads";
import { addDuty as persistDuty, fetchActivity7d, fetchDuties, formatDue, setDutyDone } from "@/lib/duties";
import { DocumentsHub } from "./DocumentsHub";
import { SentinelOverview } from "./SentinelOverview";
import { IdentificationQueue } from "./IdentificationQueue";
import { LoadingSnake } from "@/components/ui/loading-snake";

type SectionTab = "log" | "docs" | "profile";
type TopTab = "overview" | "care" | "identification";

const BEHAVIORS: NonNullable<CareLog["metrics"]>["behavior"][] = [
  "ruhig",
  "aktiv",
  "aggressiv",
  "apathisch",
  "stressbereit",
];



export const SentinelView = ({ live = false, initialTab = "overview" }: { live?: boolean; initialTab?: TopTab }) => {
  const { user, isExpert, role } = useAuth();
  const location = useLocation();
  const isWorkspace = location.pathname.startsWith("/workspace");
  const [animalSearch, setAnimalSearch] = useState("");
  const workspaceNavigation = useContext(WorkspaceNavigationGuardContext);
  const supabase = useExternalSupabase();

  // ── Live data (only fetched when live=true; demo uses hardcoded data) ──
  const [wards, setWards] = useState<WardRow[]>([]);
  const [logPagination, setLogPagination] = useState<{ ward: string; cursors: (CareLogCursor | null)[] }>({ ward: "", cursors: [null] });
  const [nextLogCursor, setNextLogCursor] = useState<CareLogCursor | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logRevision, setLogRevision] = useState(0);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [photoBusy, setPhotoBusy] = useState(false);
  const [liveLogs, setLiveLogs] = useState<Record<string, CareLog[]>>({});
  const [wardAssignmentRequests, setWardAssignmentRequests] = useState<IncomingWardAssignmentRequest[]>([]);
  const [respondingToAssignment, setRespondingToAssignment] = useState<string | null>(null);
  const [liveSentinel, setLiveSentinel] = useState<SentinelProfile>(ME_SENTINEL);
  const [logCount7d, setLogCount7d] = useState(0);
  const [booting, setBooting] = useState(live);
  const [bootError, setBootError] = useState(false);
  const [bootRevision, setBootRevision] = useState(0);

  const myCases = live
    ? wards.map(wardToCase)
    : CASES.filter((c) => ME_SENTINEL.cases.includes(c.id));
  const sentinel = live ? liveSentinel : ME_SENTINEL;

  const [activeId, setActiveId] = useState("");
  const [logs, setLogs] = useState<Record<string, CareLog[]>>(CARE_LOGS);
  const [section, setSection] = useState<SectionTab>("log");
  const [, setOperationsArea] = useState<"tasks" | "housing" | "profile">("tasks");
  const [topTab, setTopTab] = useState<TopTab>(initialTab);
  const [documentDirty, setDocumentDirty] = useState(false);

  // Duties + activity: demo uses local state on the constants, live persists
  // to the duties table and derives activity from care_logs.
  const [demoDuties, setDemoDuties] = useState<Duty[]>(DUTIES);
  const [liveDuties, setLiveDuties] = useState<Duty[]>([]);
  const [liveActivity, setLiveActivity] = useState<{ day: string; logs: number }[]>(ACTIVITY_7D);
  const duties = live ? liveDuties : demoDuties;
  const activity = live ? liveActivity : ACTIVITY_7D;

  // Per-toggle pre-toggle value, so a failed toggle rolls back to the state
  // before THAT toggle — not to whatever the user toggled afterwards.
  const dutyPrevRef = useRef<Record<string, boolean>>({});

  const handleToggleDuty = (id: string, done: boolean) => {
    if (!live) {
      setDemoDuties((prev) => prev.map((d) => (d.id === id ? { ...d, done } : d)));
      return;
    }
    if (id in dutyPrevRef.current) return;
    dutyPrevRef.current[id] = !done;
    setLiveDuties((prev) => prev.map((d) => (d.id === id ? { ...d, done } : d)));
    setDutyDone(supabase, id, done)
      .then(() => delete dutyPrevRef.current[id])
      .catch((e) => {
        // rollback on failure — otherwise the UI lies until reload
        const before = dutyPrevRef.current[id] ?? !done;
        delete dutyPrevRef.current[id];
        setLiveDuties((prev) => prev.map((d) => (d.id === id ? { ...d, done: before } : d)));
        toast({ title: "Pflicht nicht gespeichert", description: (e as Error).message, variant: "destructive" });
      });
  };

  const handleSaveEnclosures = async (next: EnclosureSlot[]): Promise<boolean> => {
    if (!live || !user) return false;
    const assignedCases = new Set(liveSentinel.enclosures.map((enclosure) => enclosure.occupiedBy).filter(Boolean));
    if (wards.some((ward) => assignedCases.has(ward.case_code) && !next.some((enclosure) => enclosure.occupiedBy === ward.case_code))) {
      toast({ title: "Anlage noch belegt", description: "Ordne das Tier zuerst einer anderen Anlage zu.", variant: "destructive" });
      return false;
    }
    try {
      await saveEnclosures(supabase, user.id, next);
      setLiveSentinel((s) => ({ ...s, enclosures: reflectWardAssignments(next, wards) }));
      return true;
    } catch (e) {
      toast({ title: "Anlagen nicht gespeichert", description: (e as Error).message, variant: "destructive" });
      return false;
    }
  };

  const handleAssignWard = async (wardId: string, enclosureId: string): Promise<boolean> => {
    if (!live || !user) return false;
    const ward = wards.find((item) => item.id === wardId);
    const enclosure = liveSentinel.enclosures.find((item) => item.id === enclosureId);
    if (!ward || !enclosure) return false;
    if (["reinigung", "wartung"].includes(enclosure.status)) {
      toast({ title: "Anlage nicht verfügbar", description: "Wähle eine freie, gereinigte Anlage.", variant: "destructive" });
      return false;
    }
    if (enclosure.occupiedBy && enclosure.occupiedBy !== ward.case_code) {
      toast({ title: "Anlage bereits belegt", description: "Jede Anlage kann nur einem Tier zugeordnet werden.", variant: "destructive" });
      return false;
    }
    const nextEnclosures = assignWardToEnclosure(liveSentinel.enclosures, ward.case_code, enclosureId);
    try {
      await saveEnclosures(supabase, user.id, nextEnclosures);
      setLiveSentinel((s) => ({ ...s, enclosures: reflectWardAssignments(nextEnclosures, wards) }));
      return true;
    } catch (e) {
      toast({ title: "Tierzuordnung nicht gespeichert", description: (e as Error).message, variant: "destructive" });
      return false;
    }
  };

  const handleAddDuty = async (input: { title: string; caseId?: string; dueIso: string; priority: DutyPriority; category: Duty["category"] }): Promise<boolean> => {
    if (!live) {
      setDemoDuties((prev) => [{ id: `D-${Date.now()}`, ...input, due: formatDue(input.dueIso), done: false }, ...prev]);
      return true;
    }
    if (!user) return false;
    try {
      const d = await persistDuty(supabase, { ownerId: user.id, title: input.title, caseCode: input.caseId ?? null,
        category: input.category, priority: input.priority, dueIso: input.dueIso || null });
      setLiveDuties((prev) => [d, ...prev]);
      return true;
    } catch (e) {
      toast({ title: "Pflicht nicht gespeichert", description: (e as Error).message, variant: "destructive" });
      return false;
    }
  };

  const respondToAssignment = async (request: IncomingWardAssignmentRequest, accept: boolean) => {
    if (!user || respondingToAssignment) return;
    setRespondingToAssignment(request.id);
    try {
      const result = await respondToWardAssignmentRequest(supabase, request.id, accept);
      setWardAssignmentRequests((prev) => prev.filter((item) => item.id !== request.id));
      if (result === "accepted") {
        toast({ title: "Tieranfrage angenommen", description: `${request.ward.common_name} wurde deiner Pflege zugewiesen.` });
        setBootRevision((revision) => revision + 1);
      } else if (result === "declined") {
        toast({ title: "Tieranfrage abgelehnt" });
      } else {
        toast({ title: "Anfrage nicht mehr verfügbar", description: "Das Tier wurde inzwischen anderweitig zugewiesen." });
      }
    } catch (e) {
      void fetchMyWardAssignmentRequests(supabase, user.id).then(setWardAssignmentRequests).catch(() => {});
      toast({ title: "Antwort nicht gespeichert", description: (e as Error).message, variant: "destructive" });
    } finally {
      setRespondingToAssignment(null);
    }
  };

  // Bootstrap: pick first case, load live data.
  const requestedCase = new URLSearchParams(location.search).get("case");
  useEffect(() => {
    if (requestedCase) {
      if (myCases.some((c) => c.id === requestedCase)) {
        if (activeId !== requestedCase) setActiveId(requestedCase);
        setTopTab("care");
      } else if (activeId) {
        setActiveId("");
      }
      return;
    }
    if (!activeId && myCases.length > 0) setActiveId(myCases[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, wards, requestedCase]);

  useEffect(() => {
    if (!live || !user) return;
    let active = true;
    setBooting(true); setBootError(false);
    void (async () => {
      try {
        const w = [];
        for (let page = 0; active; page++) {
          const batch = await fetchMyWards(supabase, user.id, page, 100);
          w.push(...batch);
          if (batch.length < 100) break;
        }
        const profile = await fetchLiveSentinelProfile(
            supabase,
            user.id,
            user.displayName ?? "Sentinel",
            user.email ?? "",
            w.length,
          );
        const [d, act, requests] = await Promise.all([
          fetchDuties(supabase, user.id),
          fetchActivity7d(supabase, user.id),
          fetchMyWardAssignmentRequests(supabase, user.id),
        ]);
        if (!active) return;
        setWards(w); setLiveSentinel({ ...profile, enclosures: reflectWardAssignments(profile.enclosures, w) });
        setWardAssignmentRequests(requests);
        setLiveDuties(d);
        setLiveActivity(act);
        // 7d count = sum of the activity buckets — one roundtrip saved.
        setLogCount7d(act.reduce((s, a) => s + a.logs, 0));
      } catch (e) {
        if (active) setBootError(true);
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => { active = false; };
  }, [live, user, supabase, bootRevision]);

  const jumpToCase = (id: string) => {
    if (!saving && myCases.some((c) => c.id === id)) {
      if (hasUnsavedDraft && !window.confirm("Nicht gespeicherte Pflege- oder Dokumentangaben verwerfen?")) return;
      setDocumentDirty(false); reset();
      setActiveId(id);
      setTopTab("care");
      setSection("log");
    }
  };

  const [type, setType] = useState<CareLog["type"]>("Beobachtung");
  const [note, setNote] = useState("");
  const [rationale, setRationale] = useState("");
  const [tempC, setTempC] = useState("");
  const [humidity, setHumidity] = useState("");
  const [feedItem, setFeedItem] = useState("");
  const [feedAmountG, setFeedAmountG] = useState("");
  const [behavior, setBehavior] =
    useState<NonNullable<CareLog["metrics"]>["behavior"] | "">("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const active = myCases.find((c) => c.id === activeId);
  const activeWard = live ? wards.find((w) => w.case_code === activeId) : undefined;
  const activeLogs = live ? liveLogs[activeId] ?? [] : logs[activeId] ?? [];

  const wardId = activeWard?.id;
  const logCursors = logPagination.ward === wardId ? logPagination.cursors : [null];
  const logCursor = logCursors[logCursors.length - 1];
  useEffect(() => {
    if (!live || !wardId) return;
    const controller = new AbortController();
    setLogsLoading(true); setLogsError(null); setLiveLogs({}); setNextLogCursor(null);
    void fetchCareLogPage(supabase, wardId, logCursor, 50, controller.signal)
      .then((page) => { if (!controller.signal.aborted) { setLiveLogs({ [activeId]: page.logs }); setNextLogCursor(page.next); } })
      .catch((e) => { if (!controller.signal.aborted) setLogsError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLogsLoading(false); });
    return () => controller.abort();
  }, [live, wardId, activeId, logCursor, logRevision, supabase]);

  const reset = () => {
    setType("Beobachtung");
    setNote("");
    setRationale("");
    setTempC("");
    setHumidity("");
    setFeedItem("");
    setFeedAmountG("");
    setBehavior("");
    setError(null);
  };

  const hasUnsavedCareDraft = Boolean(
    type !== "Beobachtung" || note.trim() || rationale.trim() || tempC.trim()
      || humidity.trim() || feedItem.trim() || feedAmountG.trim() || behavior,
  );
  const hasUnsavedDraft = hasUnsavedCareDraft || documentDirty;
  const openOverview = () => {
    if (saving) return;
    if (documentDirty && !window.confirm("Nicht heruntergeladene Dokumentangaben verwerfen?")) return;
    setDocumentDirty(false);
    setTopTab("overview");
  };
  useEffect(() => {
    if (!workspaceNavigation) return;
    return workspaceNavigation.register(() => !saving && (!hasUnsavedDraft
      || window.confirm("Nicht gespeicherte Pflege- oder Dokumentangaben verwerfen?")));
  }, [hasUnsavedDraft, saving, workspaceNavigation]);
  useEffect(() => {
    if (!hasUnsavedCareDraft) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedCareDraft]);

  const addLog = async () => {
    if (!activeId) return;
    if (!note.trim()) return setError("Beobachtung darf nicht leer sein.");

    const num = (s: string, min: number, max: number): number | undefined => {
      const n = Number(s);
      return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
    };
    if (tempC && num(tempC, -50, 60) === undefined) return setError("Temperatur muss zwischen -50 °C und 60 °C liegen.");
    if (feedAmountG && num(feedAmountG, 0, 100000) === undefined) return setError("Futtermenge muss zwischen 0 und 100000 g liegen.");
    if (humidity && num(humidity, 0, 100) === undefined) return setError("Luftfeuchte muss zwischen 0 % und 100 % liegen.");

    const metrics: CareLog["metrics"] = {
      tempC: tempC ? num(tempC, -50, 60) : undefined,
      humidity: humidity ? num(humidity, 0, 100) : undefined,
      feedItem: feedItem.trim() || undefined,
      feedAmountG: feedAmountG ? num(feedAmountG, 0, 100000) : undefined,
      behavior: behavior || undefined,
    };

    const v = validateRationale(type, rationale, metrics);
    if (!v.ok) return setError(`Begründung unzureichend für „${type}": ${v.reason}`);

    // Live: persist hash-chained to care_logs and prepend the stored entry.
    if (live) {
      if (!activeWard || !user) return;
      setSaving(true);
      try {
        await addCareLog(supabase, {
          wardId: activeWard.id,
          authorName: sentinel.name,
          type,
          note: note.trim(),
          rationale: rationale.trim(),
          metrics,
        });
        setLogPagination({ ward: activeWard.id, cursors: [null] });
        setLogRevision((v) => v + 1);
        setLogCount7d((c) => c + 1);
        reset();
        toast({ title: "Pflegeeintrag gespeichert", description: "Die Versorgung wurde im Verlauf dokumentiert." });
      } catch (e) {
        setError(`Speichern fehlgeschlagen: ${(e as Error).message}`);
      } finally {
        setSaving(false);
      }
      return;
    }

    const payload = `${activeId}|${type}|${note}|${rationale}|${ME_SENTINEL.name}|${Date.now()}`;
    const entry: CareLog = {
      ts: "soeben",
      author: ME_SENTINEL.name,
      type,
      note: note.trim(),
      rationale: rationale.trim(),
      metrics,
      signature: sign(payload),
    };
    setLogs((prev) => ({ ...prev, [activeId]: [entry, ...(prev[activeId] ?? [])] }));
    reset();
  };

  // Sign ward photo paths for the care view. The bucket is private; owners
  // may read their own folder (storage RLS).
  useEffect(() => {
    if (!live || !activeWard) return;
    const paths = Array.from(new Set(activeWard.images ?? []));
    const missing = paths.filter((p) => !photoUrls[p]);
    if (missing.length === 0) return;
    void (async () => {
      const { data, error } = await supabase.storage
        .from("ward-images")
        .createSignedUrls(missing, 60 * 60);
      if (error || !data) return;
      const next: Record<string, string> = {};
      data.forEach((d, i) => { if (d.signedUrl) next[missing[i]] = d.signedUrl; });
      if (Object.keys(next).length) setPhotoUrls((prev) => ({ ...prev, ...next }));
    })();
  }, [live, activeWard, photoUrls, supabase]);

  const addWardPhotos = async (ward: WardRow, files: File[]) => {
    if (!live || !user || files.length === 0 || photoBusy) return;
    setPhotoBusy(true);
    const uploaded: string[] = [];
    try {
      for (const file of files) {
        const img = await sniffImage(file);
        if (!img) throw new Error(`${file.name}: nur JPG/PNG/WebP/GIF/AVIF bis 10 MB.`);
        const path = `${user.id}/${uploadId()}.${img.ext}`;
        const { error } = await supabase.storage
          .from("ward-images")
          .upload(path, file, { contentType: img.mime, upsert: false });
        if (error) throw error;
        uploaded.push(path);
      }
      const next = [...(ward.images ?? []), ...uploaded];
      const { error } = await supabase.from("ward_listings").update({ images: next }).eq("id", ward.id).select("id").single();
      if (error) throw error;
      setWards((prev) => prev.map((w) => (w.id === ward.id ? { ...w, images: next } : w)));
      toast({ title: "Fotos gespeichert", description: "Nur für vetted Stewards sichtbar." });
    } catch (e) {
      if (uploaded.length > 0) {
        await supabase.storage.from("ward-images").remove(uploaded).catch(() => {});
      }
      toast({
        title: "Foto-Upload fehlgeschlagen",
        description: e instanceof Error ? e.message : "Unbekannter Fehler",
        variant: "destructive",
      });
    } finally {
      setPhotoBusy(false);
    }
  };

  const removeWardPhoto = async (ward: WardRow, path: string) => {
    if (photoBusy || !window.confirm("Dieses Tierfoto entfernen?")) return;
    const next = (ward.images ?? []).filter((p) => p !== path);
    setPhotoBusy(true);
    const { error } = await supabase.from("ward_listings").update({ images: next }).eq("id", ward.id).select("id").single();
    setPhotoBusy(false);
    if (error) {
      toast({ title: "Foto nicht entfernt", description: error.message, variant: "destructive" });
      return;
    }
    setWards((prev) => prev.map((w) => (w.id === ward.id ? { ...w, images: next } : w)));
    await supabase.storage.from("ward-images").remove([path]).catch(() => {});
  };

  const [exporting, setExporting] = useState(false);
  const exportAbort = useRef<AbortController | null>(null);
  useEffect(() => () => exportAbort.current?.abort(), []);
  const handleExport = async () => {
    if (!active) return;
    try {
      setExporting(true);
      const controller = new AbortController();
      exportAbort.current = controller;
      const exportLogs = live && activeWard ? await fetchAllCareLogs(supabase, activeWard.id, 500, controller.signal) : activeLogs;
      controller.signal.throwIfAborted();
      const { exportCareLogsZip } = await import("@/lib/care-log-export");
      await exportCareLogsZip({
        caseRecord: active,
        logs: exportLogs,
        sentinel,
      });
      const nonCompliant = exportLogs.filter(
        (l) => !validateRationale(l.type, l.rationale ?? "", l.metrics).ok,
      ).length;
      toast({
        title: "Export erstellt",
        description: `${exportLogs.length} Einträge · ${nonCompliant} nicht konform · ZIP-Download gestartet`,
      });
    } catch (e) {
      if (exportAbort.current?.signal.aborted) return;
      toast({
        title: "Export fehlgeschlagen",
        description: e instanceof Error ? e.message : "Unbekannter Fehler",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const rule = RATIONALE_RULES[type];
  // ponytail: memoize — the keyword scan runs on every keystroke otherwise
  const validation = useMemo(() => validateRationale(type, rationale, { feedItem: feedItem.trim() || undefined, tempC: tempC ? Number(tempC) : undefined, humidity: humidity ? Number(humidity) : undefined }), [type, rationale, feedItem, tempC, humidity]);


  // Enclosure slots are the real capacity once maintained.
  const cap = capacityFromEnclosures(sentinel.enclosures) ?? sentinel.capacity;
  const capPct = cap.total > 0 ? Math.min(100, (cap.used / cap.total) * 100) : 0;

  // ponytail: block render until live data arrives to avoid demo-flash
  if (live && booting) {
    return (
      <div className="flex justify-center py-10">
        <LoadingSnake label="Lade Sentinel-Profil" compact />
      </div>
    );
  }

  if (live && bootError) return <AppFeedback title="Pflegebereich nicht verfügbar" message="Die Daten konnten nicht geladen werden. Bitte versuche es erneut." onRetry={() => setBootRevision((v) => v + 1)} />;

  return (
    <>
      {isWorkspace && <div className="workspace-care-summary"><span><strong>{myCases.length}</strong> Tiere in Pflege</span><button onClick={() => { setOperationsArea("tasks"); openOverview(); }}><strong>{duties.filter(d => !d.done).length}</strong> offene Aufgaben</button><button onClick={() => { setOperationsArea("housing"); openOverview(); }}>Unterbringung <strong>{sentinel.enclosures.length ? `${cap.used} / ${cap.total}` : "Noch keine Anlagen"}</strong></button><span>{live ? logCount7d : 42} Einträge · letzte 7 Tage</span></div>}
      {!isWorkspace && <>
      {/* Sentinel-Profil-Strip */}
      <div className="grid grid-cols-2 gap-px bg-border md:grid-cols-4">
        <div className="bg-background p-4 sm:p-6">
          <div className="flex items-start justify-between">
            <PawPrint className="h-4 w-4 text-muted-foreground" />
            {!live && (
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                Stufe {ME_SENTINEL.tier}
              </span>
            )}
          </div>
          <div className="mt-4 font-display text-2xl tracking-tight sm:mt-6">{sentinel.name}</div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {live && role !== "sentinel" ? "Pflegebereich" : "Sentinel"} · Region {sentinel.region}
          </div>
        </div>
        <div className="bg-background p-4 sm:p-6">
          <div className="flex items-start justify-between">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Kapazität
            </span>
          </div>
          <div className="mt-4 font-display text-4xl tracking-tight sm:mt-6">
            {cap.used}
            <span className="text-muted-foreground">/{cap.total}</span>
          </div>
          <div className="mt-2 h-1 w-full bg-border">
            <div className="h-full bg-primary" style={{ width: `${capPct}%` }} />
          </div>
        </div>
        <div className="bg-background p-4 sm:p-6">
          <div className="flex items-start justify-between">
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {live ? "Meine Wards" : "Nächste Pflicht"}
            </span>
          </div>
          <div className="mt-4 font-display text-2xl tracking-tight sm:mt-6">{live ? wards.length : "14:00"}</div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {live ? "in eigener Pflege" : "Vet-Telefonat · EG-2026-00466"}
          </div>
        </div>
        <div className="bg-background p-4 sm:p-6">
          <div className="flex items-start justify-between">
            <Activity className="h-4 w-4 text-muted-foreground" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              7-Tage-Logs
            </span>
          </div>
          <div className="mt-4 font-display text-4xl tracking-tight sm:mt-6">{live ? logCount7d : 42}</div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Einträge erfasst
          </div>
        </div>
      </div>

      </>}

      {live && wardAssignmentRequests.length > 0 && (
        <section className="mt-6 border border-primary/30 bg-surface p-6" aria-labelledby="authority-ward-requests-title">
          <span className="eyebrow">Neue Anfragen</span>
          <h2 id="authority-ward-requests-title" className="mt-2 font-display text-xl">Tieranfragen von Behörden</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {wardAssignmentRequests.map((request) => (
              <li key={request.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium">{request.ward.common_name} · {request.ward.case_code}</div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    Behörde · {request.ward.region ?? "Region unbekannt"} · {request.ward.urgency}
                  </div>
                  {request.message && <p className="mt-2 text-xs text-muted-foreground">{request.message}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" disabled={respondingToAssignment !== null} onClick={() => void respondToAssignment(request, true)}>
                    {respondingToAssignment === request.id ? "Speichere …" : "Annehmen"}
                  </Button>
                  <Button size="sm" variant="outline" disabled={respondingToAssignment !== null} onClick={() => void respondToAssignment(request, false)}>
                    Ablehnen
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Top-Tabs */}
      <div className={isWorkspace ? "workspace-care-navigation" : "mt-8 flex flex-wrap gap-px bg-border w-fit"}>
        {(
          [
            { k: "overview", label: isWorkspace ? "Aufgaben & Unterbringung" : "Übersicht" },
            { k: "care", label: "Pflege & Dokumente" },
            ...(live && isExpert ? [{ k: "identification" as const, label: "Bestimmungshilfe" }] : []),
          ] as const
        ).map((t) => (
          <button
            key={t.k}
            disabled={saving}
            aria-pressed={topTab === t.k}
            onClick={() => { if (t.k !== topTab && documentDirty && !window.confirm("Nicht heruntergeladene Dokumentangaben verwerfen?")) return; if (t.k !== topTab) setDocumentDirty(false); setTopTab(t.k); }}
            className={`bg-surface px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] transition-colors ${
              topTab === t.k ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

        <div hidden={topTab !== "overview"} className="mt-6">
          <SentinelOverview
            sentinel={sentinel}
            cases={myCases}
            wardAssignments={live ? wards.map((ward) => ({ wardId: ward.id, caseId: ward.case_code, name: ward.common_name, enclosureId: liveSentinel.enclosures.find((enclosure) => enclosure.occupiedBy === ward.case_code)?.id ?? null })) : undefined}
            activity={activity}
            duties={duties}
            onToggleDuty={handleToggleDuty}
            onAddDuty={handleAddDuty}
            onJumpToCase={jumpToCase}
            onSaveEnclosures={live ? handleSaveEnclosures : undefined}
            onAssignWard={live ? handleAssignWard : undefined}
            live={live}
          />
        </div>

      {topTab === "identification" && live && isExpert && <div className="mt-6"><IdentificationQueue /></div>}

      {topTab === "care" && (
      <div className="mt-6">
      <div className={isWorkspace ? "workspace-animal-layout" : "grid gap-8 lg:grid-cols-12"}>
        {/* My animals */}
        <section className={isWorkspace ? "workspace-animal-index" : "lg:col-span-5"}>
          <h2 className="text-xl tracking-tight">{isWorkspace ? "Meine Tiere" : "Meine Pflegestellen"}</h2>
          {isWorkspace && myCases.length > 0 && <WorkspaceSelect aria-label="Aktuelles Tier" className="workspace-mobile-animal h-11" value={activeId} disabled={saving} onChange={jumpToCase}>{!activeId && <option value="">Tier auswählen</option>}{myCases.map(c => <option key={c.id} value={c.id}>{c.german} · {c.id}</option>)}</WorkspaceSelect>}
          {isWorkspace && <Input aria-label="Tiere suchen" placeholder="Tier, Art oder Fallnummer" value={animalSearch} onChange={e => setAnimalSearch(e.target.value)} className="mt-4" />}
          <div className={`mt-4 space-y-px bg-border ${myCases.length ? "workspace-populated-animals" : ""}`}>
            {live && booting && (
              <div className="bg-surface p-4">
                <LoadingSnake label="Lade Wards" compact />
              </div>
            )}
            {live && !booting && myCases.length === 0 && (
              <div className="bg-surface p-4 font-mono text-xs text-muted-foreground">
                Noch keine Tiere in deiner Pflege.
                <Button asChild variant="outline" className="mt-4"><Link to="/wards">Tiere ansehen</Link></Button>
              </div>
            )}
            {myCases.filter(c => !isWorkspace || `${c.german} ${c.species} ${c.id}`.toLocaleLowerCase("de").includes(animalSearch.toLocaleLowerCase("de"))).map((c) => (
              <button
                key={c.id}
                disabled={saving}
                aria-pressed={activeId === c.id}
                onClick={() => { if (activeId === c.id) return; if (hasUnsavedDraft && !window.confirm("Nicht gespeicherte Pflege- oder Dokumentangaben verwerfen und Tier wechseln?")) return; setDocumentDirty(false); reset(); setActiveId(c.id); }}
                className={`flex w-full items-center justify-between bg-surface p-4 text-left transition-colors hover:bg-surface-elevated ${
                  activeId === c.id ? "bg-surface-elevated" : ""
                }`}
              >
                <div>
                  <div className="font-mono text-[11px] text-primary">{c.id}</div>
                  <div className="mt-1 text-sm">{c.german}</div>
                  <div className="font-mono text-[10px] italic text-muted-foreground">
                    {c.species}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    Alter
                  </div>
                  <div className="font-mono text-sm">{c.age}</div>
                </div>
              </button>
            ))}
          </div>

          {isWorkspace && animalSearch && !myCases.some(c => `${c.german} ${c.species} ${c.id}`.toLocaleLowerCase("de").includes(animalSearch.toLocaleLowerCase("de"))) && <p role="status" className="py-4 text-sm text-muted-foreground">Kein Tier gefunden. Ändere deine Suche.</p>}
          {isWorkspace && <Button asChild variant="outline" className="mt-4 w-full"><Link to="/wards">Tierbestand öffnen</Link></Button>}
          {!isWorkspace && <div className="mt-6 border border-border bg-surface p-4">
            <span className="eyebrow">Sentinel-Pledge</span>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              „Pflege ist temporär. Verantwortung ist dauerhaft. Ich übernehme,
              bis eine bessere Stelle gefunden ist — oder ich bin diese Stelle."
            </p>
          </div>}
        </section>

        {/* Care log composer */}
        <section className={isWorkspace ? "workspace-animal-detail" : "lg:col-span-7"}>
          {live && requestedCase && !booting && !active && (
            <AppFeedback title="Fall nicht verfügbar" message="Dieser Fall ist deiner aktuellen Pflege nicht zugeordnet." />
          )}
          {active && (
            <div className="border border-border bg-surface">
              <div className="border-b border-border p-6">
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <h3 className="text-2xl tracking-tight">{active.german}</h3>
                  <span className="font-mono text-[11px] text-primary">{active.id}</span>
                </div>
                <div className="mt-1 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <p className="font-mono text-xs italic text-muted-foreground">{active.species}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExport}
                    disabled={exporting || (!live && activeLogs.length === 0)}
                  >
                    <Download className="mr-2 h-3.5 w-3.5" />
                    {exporting ? "Erstelle…" : "Behörden-Export (PDF + JSON)"}
                  </Button>
                </div>
              </div>

              {live && activeWard && (!isWorkspace || section === "profile") && (
                <div className="border-b border-border p-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="eyebrow flex items-center gap-2">
                      <ImagePlus className="h-3 w-3" /> Fotos
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      {photoBusy ? "Speichere …" : `${activeWard.images?.length ?? 0} Bilder`}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {(activeWard.images ?? []).map((path) => (
                      <div key={path} className="relative h-20 w-24 overflow-hidden border border-border bg-muted">
                        {photoUrls[path]
                          ? <img src={photoUrls[path]} alt="Ward-Foto" loading="lazy" className="h-full w-full object-cover" />
                          : <div className="h-full w-full animate-pulse bg-muted" />}
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={() => void removeWardPhoto(activeWard, path)}
                          aria-label="Foto entfernen"
                          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center bg-background/90 text-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    <label className={`flex h-20 w-24 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-border bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary ${photoBusy ? "pointer-events-none opacity-50" : ""}`}>
                      <ImagePlus className="h-4 w-4" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.15em]">Hinzufügen</span>
                      <input
                        type="file"
                        aria-label="Tierfotos hinzufügen"
                        disabled={photoBusy}
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = e.target.files ? Array.from(e.target.files) : [];
                          e.target.value = "";
                          void addWardPhotos(activeWard, files);
                        }}
                      />
                    </label>
                  </div>
                  <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                    Nur für vetted Stewards sichtbar.
                  </p>
                </div>
              )}

              {/* Sub-tabs: Pflege-Log / Dokumente */}
              <div className="flex gap-px bg-border">
                {(
                  [
                    { k: "log", label: "Pflege-Log" },
                    { k: "docs", label: "Dokumente" },
                    ...(isWorkspace ? [{ k: "profile" as const, label: "Tierakte & Fotos" }] : []),
                  ] as const
                ).map((t) => (
                  <button
                    key={t.k}
                    disabled={saving}
                    aria-pressed={section === t.k}
                    onClick={() => { if (t.k !== section && documentDirty && !window.confirm("Nicht heruntergeladene Dokumentangaben verwerfen?")) return; if (t.k !== section) setDocumentDirty(false); setSection(t.k); }}
                    className={`flex-1 bg-surface px-4 py-2.5 text-center font-mono text-[10px] uppercase tracking-[0.2em] transition-colors ${
                      section === t.k
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {isWorkspace && activeWard && section === "profile" && <div className="p-6 space-y-6">
                <h4 className="text-lg font-medium">Haltung & Hintergrund</h4>
                <section aria-label="Aktenprüfung" className="border-y border-border py-4">
                  <h5 className="text-sm font-medium">Aktenprüfung · {animalRecordChecks(activeWard).length} offene Hinweise</h5>
                  {animalRecordChecks(activeWard).length ? <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">{animalRecordChecks(activeWard).map(check => <li key={check}>{check}</li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">Die geprüften Basisangaben sind vorhanden. Nachweise und fachliche Freigaben separat prüfen.</p>}
                  {activeWard.quarantine_until && <p className="mt-3 text-sm">Quarantänetermin: {new Date(activeWard.quarantine_until).toLocaleDateString("de-DE")}</p>}
                </section>
                <p className="text-sm text-muted-foreground">Unterbringung: {sentinel.enclosures.find(e => e.occupiedBy === active.id)?.id || "Noch keiner Anlage zugeordnet"}</p>
                <Button variant="outline" size="sm" onClick={() => { setOperationsArea("housing"); openOverview(); }}>Unterbringung verwalten</Button>
                <dl className="grid gap-5 sm:grid-cols-2">{[["Pflegeanforderungen", activeWard.care_requirements], ["Unterbringung", activeWard.space_requirements], ["Vorgeschichte", activeWard.background], ["Herkunft", activeWard.origin_context], ["Artenschutz / CITES", activeWard.cites_listing], ["Quarantäne", ({ unknown: "Unbekannt", in_quarantine: "In Quarantäne", quarantine_safe: "Quarantäne-Safe", suspected: "Verdacht / erkrankt" })[activeWard.quarantine_status ?? "unknown"]]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-2 whitespace-pre-line text-sm">{value || "Nicht hinterlegt"}</dd></div>)}</dl>
                <Button asChild variant="outline"><Link to={`/wards?search=${encodeURIComponent(active.id)}`}>Tierdaten & Verwaltung öffnen</Link></Button>
              </div>}
              {isWorkspace && section === "log" && duties.some(d => !d.done && d.caseId === active.id) && <details className="workspace-animal-duties"><summary className="cursor-pointer text-sm font-medium">{duties.filter(d => !d.done && d.caseId === active.id).length} offene Aufgaben für {active.german}</summary>{duties.filter(d => !d.done && d.caseId === active.id).map(d => <label key={d.id} className="flex items-start gap-3 py-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={d.done} onChange={e => handleToggleDuty(d.id, e.target.checked)} /><span>{d.title}<small className="block text-muted-foreground">{d.due}</small></span></label>)}</details>}
              {section === "log" && (
              <div className={isWorkspace ? "workspace-care-columns" : undefined}>
              {isWorkspace ? <WorkspaceCareComposer key={active.id} type={type} onType={setType} note={note} onNote={setNote} rationale={rationale} onRationale={setRationale} tempC={tempC} onTempC={setTempC} humidity={humidity} onHumidity={setHumidity} feedItem={feedItem} onFeedItem={setFeedItem} feedAmountG={feedAmountG} onFeedAmountG={setFeedAmountG} behavior={behavior} onBehavior={setBehavior} saving={saving} error={error} onSave={() => void addLog()} /> : <div className="border-b border-border p-6">
                <span className="eyebrow flex items-center gap-2">
                  <ClipboardList className="h-3 w-3" /> Neuer Pflege-Eintrag
                </span>

                {/* Type selector */}
                <div className="mt-4 flex flex-wrap gap-px bg-border">
                  {(["Beobachtung", "Fütterung", "Medizin", "Klima", "Reinigung"] as const).map(
                    (t) => (
                      <button
                        key={t}
                        onClick={() => setType(t)}
                        className={`flex flex-1 items-center justify-center gap-2 bg-surface px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] transition-colors ${
                          type === t ? "text-primary" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {t === "Fütterung" && <Utensils className="h-3 w-3" />}
                        {t === "Klima" && <Thermometer className="h-3 w-3" />}
                        {t}
                      </button>
                    ),
                  )}
                </div>

                {/* Strukturierte Messwerte */}
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      <Thermometer className="h-3 w-3" /> Temperatur (°C)
                    </label>
                    <Input
                      type="number"
                      step="0.1"
                      value={tempC}
                      onChange={(e) => setTempC(e.target.value)}
                      placeholder="z. B. 28.5"
                      className="mt-1 h-9 border-border bg-background font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      <Droplets className="h-3 w-3" /> Luftfeuchte (%)
                    </label>
                    <Input
                      type="number"
                      value={humidity}
                      onChange={(e) => setHumidity(e.target.value)}
                      placeholder="z. B. 70"
                      className="mt-1 h-9 border-border bg-background font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      <Utensils className="h-3 w-3" /> Fütterung
                    </label>
                    <Input
                      value={feedItem}
                      onChange={(e) => setFeedItem(e.target.value)}
                      placeholder="z. B. Maus adult"
                      className="mt-1 h-9 border-border bg-background font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      Menge (g)
                    </label>
                    <Input
                      type="number"
                      value={feedAmountG}
                      onChange={(e) => setFeedAmountG(e.target.value)}
                      placeholder="z. B. 35"
                      className="mt-1 h-9 border-border bg-background font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    <Eye className="h-3 w-3" /> Verhalten
                  </label>
                  <div className="mt-2 flex flex-wrap gap-px bg-border">
                    {BEHAVIORS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBehavior(behavior === b ? "" : b)}
                        className={`flex-1 bg-surface px-3 py-2 text-center font-mono text-[10px] uppercase tracking-[0.2em] transition-colors ${
                          behavior === b
                            ? "text-primary"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-5">
                  <label className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    Beobachtung / Notiz
                  </label>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Werte, Auffälligkeiten, Sichtkontakt…"
                    className="mt-1 min-h-[80px] resize-none border-border bg-background font-mono text-sm"
                  />
                </div>

                <div className="mt-4">
                  <label className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                    Begründung · pflicht für „{type}" *
                  </label>
                  <p className="mt-1 font-mono text-[10px] italic text-muted-foreground">
                    {rule.hint}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {rule.groups.map((g) => {
                      const covered = !validation.missing.includes(g.label);
                      return (
                        <span
                          key={g.label}
                          className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] transition-colors ${
                            covered
                              ? "border-primary/50 text-primary"
                              : "border-border text-muted-foreground"
                          }`}
                        >
                          {covered ? "✓ " : "○ "}
                          {g.label}
                        </span>
                      );
                    })}
                  </div>
                  <Textarea
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    placeholder={`z. B. ${rule.groups.map((g) => g.any[0]).join(" · ")}`}
                    className="mt-2 min-h-[72px] resize-none border-border bg-background font-mono text-sm"
                  />
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span>Min. {rule.minLen} Zeichen · alle Aspekte abdecken</span>
                    <span>
                      {rationale.trim().length}/{rule.minLen}
                    </span>
                  </div>
                </div>

                {error && (
                  <div className="mt-3 flex items-center gap-2 border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-[11px] text-destructive">
                    <AlertCircle className="h-3 w-3" />
                    {error}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between">
                  <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    <Fingerprint className="h-3 w-3" /> {live ? "Hash-Kette" : "Lokal-Hash"} · {sentinel.name}
                  </span>
                  <Button size="sm" onClick={addLog} disabled={!note.trim() || !validation.ok || saving}>
                    <Plus className="mr-2 h-4 w-4" /> {saving ? "Speichere …" : "Eintragen & signieren"}
                  </Button>
                </div>

              </div>}

              <div className={isWorkspace ? "workspace-care-history" : "p-6"}>
                <h4 className="text-base font-medium">Verlauf · {activeLogs.length} Einträge auf dieser Seite</h4>
                {logsLoading && <LoadingSnake label="Lade Verlauf" compact />}
                {logsError && <p role="alert" className="text-destructive">{logsError}</p>}
                {live && <div className="mt-3 flex gap-3">
                  <Button size="sm" variant="outline" disabled={logsLoading || logCursors.length < 2} onClick={() => setLogPagination({ ward: wardId!, cursors: logCursors.slice(0,-1) })}>Neuere</Button>
                  <Button size="sm" variant="outline" disabled={logsLoading || !nextLogCursor} onClick={() => setLogPagination({ ward: wardId!, cursors: [...logCursors, nextLogCursor] })}>Ältere</Button>
                  {exporting && <Button size="sm" variant="outline" onClick={() => exportAbort.current?.abort()}>Export abbrechen</Button>}
                </div>}
                <ul className="mt-4 space-y-4">
                  {activeLogs.map((l, i) => (
                    <li key={i} className="border-t border-border pt-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                          {l.type}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">{l.ts}</span>
                      </div>
                      <p className="mt-1 text-sm">{l.note}</p>

                      {l.metrics &&
                        (l.metrics.tempC !== undefined ||
                          l.metrics.humidity !== undefined ||
                          l.metrics.feedItem ||
                          l.metrics.behavior) && (
                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-muted-foreground">
                            {l.metrics.tempC !== undefined && (
                              <span className="inline-flex items-center gap-1">
                                <Thermometer className="h-3 w-3" /> {l.metrics.tempC}°C
                              </span>
                            )}
                            {l.metrics.humidity !== undefined && (
                              <span className="inline-flex items-center gap-1">
                                <Droplets className="h-3 w-3" /> {l.metrics.humidity}%
                              </span>
                            )}
                            {l.metrics.feedItem && (
                              <span className="inline-flex items-center gap-1">
                                <Utensils className="h-3 w-3" /> {l.metrics.feedItem}
                                {l.metrics.feedAmountG ? ` · ${l.metrics.feedAmountG} g` : ""}
                              </span>
                            )}
                            {l.metrics.behavior && (
                              <span className="inline-flex items-center gap-1">
                                <Eye className="h-3 w-3" /> {l.metrics.behavior}
                              </span>
                            )}
                          </div>
                        )}

                      {l.rationale && (
                        <p className="mt-2 border-l border-border pl-2 font-mono text-[11px] italic text-muted-foreground">
                          Begründung: {l.rationale}
                        </p>
                      )}

                      <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                        <span>— {l.author}</span>
                        {l.signature && (
                          <span className="inline-flex items-center gap-1 text-primary/70">
                            <Fingerprint className="h-3 w-3" /> {l.signature}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                  {activeLogs.length === 0 && !logsLoading && !logsError && (
                    <li className="font-mono text-xs text-muted-foreground">Noch keine Einträge.</li>
                  )}
                </ul>
              </div>
              </div>
              )}

              {section === "docs" && (
                <div className="p-6">
                  <DocumentsHub key={active.id} caseRecord={active} sentinel={sentinel} onDirtyChange={setDocumentDirty} />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      </div>
      )}
    </>
  );
};
