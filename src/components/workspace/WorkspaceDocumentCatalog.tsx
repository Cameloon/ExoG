import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { Download, FilePlus2, History, Save, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATALOG, DOC_GROUPS, STATUS_HINT, STATUS_LABEL, animalsForRegister, groupLabel, registerAnimal, withAnimalCodes, templateById, templatesForScope, type CatalogTemplate, type DocGroup, type DocumentAnimal, type DocumentCase } from "@/lib/documents/catalog";
import { aggregateDocumentNeeds, fetchCitesReferences, type CitesReference } from "@/lib/documents/cites-assessment";
import type { DocumentOrganization } from "@/lib/documents/generic-document";
import { ARCHIVE_STATUS_LABEL, archivedPayload, documentVersions, fetchDocumentArchive, latestDocuments, type ArchivedDocument } from "@/lib/documents/archive";
import { archiveAndExport, exportArchivedDocument, retryDocumentExport, saveDocumentVersion, type DocumentExportResult, type DocumentVersionInput } from "@/lib/documents/workflow";
import { createDocumentDraft, documentDraftDirty, documentDraftKey, documentDraftReducer } from "@/lib/documents/drafts";
import type { CaseFileWithAnimals } from "@/lib/case-files";
import { WorkspaceSelect } from "./WorkspaceSelect";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { preferredScrollBehavior } from "@/lib/motion";
import { plural } from "@/lib/utils";
import type { WorkspaceAnimal, WorkspaceData } from "./useWorkspaceData";
import { useWorkspaceDraft } from "./useWorkspaceDraft";

function organisationOf(data: WorkspaceData): DocumentOrganization {
  const shelter = data.shelter;
  const profile = data.profile;
  return {
    name: shelter?.name ?? profile?.name ?? "Einrichtung",
    region: shelter?.region ?? profile?.region ?? data.auth.region ?? "",
    address: shelter?.address ?? profile?.contact.address ?? "",
    phone: shelter?.contact_phone ?? profile?.contact.phone ?? "",
    email: shelter?.contact_email ?? profile?.contact.email ?? "",
  };
}

function toDocumentAnimal(animal: WorkspaceAnimal, holder: string): DocumentAnimal {
  const codes = withAnimalCodes({ status: animal.status, intake: animal.intake_type });
  return registerAnimal({
    id: animal.id,
    caseCode: animal.case_code,
    name: animal.common_name,
    species: animal.scientific_name,
    listing: animal.cites_listing,
    sex: animal.sex,
    age: animal.age_estimate,
    size: animal.size_estimate,
    region: animal.region,
    status: codes.statusKind,
    intake: codes.intakeKind,
    origin: animal.origin_context,
    custody: animal.legal_custody,
    quarantine: animal.quarantine_status,
    care: animal.care_requirements,
    housing: animal.space_requirements,
    holder,
    createdAt: animal.created_at,
    updatedAt: animal.updated_at,
  });
}

