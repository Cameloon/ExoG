import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownAZ,
  ArrowUpDown,
  CalendarClock,
  Check,
  ChevronRight,
  CircleDot,
  Clock,
  Filter,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Stethoscope,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type CaseRecord,
  type Duty,
  type DutyPriority,
  type EnclosureSlot,
  type SentinelProfile,
} from "@/lib/dashboard-data";
import { formatDue } from "@/lib/duties";
import { ENCLOSURE_STATUSES, ENCLOSURE_TYPES, capacityFromEnclosures } from "@/lib/enclosures";

type DutyCategory = Duty["category"];
const CATEGORIES: DutyCategory[] = [
  "Fütterung",
  "Medizin",
  "Klima",
  "Behörde",
  "Reinigung",
  "Übergabe",
];
const PRIORITIES: DutyPriority[] = ["normal", "hoch", "kritisch"];

const NONE_CASE = "__none__";
const ALL_CASE = "__all__";
const ALL_CATEGORY = "__all__";
const ALL_PRIORITY = "__all__";

const PRIO_WEIGHT: Record<DutyPriority, number> = {
  kritisch: 0,
  hoch: 1,
  normal: 2,
};

const defaultDueIso = (): string => {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  // datetime-local format YYYY-MM-DDTHH:mm
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const PRIO_TONE: Record<DutyPriority, string> = {
  kritisch: "border-destructive/50 text-destructive",
  hoch: "border-amber-500/50 text-amber-500",
  normal: "border-border text-muted-foreground",
};

const ENCLOSURE_TONE: Record<string, string> = {
  belegt: "bg-primary text-primary-foreground",
  frei: "bg-success/20 text-success",
  reinigung: "bg-amber-500/20 text-amber-500",
  wartung: "bg-muted text-muted-foreground",
};

interface Props {
  sentinel: SentinelProfile;
  cases: CaseRecord[];
  wardAssignments?: { wardId: string; caseId: string; name: string; enclosureId: string | null }[];
  activity: { day: string; logs: number }[];
  duties: Duty[];
  onToggleDuty: (id: string, done: boolean) => void;
  onAddDuty: (d: { title: string; caseId?: string; dueIso: string; priority: DutyPriority; category: Duty["category"] }) => Promise<boolean>;
  onJumpToCase: (id: string) => void;
  /** Live only: persist the enclosure list (demo stays static without it). */
  onSaveEnclosures?: (next: EnclosureSlot[]) => Promise<boolean>;
  onAssignWard?: (wardId: string, enclosureId: string) => Promise<boolean>;
  live?: boolean;
}

export const SentinelOverview = ({ sentinel, cases, wardAssignments = [], activity, duties, onToggleDuty, onAddDuty, onJumpToCase, onSaveEnclosures, onAssignWard, live = false }: Props) => {
  const [newDuty, setNewDuty] = useState("");
  const [newCategory, setNewCategory] = useState<DutyCategory>("Klima");
  const [newPriority, setNewPriority] = useState<DutyPriority>("normal");
  const [newCaseId, setNewCaseId] = useState<string>(NONE_CASE);
  const [newDueIso, setNewDueIso] = useState<string>(defaultDueIso());

  const canManageEnclosures = Boolean(onSaveEnclosures);
  const [editor, setEditor] = useState<{ slot: EnclosureSlot; originalId: string | null } | null>(null);
  const [dutySaving, setDutySaving] = useState(false);
  const [enclosureSaving, setEnclosureSaving] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Filter & Sort states
  const [filterCaseId, setFilterCaseId] = useState<string>(ALL_CASE);
  const [filterCategory, setFilterCategory] = useState<string>(ALL_CATEGORY);
  const [filterPriority, setFilterPriority] = useState<string>(ALL_PRIORITY);
  const [sortBy, setSortBy] = useState<"due" | "priority" | "title">("due");

  const hasActiveFilters =
    filterCaseId !== ALL_CASE || filterCategory !== ALL_CATEGORY || filterPriority !== ALL_PRIORITY;

  const filteredAndSortedOpen = useMemo(() => {
    let list = duties.filter((d) => !d.done);
    if (filterCaseId !== ALL_CASE) {
      list = list.filter((d) => d.caseId === filterCaseId);
    }
    if (filterCategory !== ALL_CATEGORY) {
      list = list.filter((d) => d.category === filterCategory);
    }
    if (filterPriority !== ALL_PRIORITY) {
      list = list.filter((d) => d.priority === filterPriority);
    }
    return list.sort((a, b) => {
      if (sortBy === "due") return a.dueIso.localeCompare(b.dueIso);
      if (sortBy === "priority") return PRIO_WEIGHT[a.priority] - PRIO_WEIGHT[b.priority];
      return a.title.localeCompare(b.title);
    });
  }, [duties, filterCaseId, filterCategory, filterPriority, sortBy]);

  const open = filteredAndSortedOpen;
  // ponytail: compare dueIso against now instead of the "Gestern" label —
  // a duty due 3 days ago formats as "dd.mm · time" and landed in "upcoming".
  const nowMs = Date.now();
  const todayStr = new Date().toDateString();
  const overdue = open.filter((d) => d.dueIso && new Date(d.dueIso).getTime() < nowMs);
  const today = open.filter(
    (d) => d.dueIso && new Date(d.dueIso).toDateString() === todayStr && !overdue.includes(d),
  );
  const upcoming = open.filter((d) => !overdue.includes(d) && !today.includes(d));

  const enclosureBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; belegt: number }>();
    sentinel.enclosures.forEach((e) => {
      const cur = map.get(e.type) ?? { total: 0, belegt: 0 };
      cur.total += 1;
      if (e.status === "belegt") cur.belegt += 1;
      map.set(e.type, cur);
    });
    return Array.from(map.entries());
  }, [sentinel.enclosures]);
  const unassignedWards = wardAssignments.filter(
    (ward) => !ward.enclosureId || !sentinel.enclosures.some((enclosure) => enclosure.id === ward.enclosureId),
  );

  const maxLogs = Math.max(1, ...activity.map((a) => a.logs));
  const totalLogs = activity.reduce((s, a) => s + a.logs, 0);

  const toggleDuty = (id: string) => {
    const d = duties.find((x) => x.id === id);
    if (d) onToggleDuty(id, !d.done);
  };

  const addDuty = async () => {
    const t = newDuty.trim();
    if (!t || dutySaving) return;
    setDutySaving(true);
    const saved = await onAddDuty({
      title: t,
      caseId: newCaseId === NONE_CASE ? undefined : newCaseId,
      dueIso: newDueIso || defaultDueIso(),
      priority: newPriority,
      category: newCategory,
    });
    setDutySaving(false);
    if (!saved) return;
    setNewDuty("");
    setNewCaseId(NONE_CASE);
    setNewPriority("normal");
    setNewCategory("Klima");
    setNewDueIso(defaultDueIso());
  };

  const resetFilters = () => {
    setFilterCaseId(ALL_CASE);
    setFilterCategory(ALL_CATEGORY);
    setFilterPriority(ALL_PRIORITY);
    setSortBy("due");
  };

  const caseLabel = (id?: string) => {
    if (!id) return null;
    const c = cases.find((x) => x.id === id);
    return c ? `${c.id} · ${c.german}` : id;
  };

  const initials = sentinel.name.split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "S";
  // Enclosure slots are the real capacity once maintained; application totals
  // remain the fallback until the sentinel creates their first Anlage.
  const cap = capacityFromEnclosures(sentinel.enclosures) ?? sentinel.capacity;
  const capTotal = cap.total;
  const capPct = capTotal > 0 ? Math.min(100, Math.round((cap.used / capTotal) * 100)) : 0;

  const openNewEnclosure = () => {
    setEditorError(null);
    setEditor({ slot: { id: "", type: "Terrarium-Trocken", sizeCm: "", status: "frei" }, originalId: null });
  };

  const openEnclosure = (slot: EnclosureSlot) => {
    setEditorError(null);
    setEditor({ slot, originalId: slot.id });
  };

  const commitEnclosure = async () => {
    if (!editor || !onSaveEnclosures || enclosureSaving || assignmentSaving) return;
    const code = editor.slot.id.trim();
    if (!code) return setEditorError("Kürzel angeben.");
    if (sentinel.enclosures.some((e) => e.id === code && e.id !== editor.originalId)) {
      return setEditorError("Kürzel bereits vergeben.");
    }
    const slot: EnclosureSlot = {
      ...editor.slot,
      id: code,
      sizeCm: editor.slot.sizeCm.trim(),
      occupiedBy: editor.slot.status === "belegt" ? editor.slot.occupiedBy : undefined,
    };
    setEnclosureSaving(true);
    const saved = await onSaveEnclosures(
      editor.originalId === null
        ? [...sentinel.enclosures, slot]
        : sentinel.enclosures.map((e) => (e.id === editor.originalId ? slot : e)),
    );
    setEnclosureSaving(false);
    if (saved) setEditor(null);
    else setEditorError("Nicht gespeichert. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.");
  };

  const deleteEnclosure = async (id: string) => {
    if (!onSaveEnclosures || enclosureSaving || assignmentSaving || !window.confirm("Anlage entfernen?")) return;
    setEnclosureSaving(true);
    const saved = await onSaveEnclosures(sentinel.enclosures.filter((e) => e.id !== id));
    setEnclosureSaving(false);
    if (saved) setEditor(null);
    else setEditorError("Anlage nicht entfernt. Bitte erneut versuchen.");
  };

  const assignWard = async (wardId: string, enclosureId: string) => {
    if (!onAssignWard || !enclosureId || assignmentSaving || enclosureSaving) return;
    setAssignmentSaving(wardId);
    await onAssignWard(wardId, enclosureId);
    setAssignmentSaving(null);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Linke Spalte: Profil + Zertifikate */}
      <section className="lg:col-span-4 flex flex-col space-y-px bg-border">
        <div className="bg-surface p-6">
          <span className="eyebrow">Profil</span>
          <div className="mt-4 flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center bg-primary/10 font-display text-xl text-primary">
              {initials}
            </div>
            <div>
              <div className="font-display text-xl tracking-tight">
                {sentinel.name}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {!live && `Stufe ${sentinel.tier} · `}seit {sentinel.joined}
              </div>
              {sentinel.reactionMinutes > 0 && (
                <div className="mt-1 font-mono text-[10px] text-primary">
                  Ø Reaktion {sentinel.reactionMinutes} Min
                </div>
              )}
            </div>
          </div>

          <ul className="mt-5 space-y-2 text-sm">
            {sentinel.contact.address && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">{sentinel.contact.address}</span>
              </li>
            )}
            {sentinel.contact.phone && (
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono text-xs">{sentinel.contact.phone}</span>
              </li>
            )}
            <li className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-mono text-xs">{sentinel.contact.email}</span>
            </li>
            {sentinel.vetOnCall.name && (
              <li className="flex items-start gap-2 border-t border-border pt-2">
                <Stethoscope className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    Vet on call
                  </div>
                  <div className="text-sm">
                    {sentinel.vetOnCall.name} ·{" "}
                    <span className="font-mono text-xs">{sentinel.vetOnCall.phone}</span>
                  </div>
                </div>
              </li>
            )}
          </ul>
        </div>

        {sentinel.certifications.length > 0 && (
          <div className="bg-surface p-6">
            <span className="eyebrow flex items-center gap-2">
              <ShieldCheck className="h-3 w-3" /> Zertifikate
            </span>
            <ul className="mt-4 space-y-3">
              {sentinel.certifications.map((c) => (
                <li key={c.ref} className="border-l-2 border-primary/40 pl-3">
                  <div className="text-sm">{c.label}</div>
                  <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    <span>{c.authority}</span>
                    <span className="text-primary/70">gültig {c.validUntil}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    Ref {c.ref}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {sentinel.insurance.policy && (
          <div className="bg-surface p-6">
            <span className="eyebrow">Versicherung</span>
            <div className="mt-3 text-sm">{sentinel.insurance.policy}</div>
            <div className="mt-1 font-mono text-[11px] text-muted-foreground">
              Deckung {(sentinel.insurance.coverEur / 1_000_000).toFixed(1)} Mio €
              · gültig bis {sentinel.insurance.validUntil}
            </div>
          </div>
        )}
        <div className="flex-1 bg-background" aria-hidden="true" />
      </section>

      {/* Mittlere + rechte Spalte */}
      <div className="lg:col-span-8 space-y-8">
        {/* Kapazitäts-Visualizer */}
        <section className="border border-border bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-6">
            <div>
              <span className="eyebrow">Kapazitäten · Anlagen</span>
              <h3 className="mt-2 text-xl tracking-tight">
                {cap.used} von {cap.total} Plätzen belegt
              </h3>
            </div>
            <div className="flex items-center gap-3">
              {capTotal > 0 && (
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                  {capPct}% Auslastung
                </span>
              )}
              {canManageEnclosures && (
                <Button size="sm" variant="outline" disabled={enclosureSaving || assignmentSaving !== null} onClick={openNewEnclosure}>
                  <Plus className="mr-1.5 h-4 w-4" /> Anlage
                </Button>
              )}
            </div>
          </div>

          {editor && (
            <EnclosureEditor
              slot={editor.slot}
              isNew={editor.originalId === null}
              error={editorError}
              saving={enclosureSaving || assignmentSaving !== null}
              onChange={(slot) => setEditor((prev) => (prev ? { ...prev, slot } : prev))}
              onCancel={() => setEditor(null)}
              onCommit={commitEnclosure}
              onDelete={() => {
                if (editor.originalId) void deleteEnclosure(editor.originalId);
              }}
            />
          )}

          {wardAssignments.length > 0 && (
            <div className="border-b border-border p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="eyebrow">Pflichtzuordnung · Tier zu Anlage</span>
                <span className={`font-mono text-[10px] uppercase tracking-[0.18em] ${unassignedWards.length ? "text-destructive" : "text-success"}`} role={unassignedWards.length ? "alert" : "status"}>
                  {unassignedWards.length
                    ? `${unassignedWards.length} ${unassignedWards.length === 1 ? "Tier" : "Tiere"} ohne Anlage`
                    : "Alle Tiere zugeordnet"}
                </span>
              </div>
              <div className="mt-4 divide-y divide-border border-y border-border">
                {wardAssignments.map((ward) => {
                  const assigned = sentinel.enclosures.find((enclosure) => enclosure.id === ward.enclosureId);
                  return (
                    <div key={ward.wardId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="truncate text-sm">{ward.name}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{ward.caseId}</div>
                      </div>
                      <Select
                        value={assigned?.id ?? ""}
                        onValueChange={(value) => void assignWard(ward.wardId, value)}
                        disabled={!onAssignWard || assignmentSaving !== null || enclosureSaving || sentinel.enclosures.length === 0}
                      >
                        <SelectTrigger
                          aria-label={`Terrarium für ${ward.caseId} · Pflicht`}
                          aria-required="true"
                          className="h-9 w-full border-border bg-background font-mono text-xs sm:w-72"
                        >
                          <SelectValue placeholder={sentinel.enclosures.length ? "Terrarium zuweisen · Pflicht" : "Zuerst Anlage anlegen"} />
                        </SelectTrigger>
                        <SelectContent>
                          {ward.enclosureId && !assigned && (
                            <SelectItem value={ward.enclosureId} disabled className="font-mono text-xs">
                              Anlage {ward.enclosureId} fehlt · neu zuweisen
                            </SelectItem>
                          )}
                          {sentinel.enclosures.map((enclosure) => {
                            const usedByAnother = wardAssignments.some(
                              (other) => other.wardId !== ward.wardId && other.enclosureId === enclosure.id,
                            );
                            const unavailable = usedByAnother || ["reinigung", "wartung"].includes(enclosure.status);
                            return (
                              <SelectItem key={enclosure.id} value={enclosure.id} disabled={unavailable} className="font-mono text-xs">
                                {enclosure.id} · {enclosure.type}{usedByAnother ? " · belegt" : ["reinigung", "wartung"].includes(enclosure.status) ? ` · ${enclosure.status}` : ""}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {sentinel.enclosures.length > 0 ? (
            <>
              <div className="flex flex-wrap gap-px bg-border">
                {sentinel.enclosures.map((e) => (
                  <div
                    key={e.id}
                    className="group relative min-w-[30%] flex-1 bg-surface md:min-w-[15%]"
                  >
                    <button
                      onClick={() => e.occupiedBy && onJumpToCase(e.occupiedBy)}
                      disabled={!e.occupiedBy}
                      className={`flex h-full w-full flex-col p-4 text-left transition-colors ${
                        e.occupiedBy ? "hover:bg-surface-elevated" : "cursor-default"
                      }`}
                    >
                      <span
                        className={`inline-flex h-5 w-fit items-center px-1.5 font-mono text-[10px] uppercase tracking-[0.18em] ${ENCLOSURE_TONE[e.status]}`}
                      >
                        {e.status}
                      </span>
                      <span className="mt-3 font-display text-lg">{e.id}</span>
                      <span className="mt-0.5 text-[11px] text-muted-foreground">{e.type}</span>
                      <span className="mt-1 font-mono text-[10px] text-muted-foreground">
                        {e.sizeCm} cm
                      </span>
                      {e.occupiedBy && (
                        <span className="mt-2 font-mono text-[10px] text-primary">
                          {e.occupiedBy}
                        </span>
                      )}
                    </button>
                    {canManageEnclosures && (
                      <button
                        onClick={() => openEnclosure(e)}
                        aria-label={`Anlage ${e.id} bearbeiten`}
                        disabled={enclosureSaving || assignmentSaving !== null}
                        className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center text-muted-foreground/60 transition-colors hover:text-foreground"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Breakdown by type */}
              <div className="border-t border-border p-6">
                <span className="eyebrow">Verteilung nach Anlagentyp</span>
                <ul className="mt-4 space-y-3">
                  {enclosureBreakdown.map(([type, v]) => {
                    const pct = (v.belegt / v.total) * 100;
                    return (
                      <li key={type}>
                        <div className="flex items-center justify-between text-sm">
                          <span>{type}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {v.belegt}/{v.total}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-full bg-border">
                          <div
                            className="h-full bg-primary transition-[width] motion-reduce:transition-none"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          ) : (
            <div className="border-t border-border p-6">
              <p className="text-sm text-muted-foreground">Noch keine Anlagen hinterlegt.</p>
              {canManageEnclosures && (
                <Button size="sm" variant="outline" className="mt-4" onClick={openNewEnclosure}>
                  <Plus className="mr-1.5 h-4 w-4" /> Erste Anlage anlegen
                </Button>
              )}
            </div>
          )}
        </section>

        {/* Aktivitäts-Visualizer */}
        <section className="border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow flex items-center gap-2">
              <Activity className="h-3 w-3" /> Aktivität · 7 Tage
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {totalLogs} Einträge gesamt
            </span>
          </div>
          <div className="mt-6 flex items-end gap-2 h-32">
            {activity.map((a) => {
              const h = (a.logs / maxLogs) * 100;
              const isPeak = a.logs === maxLogs;
              return (
                <div key={a.day} className="flex flex-1 flex-col items-center gap-2">
                  <div className="relative flex h-full w-full items-end">
                    <div
                      className={`w-full transition-[height,background-color] motion-reduce:transition-none ${isPeak ? "bg-primary" : "bg-primary/30"}`}
                      style={{ height: `${h}%` }}
                    />
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-foreground">
                      {a.logs}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    {a.day}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pflichten / Todos */}
        <section className="border border-border bg-surface">
          <div className="flex items-baseline justify-between border-b border-border p-6">
            <div>
              <span className="eyebrow flex items-center gap-2">
                <CalendarClock className="h-3 w-3" /> Pflichten
              </span>
              <h3 className="mt-2 text-xl tracking-tight">
                {open.length} offen · {overdue.length} überfällig
              </h3>
            </div>
          </div>

          {/* Quick add */}
          <div className="space-y-2 border-b border-border p-4">
            <div className="flex gap-2">
              <Input
                value={newDuty}
                onChange={(e) => setNewDuty(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addDuty()}
                placeholder="Neue Pflicht erfassen…"
                className="h-9 border-border bg-background font-mono text-sm"
              />
              <Button size="sm" onClick={addDuty} disabled={dutySaving || !newDuty.trim()}>
                <Plus className="mr-1.5 h-4 w-4" /> Hinzufügen
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <Select value={newCategory} onValueChange={(v) => setNewCategory(v as DutyCategory)}>
                <SelectTrigger className="h-9 border-border bg-background font-mono text-xs">
                  <SelectValue placeholder="Kategorie" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c} className="font-mono text-xs">
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={newPriority} onValueChange={(v) => setNewPriority(v as DutyPriority)}>
                <SelectTrigger className="h-9 border-border bg-background font-mono text-xs">
                  <SelectValue placeholder="Priorität" />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p} className="font-mono text-xs uppercase">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={newCaseId} onValueChange={setNewCaseId}>
                <SelectTrigger className="h-9 border-border bg-background font-mono text-xs">
                  <SelectValue placeholder="Fall" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_CASE} className="font-mono text-xs">
                    — kein Fall —
                  </SelectItem>
                  {cases.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="font-mono text-xs">
                      {c.id} · {c.german}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                type="datetime-local"
                value={newDueIso}
                onChange={(e) => setNewDueIso(e.target.value)}
                className="h-9 border-border bg-background font-mono text-xs"
              />
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Fällig: {formatDue(newDueIso)}
            </p>
          </div>

          {/* Filter & Sort Bar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-background/30 p-4">
            <Filter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <Select value={filterCaseId} onValueChange={setFilterCaseId}>
              <SelectTrigger className="h-8 w-auto min-w-[140px] border-border bg-background font-mono text-xs">
                <SelectValue placeholder="Fall" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_CASE} className="font-mono text-xs">
                  Alle Fälle
                </SelectItem>
                {cases.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="font-mono text-xs">
                    {c.id} · {c.german}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="h-8 w-auto min-w-[120px] border-border bg-background font-mono text-xs">
                <SelectValue placeholder="Kategorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_CATEGORY} className="font-mono text-xs">
                  Alle Kategorien
                </SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} className="font-mono text-xs">
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="h-8 w-auto min-w-[120px] border-border bg-background font-mono text-xs">
                <SelectValue placeholder="Priorität" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_PRIORITY} className="font-mono text-xs">
                  Alle Prioritäten
                </SelectItem>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p} className="font-mono text-xs uppercase">
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="ml-auto flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as "due" | "priority" | "title")}>
                <SelectTrigger className="h-8 w-auto min-w-[140px] border-border bg-background font-mono text-xs">
                  <SelectValue placeholder="Sortieren" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="due" className="font-mono text-xs">
                    Fälligkeit
                  </SelectItem>
                  <SelectItem value="priority" className="font-mono text-xs">
                    Priorität
                  </SelectItem>
                  <SelectItem value="title" className="font-mono text-xs">
                    Titel A–Z
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-primary hover:underline"
              >
                <X className="h-3 w-3" /> Filter zurücksetzen
              </button>
            )}
          </div>

          {open.length === 0 && (
            <div className="border-b border-border p-8 text-center">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                Keine offenen Pflichten passen zum Filter
              </span>
            </div>
          )}

          {overdue.length > 0 && (
            <DutyGroup
              label="Überfällig"
              icon={<AlertTriangle className="h-3 w-3 text-destructive" />}
              duties={overdue}
              onToggle={toggleDuty}
              onJumpToCase={onJumpToCase}
              caseLabel={caseLabel}
            />
          )}
          <DutyGroup
            label="Heute"
            icon={<Clock className="h-3 w-3 text-primary" />}
            duties={today}
            onToggle={toggleDuty}
            onJumpToCase={onJumpToCase}
            caseLabel={caseLabel}
          />
          <DutyGroup
            label="Kommend"
            icon={<CircleDot className="h-3 w-3 text-muted-foreground" />}
            duties={upcoming}
            onToggle={toggleDuty}
            onJumpToCase={onJumpToCase}
            caseLabel={caseLabel}
          />

          {duties.some((d) => d.done) && (
            <div className="border-t border-border p-6">
              <span className="eyebrow">Erledigt</span>
              <ul className="mt-3 space-y-2">
                {duties
                  .filter((d) => d.done)
                  .map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground line-through"
                    >
                      <button
                        onClick={() => toggleDuty(d.id)}
                        className="flex h-4 w-4 items-center justify-center border border-primary bg-primary text-primary-foreground"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </button>
                      {d.title}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

interface DutyGroupProps {
  label: string;
  icon: React.ReactNode;
  duties: Duty[];
  onToggle: (id: string) => void;
  onJumpToCase: (id: string) => void;
  caseLabel: (id?: string) => string | null;
}

const DutyGroup = ({ label, icon, duties, onToggle, onJumpToCase, caseLabel }: DutyGroupProps) => {
  if (duties.length === 0) return null;
  return (
    <div className="border-b border-border p-6 last:border-b-0">
      <span className="eyebrow flex items-center gap-2">
        {icon} {label}
      </span>
      <ul className="mt-3 space-y-2">
        {duties.map((d) => (
          <li
            key={d.id}
            className="flex items-start gap-3 border-l-2 border-border bg-background/40 p-3 hover:border-primary/60 transition-colors"
          >
            <button
              onClick={() => onToggle(d.id)}
              className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-border hover:border-primary"
              aria-label="Erledigt"
            />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] ${PRIO_TONE[d.priority]}`}
                >
                  {d.priority}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {d.category}
                </span>
              </div>
              <div className="mt-1.5 text-sm">{d.title}</div>
              <div className="mt-1 flex items-center gap-3 font-mono text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {d.due}
                </span>
                {d.caseId && (
                  <button
                    onClick={() => onJumpToCase(d.caseId!)}
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    {caseLabel(d.caseId)}
                    <ChevronRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

interface EnclosureEditorProps {
  saving: boolean;
  slot: EnclosureSlot;
  isNew: boolean;
  error: string | null;
  onChange: (slot: EnclosureSlot) => void;
  onCancel: () => void;
  onCommit: () => void;
  onDelete: () => void;
}

const EnclosureEditor = ({ slot, isNew, error, saving, onChange, onCancel, onCommit, onDelete }: EnclosureEditorProps) => {
  const fieldLabel = "font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground";
  return (
    <fieldset disabled={saving} className="min-w-0 space-y-3 border-b border-border bg-background/40 p-6">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{isNew ? "Neue Anlage" : `Anlage ${slot.id} bearbeiten`}</span>
        <button onClick={onCancel} aria-label="Abbrechen" className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1">
          <span className={fieldLabel}>Kürzel</span>
          <Input
            value={slot.id}
            onChange={(e) => onChange({ ...slot, id: e.target.value })}
            placeholder="T-07"
            maxLength={12}
            className="h-9 border-border bg-background font-mono text-sm"
          />
        </label>
        <label className="space-y-1">
          <span className={fieldLabel}>Anlagentyp</span>
          <Select value={slot.type} onValueChange={(v) => onChange({ ...slot, type: v as EnclosureSlot["type"] })}>
            <SelectTrigger className="h-9 border-border bg-background font-mono text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENCLOSURE_TYPES.map((t) => (
                <SelectItem key={t} value={t} className="font-mono text-xs">
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1">
          <span className={fieldLabel}>Maße</span>
          <Input
            value={slot.sizeCm}
            onChange={(e) => onChange({ ...slot, sizeCm: e.target.value })}
            placeholder="L×B×H in cm"
            maxLength={40}
            className="h-9 border-border bg-background font-mono text-sm"
          />
        </label>
        <label className="space-y-1">
          <span className={fieldLabel}>Status</span>
          {slot.status === "belegt" ? (
            <div className="flex h-9 items-center border border-border bg-background px-3 font-mono text-xs uppercase text-primary">
              belegt · Tierzuordnung
            </div>
          ) : (
            <Select value={slot.status} onValueChange={(v) => onChange({ ...slot, status: v as EnclosureSlot["status"] })}>
              <SelectTrigger className="h-9 border-border bg-background font-mono text-xs uppercase">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENCLOSURE_STATUSES.filter((status) => status !== "belegt").map((status) => (
                  <SelectItem key={status} value={status} className="font-mono text-xs uppercase">
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </label>
      </div>
      {error && <p className="font-mono text-[11px] text-destructive">{error}</p>}
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onCommit}>
          <Check className="mr-1.5 h-4 w-4" /> Speichern
        </Button>
        {!isNew && (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            Löschen
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
    </fieldset>
  );
};
