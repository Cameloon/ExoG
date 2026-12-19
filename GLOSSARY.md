# Glossary

Domain language for the ExoGuard workspace (`/workspace`). Sources: `PRODUCT.md`, `docs/WORKSPACE-UMBAU.md`.
Architecture vocabulary (module, interface, seam, depth, …) lives in the `codebase-design` skill, not here.

## Domain

- **Tierakte** (animal record) — one animal's identity, intake, care, housing and documents. Row: `ward_listings`.
- **Ward-Ereignis** (Ward workflow event) — a recorded change in a Tierakte's intake, origin, responsible holder, assigned facility, custody, quarantine or status. It records what was known at that time; a change of responsible holder does not by itself establish a change of legal ownership.
- **Workflowdokument** (workflow document) — a draft created from a Ward-Ereignis and the animal details known when it occurred. It requires review before release or transmission.
- **Fallakte** (case file) — a shared authority process grouping several Tierakten without merging them. Migration 00042.
- **Pflegeeintrag** (care entry) — an immutable, rationale-validated care log entry. Audit-relevant; never edited after save.
- **Pflegeverlauf** (care history) — the paginated, append-only sequence of Pflegeeinträge for one Tierakte.
- **Aufgaben / Wiedervorlagen** (duties) — dated tasks and appointments, optionally bound to a Tierakte. Three priorities: normal, hoch, kritisch.
- **Unterbringung / Anlagen** (housing / enclosures) — enclosure slots on the sentinel profile; assignment, blocking, cleaning release. Moving a Tierakte frees its previous Anlage; explicitly releasing an occupied place marks it for cleaning. Configuration changes retain existing occupancy.
- **Behördenvorgang** (authority process) — triage, custody status and intake requests between Behörde and Pflegestelle.
- **Aufnahme-Anfrage** (intake request) — an authority's request that a sentinel accept custody; requires explicit accept/decline.
- **Vermittlung / Bekundungen** (placement / interests) — adoption marketplace; an interest is confirmed only by explicit match.
- **Dokumentenregister** (document register) — the catalog of 87 drafting templates with legal basis and duty status (P/B/E).
- **Spezialformulare** (specialist forms) — the six legacy forms (Aufnahme, Fundtier, Sicherstellung, CITES, Adoption, Behördenbericht) with their own required-field checks.
- **Archiv** (archive) — owner-scoped, versioned document revisions. Migration 00043. A saved version is a draft, never an official receipt.
- **Dokumententwurf** (document draft) — editable content for one template within a specific animal, case membership, or organization context. Saving another draft does not save this one's changes.
- **Archivversion** (archived revision) — a saved document snapshot with a fixed template and subject context. Corrections create a successor version; downloading it again does not create another version. A failed download does not undo a successful save.
- **Gesetzliche Register** (statutory registers) — stock/movement/ledger excerpts derived from the visible animal inventory; explicitly non-official.
- **Meldungsbrett** (sidebar board) — the shell's notification board: open requests, unread messages, open/overdue duties, month calendar.
- **Nachrichten** (messages) — internal-only exchange between approved participants. Migration 00045. No external delivery.
- **Roles** — Behörde (authority), Sentinel/Pflegestelle (approved care steward), Einrichtung (shelter/institution), Antragsteller (applicant, `user`), Administration.

## Workspace modules

- **Workspace store** (`useWorkspaceData` + `WorkspaceDataProvider`) — the single aggregate read (animals, duties, profile, requests, interests, unread) plus named mutations. Callers never see `setState` or the raw client.
- **Document workflow** (`lib/documents/workflow.ts`) — save/version/export/archive mechanics for all document scopes; the catalog UI keeps only form and list state.
- **Care-entry module** (`WorkspaceDeskCare.tsx`) — owns care form state, range rules, rationale validation and save; the composer is internal markup.
- **Draft guard** (`useWorkspaceDraft` + `WorkspaceNavigationGuardContext`) — registers dirty/busy state locally per editable module; one confirm copy, router blocking and unload warning.
- **Workspace selection** — parse/serialize of the deep-link state (`?animal`, `?case`, `?ward`, `/wards/:id`, `?template`) in one module.