function toDocumentCase(file: CaseFileWithAnimals): DocumentCase {
  return {
    id: file.id,
    reference: file.reference,
    title: file.title,
    authorityName: file.authority_name ?? "",
    authorityReference: file.authority_reference ?? "",
    eventDate: file.event_date ?? "",
    eventLocation: file.event_location ?? "",
    sharedOrigin: file.shared_origin ?? "",
    notes: file.notes ?? "",
  };
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function statusClass(status: ArchivedDocument["status"]) {
  return `doc-chip doc-chip-${status}`;
}

function formDefaults(template: CatalogTemplate, file?: CaseFileWithAnimals | null, animals: DocumentAnimal[] = []) {
  const defaults: Record<string, string> = {};
  if (file) {
    if (template.fields.some((field) => field.key === "issuer") && file.authority_name) defaults.issuer = file.authority_name;
    if (template.fields.some((field) => field.key === "reference") && file.authority_reference) defaults.reference = file.authority_reference;
    if (template.fields.some((field) => field.key === "documentDate") && file.event_date) defaults.documentDate = file.event_date;
  }
  if (template.fields.some((field) => field.key === "documentDate") && !defaults.documentDate) defaults.documentDate = today();
  const sharedSpecies = [...new Set(animals.map((animal) => animal.species).filter(Boolean))];
  if (template.fields.some((field) => field.key === "species") && sharedSpecies.length) defaults.species = sharedSpecies.join(", ");
  if (animals.length === 1 && template.fields.some((field) => field.key === "origin") && animals[0].origin) defaults.origin = animals[0].origin;
  return defaults;
}

type ArchiveListProps = {
  rows: ArchivedDocument[];
  filter?: { wardId?: string; caseFileId?: string; scope?: ArchivedDocument["scope"] };
  error: string;
  busy: boolean;
  onDownload: (row: ArchivedDocument) => void;
  onVersion: (row: ArchivedDocument) => void;
  empty: string;
};

function ArchiveList({ rows, filter, error, busy, onDownload, onVersion, empty }: ArchiveListProps) {
  const [openRoot, setOpenRoot] = useState<string | null>(null);
  const latest = latestDocuments(rows, filter);
  if (error) return <div className="doc-archive-note"><ShieldAlert className="h-4 w-4" /><p>{error}</p></div>;
  if (!latest.length) return <p className="doc-archive-note">{empty}</p>;
  return <div className="doc-archive-list">{latest.map((row) => {
    const versions = documentVersions(rows, row.root_id);
    return <article key={row.id} className="doc-archive-row">
      <div className="doc-archive-main">
        <div><strong>{row.title}</strong><p>{row.reference || "Ohne Referenz"} · Version {row.version} · {new Date(row.created_at).toLocaleString("de-DE")}</p></div>
        <span className={statusClass(row.status)}>{ARCHIVE_STATUS_LABEL[row.status]}</span>
      </div>
      <div className="doc-archive-actions">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => onDownload(row)}><Download className="mr-1 h-3.5 w-3.5" />Archiv-PDF</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onVersion(row)}><FilePlus2 className="mr-1 h-3.5 w-3.5" />Neue Version</Button>
        {versions.length > 1 && <Button size="sm" variant="ghost" onClick={() => setOpenRoot(openRoot === row.root_id ? null : row.root_id)}><History className="mr-1 h-3.5 w-3.5" />{versions.length} Versionen</Button>}
      </div>
      {openRoot === row.root_id && <ol className="doc-version-list">{versions.map((version) => <li key={version.id}><span>Version {version.version}</span><span>{new Date(version.created_at).toLocaleString("de-DE")}</span><span>{ARCHIVE_STATUS_LABEL[version.status]}</span><button disabled={busy} onClick={() => onDownload(version)}>PDF</button></li>)}</ol>}
    </article>;
  })}</div>;
}

type CatalogProps = {
  data: WorkspaceData;
  animal?: WorkspaceAnimal;
  caseFile?: CaseFileWithAnimals;
  scope?: "animal" | "case" | "organization";
  initialTemplateId?: string | null;
};

export function WorkspaceDocumentCatalog({ data, animal, caseFile, scope: requestedScope, initialTemplateId }: CatalogProps) {
  const client = useExternalSupabase();
  const organization = useMemo(() => organisationOf(data), [data]);
  const scope = requestedScope ?? (caseFile ? "case" : "animal");
  const animals = useMemo(() => {
    if (scope === "organization") return [];
    if (caseFile) return caseFile.wardIds.flatMap((id) => {
      const ward = data.animals.find((item) => item.id === id);
      return ward ? [toDocumentAnimal(ward, organization.name)] : [];
    });
    return animal ? [toDocumentAnimal(animal, organization.name)] : [];
  }, [caseFile, animal, data.animals, organization.name, scope]);
  const documentCase = useMemo(() => caseFile ? toDocumentCase(caseFile) : null, [caseFile]);
  const templates = useMemo(() => templatesForScope(scope).filter((template) => !template.register), [scope]);
  const [references, setReferences] = useState<Record<string, CitesReference>>({});
  const [referenceError, setReferenceError] = useState(false);
  const speciesNames = useMemo(() => [...new Set(animals.map((item) => item.species.trim()).filter(Boolean))], [animals]);
  useEffect(() => {
    let active = true;
    setReferences({});
    setReferenceError(false);
    void fetchCitesReferences(client, speciesNames).then((references) => {
        if (!active) return;
        setReferences(references);
      }).catch(() => { if (active) setReferenceError(true); });
    return () => { active = false; };
  }, [client, speciesNames]);
  const needs = useMemo(() => aggregateDocumentNeeds(animals, references, Boolean(caseFile)), [animals, references, caseFile]);
  const recommended = useMemo(() => new Set(needs.filter((need) => need.level === "recommended").map((need) => need.templateId)), [needs]);
  const groups = useMemo(() => DOC_GROUPS.filter((group) => templates.some((template) => template.group === group.id)), [templates]);
  const initial = initialTemplateId ? templateById(initialTemplateId) : undefined;
  const initialGroup = initial && groups.some((item) => item.id === initial.group) ? initial.group : undefined;
  const [group, setGroup] = useState<DocGroup>(initialGroup ?? (scope === "organization" && groups.some((item) => item.id === "betrieb") ? "betrieb" : groups[0]?.id ?? "tier"));
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState((initial && templates.some((template) => template.id === initial.id) ? initial.id : undefined) ?? templates.find((template) => recommended.has(template.id) && !template.existing)?.id ?? templates[0]?.id ?? "");
  const selected = templates.find((template) => template.id === selectedId) ?? templates[0];
  const [drafts, dispatchDraft] = useReducer(documentDraftReducer, {});
  const contextId = scope === "case"
    ? JSON.stringify([caseFile?.id ?? "", [...new Set(caseFile?.wardIds ?? [])].sort()])
    : scope === "animal" ? animal?.id ?? "" : data.shelter?.id ?? data.auth.user?.id ?? "";
  const draftKey = documentDraftKey(data.auth.user?.id ?? "", scope, contextId, selected?.id ?? "");
  const draft = drafts[draftKey] ?? createDocumentDraft(selected ? formDefaults(selected, caseFile, animals) : {}, documentCase?.authorityReference, documentCase?.authorityName);
  const { values, reference, recipient, status, supersedesId, pendingExport, notice, error } = draft;
  const dirty = documentDraftDirty(draft);
  const updateDraft = (content: Partial<Pick<typeof draft, "values" | "reference" | "recipient" | "status">>) => dispatchDraft({ type: "edit", key: draftKey, initial: draft, content });
  const setNotice = (notice: string) => dispatchDraft({ type: "feedback", key: draftKey, initial: draft, notice });
  const setError = (error: string) => dispatchDraft({ type: "feedback", key: draftKey, initial: draft, error });
  const acknowledge = (revisionId: string | null, input: DocumentVersionInput, revision = draft.revision) => dispatchDraft({ type: "acknowledge", key: draftKey, initial: draft, revision, revisionId, input });
  const [busy, setBusy] = useState(false);
  const [archive, setArchive] = useState<ArchivedDocument[]>([]);
  const [archiveError, setArchiveError] = useState("");

  const loadArchive = useCallback(async () => {
    if (!data.auth.user) return;
    try {
      const rows = await fetchDocumentArchive(client, data.auth.user.id);
      setArchive(rows);
      setArchiveError("");
    } catch {
      setArchiveError("Das Dokumentenarchiv ist noch nicht verfügbar. Die Datenbankmigration 00043 muss ausgeführt werden; Exporte bleiben möglich.");
    }
  }, [data.auth.user, client]);

  useEffect(() => { void loadArchive(); }, [loadArchive]);
  useWorkspaceDraft(Object.values(drafts).some(documentDraftDirty), busy);

  const visible = templates.filter((template) => template.group === group && `${template.title} ${template.legalBasis} ${template.purpose}`.toLocaleLowerCase("de").includes(search.trim().toLocaleLowerCase("de")));
  const setValue = (key: string, value: string) => {
    if (!selected) return;
    updateDraft({ values: { ...values, [key]: value } });
  };
  const missingFields = selected ? selected.fields.filter((field) => field.required && !values[field.key]?.trim()).map((field) => field.label) : [];
  const contextFilter = caseFile ? { caseFileId: caseFile.id } : scope === "organization" ? { scope: "organization" as const } : animal ? { wardId: animal.id } : { scope };
  const contextLabel = caseFile ? caseFile.reference : scope === "organization" ? organization.name : animal ? animal.case_code : "";
  const documentInput: DocumentVersionInput = {
    template: selected, values, animals, caseFile: documentCase, organization,
    reference, recipient, status, scope, supersedesId,
  };

  const save = async () => {
    if (busy || !selected || pendingExport) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const input = { ...structuredClone(documentInput), generatedAt: new Date().toISOString() };
      const revisionId = await saveDocumentVersion(client, input);
      acknowledge(revisionId, input);
      setNotice("Version im Archiv gespeichert. Ein Download ist weiterhin kein amtlicher Eingangsnachweis.");
      await loadArchive();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dokument konnte nicht archiviert werden.");
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    if (busy || !selected) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const revision = pendingExport?.revision ?? draft.revision;
      const input = pendingExport?.input ?? (!dirty && draft.savedInput ? draft.savedInput : { ...structuredClone(documentInput), generatedAt: new Date().toISOString() });
      const attempt = pendingExport
        ? await retryDocumentExport(pendingExport.result)
        : await archiveAndExport(client, input, dirty || !supersedesId);
      const result = { ...attempt, revisionId: attempt.revisionId ?? (!dirty ? supersedesId : null) };
      dispatchDraft({ type: "feedback", key: draftKey, initial: draft, pendingExport: result.outcome === "export-failed" ? { result, revision, input } : null });
      if (result.archiveUnavailable) setArchiveError("Nicht archiviert: Die Datenbankmigration 00043 fehlt.");
      if (result.revisionId || result.outcome === "exported") acknowledge(result.revisionId, input, revision);
      if (result.revisionId && !pendingExport) await loadArchive();
      if (result.outcome === "export-failed") {
        setError(result.revisionId
          ? "Version im Archiv gespeichert, Download fehlgeschlagen. Erneut herunterladen verwendet genau diese Version und erzeugt keinen weiteren Archiveintrag."
          : "Download fehlgeschlagen. Erneut herunterladen verwendet denselben Dokumentstand.");
        return;
      }
      setNotice("PDF- und JSON-Paket heruntergeladen. Prüfung, Unterschrift und Übermittlung bleiben manuelle Schritte.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dokument konnte nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  };

  const downloadArchived = async (row: ArchivedDocument) => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await exportArchivedDocument(row, {
        animals: data.animals.map((ward) => toDocumentAnimal(ward, organization.name)),
        caseFile: documentCase, organization,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archivdokument konnte nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  };

  const loadVersion = (row: ArchivedDocument) => {
    const template = templateById(row.template_id);
    if (!template) return;
    const stored = archivedPayload(row);
    setGroup(template.group);
    setSelectedId(template.id);
    const key = documentDraftKey(data.auth.user?.id ?? "", scope, contextId, template.id);
    if (drafts[key]?.pendingExport) return;
    const initial = createDocumentDraft(stored.values);
    const archivedAnimalIds = new Set(row.animal_ids);
    const currentAnimalIds = new Set(animals.map((item) => item.id));
    const sameContext = row.scope === scope
      && row.ward_id === (scope === "animal" ? animal?.id ?? null : null)
      && row.case_file_id === (scope === "case" ? caseFile?.id ?? null : null)
      && archivedAnimalIds.size === currentAnimalIds.size && [...archivedAnimalIds].every((id) => currentAnimalIds.has(id));
    dispatchDraft({ type: "edit", key, initial, content: { values: stored.values, reference: row.reference ?? "", recipient: row.recipient ?? "", status: "draft", supersedesId: sameContext ? row.id : null } });
    dispatchDraft({ type: "feedback", key, initial, notice: sameContext ? `Version ${row.version} geladen. Speichern erzeugt eine neue Version.` : "Angaben übernommen. Die Tierzuordnung hat sich geändert; Speichern erzeugt ein neues Dokument." });
    requestAnimationFrame(() => document.getElementById("doc-catalog-editor")?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() }));
  };

  if (!selected) return <p className="wb-empty-inline">Für diesen Bereich sind keine Registervorlagen hinterlegt.</p>;

  return <section className="doc-catalog" aria-label={caseFile ? `Dokumentenregister ${caseFile.reference}` : scope === "organization" ? "Dokumentenregister Betriebsakte" : `Dokumentenregister ${animal?.case_code ?? "Tierakte"}`}>
    <header className="doc-catalog-head">
      <div>
        <p className="doc-kicker">Dokumentenregister · {scope === "organization" ? "Betriebsakte" : caseFile ? "gemeinsamer Vorgang" : "Tierakte"}</p>
        <h3>{scope === "organization" ? `${organization.name} · Betriebsakte` : caseFile ? `${caseFile.title} · ${caseFile.reference}` : animal ? `${animal.common_name} · ${animal.case_code}` : "Dokumente"}</h3>
        <p>{scope === "organization" ? "Organisationsdokument ohne einzelne Tierzuordnung. Angaben werden aus Einrichtungs- und Betriebsdaten übernommen; Nachweise bleiben manuell zu prüfen." : `${animals.length} ${plural(animals.length, "Tier im Dokument", "Tiere im Dokument")} · automatisch aus Tier-, Arten-, Aufnahme- und Falldaten übernommen. Fehlende Angaben bleiben offen.`}</p>
      </div>
      <label className="doc-search"><Search className="h-4 w-4" /><span className="sr-only">Dokumentenvorlagen durchsuchen</span><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Vorlage, Rechtsgrundlage oder Zweck suchen" /></label>
    </header>

    {scope !== "organization" && <section className="doc-assessment" aria-label="Automatische Dokumentprüfung">
      <div className="doc-assessment-heading"><div><h4>Aus dieser Akte abgeleitet</h4><p>CITES-Referenz, Aufnahmeart und Verwahrung steuern die Auswahl. Offene Rechtsmerkmale werden zur Prüfung angezeigt.</p></div><span>{needs.filter((need) => need.level === "recommended").length} vorbereiten · {needs.filter((need) => need.level === "check").length} prüfen</span></div>
      {referenceError && <p className="doc-assessment-error">Artverzeichnis nicht erreichbar. Die gespeicherten Tierangaben bleiben nutzbar; Art und Listung bitte prüfen.</p>}
      <div className="doc-assessment-list">{needs.map((need) => {
        const template = templateById(need.templateId);
        if (!template || !templates.some((item) => item.id === template.id)) return null;
        return <button key={need.templateId} type="button" onClick={() => { setGroup(template.group); setSelectedId(template.id); setSearch(""); document.getElementById("doc-catalog-editor")?.scrollIntoView({ block: "nearest", behavior: preferredScrollBehavior() }); }}>
          <span className={`doc-assessment-mark ${need.level}`}>{need.level === "recommended" ? "Vorbereiten" : "Prüfen"}</span>
          <span><strong>{template.title}</strong><small>{need.reason}{caseFile && need.names.length < animals.length ? ` · ${need.names.join(", ")}` : ""}</small>{need.missing.length > 0 && <em>Offen: {need.missing.join(" · ")}</em>}</span>
        </button>;
      })}</div>
      <p className="doc-assessment-foot">CITES I–III ist kein EU-Anhang A–D. Eine Anzeige, Kennzeichnung oder Bescheinigung wird erst nach Prüfung der Art, Ausnahmen und des konkreten Vorgangs als erforderlich behandelt.</p>
    </section>}

    <nav className="doc-group-tabs" aria-label="Dokumentengruppen">
      {groups.map((item) => <button key={item.id} type="button" aria-pressed={group === item.id} onClick={() => { setGroup(item.id); setSearch(""); }}>{item.label}<span>{templates.filter((template) => template.group === item.id).length}</span></button>)}
    </nav>

    <div className="doc-catalog-grid">
      <div className="doc-catalog-list" role="list" aria-label="Dokumentenvorlagen">
        <p className="doc-group-description">{DOC_GROUPS.find((item) => item.id === group)?.description}</p>
        {visible.map((template) => <button key={template.id} type="button" role="listitem" aria-pressed={selected.id === template.id} className="doc-template-row" onClick={() => { setSelectedId(template.id); setNotice(""); setError(""); }}>
          <span className="doc-template-title"><strong>{template.title}</strong><small>{template.legalBasis}</small></span>
          <span className="doc-template-badges">
            <span className={`doc-chip doc-chip-${template.status.replace("/", "")}`}>{STATUS_LABEL[template.status]}</span>
            {recommended.has(template.id) && <span className="doc-chip doc-chip-recommended">Empfohlen</span>}
            {template.existing && <span className="doc-chip doc-chip-special">Spezialformular</span>}
          </span>
        </button>)}
        {!visible.length && <p className="wb-empty-inline">Keine Vorlage passt zu dieser Suche.</p>}
      </div>

      <div className="doc-catalog-editor" id="doc-catalog-editor">
        <header>
          <div><p className="doc-kicker">{groupLabel(selected.group)} · Status {selected.status}</p><h3>{selected.title}</h3></div>
          <span className={`doc-chip doc-chip-${selected.status.replace("/", "")}`}>{STATUS_LABEL[selected.status]}</span>
        </header>
        <p className="doc-purpose">{selected.purpose}</p>
        <dl className="doc-legal">
          <div><dt>Rechtsgrundlage</dt><dd>{selected.legalBasis}</dd></div>
          {selected.retention && <div><dt>Aufbewahrung</dt><dd>{selected.retention}</dd></div>}
          <div><dt>Pflichtstatus</dt><dd>{STATUS_HINT[selected.status]}</dd></div>
        </dl>
        {selected.existing && <p className="doc-special-note"><ShieldAlert className="h-4 w-4" />Für diese Vorlage gibt es unten ein Spezialformular mit eigener Pflichtfeldprüfung. Diese Registerfassung übernimmt nur die automatischen Fall- und Tierdaten und ersetzt keine dortige Prüfung.</p>}

        {scope === "organization" ? <dl className="doc-legal">
          <div><dt>Einrichtung</dt><dd>{organization.name}</dd></div>
          <div><dt>Region</dt><dd>{organization.region || "Nicht dokumentiert"}</dd></div>
          <div><dt>Kontakt</dt><dd>{[organization.address, organization.phone, organization.email].filter(Boolean).join(" · ") || "Nicht dokumentiert"}</dd></div>
        </dl> : <details className="doc-auto-details" open>
          <summary>Automatisch übernommene Angaben <span>{caseFile ? "Vorgang + Tiere" : "Tierakte"}</span></summary>
          <div className="doc-auto-grid">
            <div><h4>Vorgang</h4><dl>{documentCase ? [["Fallnummer", documentCase.reference], ["Vorgang", documentCase.title], ["Behörde", documentCase.authorityName || "Nicht dokumentiert"], ["Aktenzeichen", documentCase.authorityReference || "Nicht dokumentiert"], ["Gemeinsame Herkunft", documentCase.sharedOrigin || "Nicht dokumentiert"]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>) : <div><dt>Kein gemeinsamer Vorgang</dt><dd>Dieses Dokument bezieht sich auf eine einzelne Tierakte.</dd></div>}</dl></div>
            <div><h4>Tiere</h4><ul>{animals.map((item) => <li key={item.id}><strong>{item.name}</strong> · {item.caseCode}<small>{item.species || "Art nicht dokumentiert"} · CITES {item.listing || "nicht dokumentiert"} · {item.intake}</small></li>)}</ul></div>
          </div>
        </details>}

        {selected.fields.length > 0 && <div className="doc-fields">
          {selected.fields.map((field) => <label key={field.key} className={field.type === "textarea" ? "is-wide" : ""}>{field.label}{field.required && " *"}
            {field.type === "textarea"
              ? <Textarea value={values[field.key] ?? ""} placeholder={field.placeholder} onChange={(event) => setValue(field.key, event.target.value)} />
              : field.type === "select"
                ? <WorkspaceSelect value={values[field.key] ?? ""} onChange={(value) => setValue(field.key, value)}><option value="">Bitte auswählen</option>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</WorkspaceSelect>
                : <Input type={field.type ?? "text"} value={values[field.key] ?? ""} placeholder={field.placeholder} onChange={(event) => setValue(field.key, event.target.value)} />}
          </label>)}
        </div>}

        <div className="doc-meta-fields">
          <label>Empfänger / zuständige Stelle<Input value={recipient} onChange={(event) => updateDraft({ recipient: event.target.value })} placeholder="Behörde, Empfänger oder interne Stelle" /></label>
          <label>Dokument- / Aktenzeichen<Input value={reference} onChange={(event) => updateDraft({ reference: event.target.value })} placeholder="Referenz für dieses Dokument" /></label>
          <label>Archivstatus<WorkspaceSelect value={status} onChange={(value) => updateDraft({ status: value as ArchivedDocument["status"] })}>{(Object.keys(ARCHIVE_STATUS_LABEL) as ArchivedDocument["status"][]).map((key) => <option key={key} value={key}>{ARCHIVE_STATUS_LABEL[key]}</option>)}</WorkspaceSelect></label>
        </div>

        {missingFields.length > 0 && <div className="doc-missing" role="alert"><ShieldAlert className="h-4 w-4" /><span>Fehlende Pflichtangaben: {missingFields.join(", ")}. Der Export wird als Entwurf markiert.</span></div>}
        {error && <p className="doc-error" role="alert">{error}</p>}
        {notice && <p className="doc-notice" role="status">{notice}</p>}

        <div className="doc-catalog-actions">
          <Button type="button" variant="outline" disabled={busy || Boolean(pendingExport)} onClick={() => void save()}><Save className="mr-2 h-4 w-4" />{supersedesId ? "Neue Version speichern" : "Im Archiv speichern"}</Button>
          <Button type="button" disabled={busy} onClick={() => void download()}><Download className="mr-2 h-4 w-4" />{busy ? "Wird erstellt …" : pendingExport ? "Export erneut herunterladen" : "PDF + Daten erstellen"}</Button>
        </div>
        <p className="doc-legal-note">Entwurf, kein amtlicher Bescheid und kein Nachweis eines Behördencingangs. Pflichtangaben, Nachweise, Unterschriften und Zuständigkeiten sind vor Weitergabe zu prüfen.</p>
      </div>
    </div>

    <section className="doc-archive">
      <header><div><p className="doc-kicker">Archiv · {contextLabel}</p><h3>Gespeicherte Versionen</h3></div><Button size="sm" variant="ghost" disabled={busy} onClick={() => void loadArchive()}><History className="mr-1 h-4 w-4" />Aktualisieren</Button></header>
      <ArchiveList rows={archive} filter={contextFilter} error={archiveError} busy={busy} onDownload={(row) => void downloadArchived(row)} onVersion={loadVersion} empty="Noch keine Dokumentversion für diesen Kontext gespeichert. Speichern erzeugt die erste Version." />
    </section>
  </section>;
}

export function RegisterStation({ data }: { data: WorkspaceData }) {
  const client = useExternalSupabase();
  const organization = useMemo(() => organisationOf(data), [data]);
  const animals = useMemo(() => data.animals.filter((animal) => animal.owned).map((animal) => toDocumentAnimal(animal, organization.name)), [data.animals, organization.name]);
  const templates = CATALOG.filter((template) => template.register);
  const [pendingExports, setPendingExports] = useState<Record<string, DocumentExportResult>>({});
  const exportKey = (template: CatalogTemplate) => documentDraftKey(data.auth.user?.id ?? "", "register", data.shelter?.id ?? data.auth.user?.id ?? "", template.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [archive, setArchive] = useState<ArchivedDocument[]>([]);
  const [archiveError, setArchiveError] = useState("");
  useWorkspaceDraft(false, Boolean(busy));

  const loadArchive = useCallback(async () => {
    if (!data.auth.user) return;
    try {
      setArchive(await fetchDocumentArchive(client, data.auth.user.id));
      setArchiveError("");
    } catch {
      setArchiveError("Das Registerarchiv ist noch nicht verfügbar. Migration 00043 ausführen; Exporte bleiben möglich.");
    }
  }, [data.auth.user, client]);

  useEffect(() => { void loadArchive(); }, [loadArchive]);

  const countFor = (template: CatalogTemplate) => animalsForRegister(animals, template.register).length;

  const download = async (template: CatalogTemplate) => {
    if (busy) return;
    const key = exportKey(template);
    const pending = pendingExports[key];
    setBusy(template.id); setError(""); setNotice("");
    try {
      const result = pending ? await retryDocumentExport(pending) : await archiveAndExport(client, { template, values: {}, animals, organization, status: "draft", scope: "register" });
      setPendingExports((current) => {
        const next = { ...current };
        if (result.outcome === "export-failed") next[key] = result;
        else delete next[key];
        return next;
      });
      if (result.archiveUnavailable) setArchiveError("Nicht archiviert: Migration 00043 fehlt.");
      if (result.revisionId) await loadArchive();
      if (result.outcome === "export-failed") {
        setError(result.revisionId
          ? `${template.title}: Version im Archiv gespeichert, Download fehlgeschlagen. Erneut herunterladen verwendet genau diesen Registerstand und erzeugt keinen weiteren Archiveintrag.`
          : `${template.title}: Download fehlgeschlagen. Erneut herunterladen verwendet denselben Registerstand.`);
        return;
      }
      const exported = animalsForRegister(result.document.animals, template.register).length;
      setNotice(`${template.title}: ${exported} ${plural(exported, "Eintrag exportiert", "Einträge exportiert")}. Registerauszug aus dem sichtbaren Datenbestand, kein amtliches Register.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Register konnte nicht erstellt werden.");
    } finally {
      setBusy(null);
    }
  };

  const downloadArchived = async (row: ArchivedDocument) => {
    if (busy) return;
    setBusy(row.template_id); setError("");
    try {
      await exportArchivedDocument(row, { animals, organization });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Register konnte nicht erstellt werden.");
    } finally {
      setBusy(null);
    }
  };

  return <section className="register-station">
    <header><div><p className="doc-kicker">Gesetzliche Register</p><h3>Bestand und Bewegungen aus den vorhandenen Tierakten</h3><p>Die Register werden bei jedem Export neu aus dem aktuellen Datenbestand erzeugt. Sie ersetzen kein amtliches Bestandsbuch und keine Meldung an eine Behörde.</p></div><span>{animals.length} {plural(animals.length, "eigenes Tier", "eigene Tiere")}</span></header>
    <div className="register-cards">{templates.map((template) => <article key={template.id}>
      <div><span className={`doc-chip doc-chip-${template.status.replace("/", "")}`}>{STATUS_LABEL[template.status]}</span><h4>{template.title}</h4><p>{template.purpose}</p><small>{template.legalBasis}</small></div>
      <footer><strong>{countFor(template)} {plural(countFor(template), "Eintrag", "Einträge")}</strong><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void download(template)}><Download className="mr-1 h-3.5 w-3.5" />{pendingExports[exportKey(template)] ? "Export erneut herunterladen" : "Register erstellen"}</Button></footer>
    </article>)}</div>
    {error && <p className="doc-error" role="alert">{error}</p>}
    {notice && <p className="doc-notice" role="status">{notice}</p>}
    <details className="doc-register-archive"><summary>Gespeicherte Registerauszüge <span>{latestDocuments(archive, { scope: "register" }).length}</span></summary>
      <ArchiveList rows={archive} filter={{ scope: "register" }} error={archiveError} busy={Boolean(busy)} onDownload={(row) => void downloadArchived(row)} onVersion={() => setNotice("Für Register wird bei jedem Export eine neue Version erzeugt.")} empty="Noch keine Registerversion gespeichert." />
    </details>
  </section>;
}
