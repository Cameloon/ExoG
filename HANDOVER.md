# Workspace Architecture Handover — 2026-12-06

## One-line state

All six phases and the subsequent strict-review remediations are implemented. The final unit suite passes **158/158** and browser suite **72/72**. Database enforcement requires deploying new migrations **00046 and 00047**; local replay passes. **No commits were made**; all existing user work and architecture changes remain in the working tree.

## Strict-review remediation completed — 2026-12-06

- **Document drafts:** `lib/documents/drafts.ts` owns coherent state keyed by owner, scope, subject context and template. Case context includes the animal membership set. Values, metadata, revision parent and dirty state stay together; saving one template cannot clear another template's guard.
- **Asynchronous saves:** acknowledgments apply only to the submitted draft revision and original context. Later edits remain dirty, including edits made while saving or exporting. Clean saved drafts export their saved snapshot even after background animal-data refresh.
- **Export recovery:** archive success and export failure are separate outcomes. Catalog and register retries retain the committed revision and exact snapshot, avoiding duplicate archive writes. Authorization/integrity errors still block export; only recognized missing-migration errors allow unarchived export.
- **Care integrity:** migration `00046_care_log_validation.sql` validates notes, type, rationale, numeric ranges and type-specific metrics at the INSERT boundary. It retains existing authorization, append-only behavior and hash generation, and does not rewrite historical rows.
- **Archive integrity:** migration `00047_document_revision_integrity.sql` checks accessible subjects and enforces owner, template, scope, animal/case context, membership set, root and next-version consistency for both RPC and direct inserts. Stale parents are rejected. Authenticated UPDATE is revoked; native foreign-key cleanup and trusted maintenance remain available.
- **Store consistency:** successful mutations invalidate older aggregate reads and errors. Returning from retained editors, window focus and reconnection revalidate the store. Background refresh preserves mounted forms and existing data, with a separate retryable error. Account/role/region changes reset the provider session.
- **Structure:** workbench area rendering uses an explicit switch and delegates the animal record to `WorkspaceAnimalRecord.tsx`. Static template definitions and animal normalization moved out of the catalog query module. Browser workflows are split into nine specs sharing one fixture.
- **Keyboard regression:** the shell's existing shortcut handler also closes the command menu on unhandled Escape, covering the interval before the dialog's dismissal listener is ready. The browser test exercises three consecutive reopen/close cycles.
- **Validation:** unit suite **158/158 in 19 files**; browser suite **72/72 in nine specs**; database replay and integrity tests pass, including **492 TypeScript/SQL parity cases**, legacy-row preservation, authorization and FK cleanup; edge-function checks, typecheck, production build and `git diff --check` pass. Lint has zero errors and the same eight Fast Refresh warnings. Existing build annotation, mixed-import and chunk-size warnings remain.
- The initial browser attempt overlapped file creation and had a development-server reload, an ambiguous revision-button locator, and the intermittent Escape race. Use the subsequent complete 72/72 run as the final result.
- **Deployment still required:** apply migrations **00046, then 00047** to the target database after its existing migrations. Only local replay was performed; no live database was changed. No commits were made, and prior user work remains intact.

## Continuation completed — 2026-12-06

- **Phase 3:** `lib/documents/workflow.ts` owns save/version/archive/export for the document catalog and registers. Missing migration errors permit export; authorization and other archive failures propagate. Document decisions use enum codes, legacy snapshots normalize both placement-label dialects, and unknown quarantine no longer recommends a quarantine document. CITES reference loading and aggregation live with assessment. Specialist forms remain available.
- **Phase 4:** `WorkspaceDeskCare.tsx` owns its form and append operation. Shared measurement ranges and rationale validation cover entry and export. `WorkspaceCareHistory.tsx` refreshes explicitly through `revision`, preserves displayed entries during reload, and aborts stale requests. The legacy `WorkspaceCareComposer` remains for `SentinelView`; it shares validation with the new module.
- **Phase 5:** `lib/workspace-selection.ts` and `useWorkspaceSelection.ts` centralize animal/ward/case/path/template selection and serialization. Route metadata replaces the shell landmark regex while preserving its three landmark modes. `parseDocumentKey` lives in the lightweight `animal-workflow.ts` module and is re-exported from the catalog.
- **Phase 6:** Catalog and register drafts/busy operations register locally through `useWorkspaceDraft`; CaseFiles no longer aggregates document callback flags. Legacy DocumentsHub callbacks and its unload listener remain, as originally scoped. Case-file draft cancellation is now exercised by the browser suite.
- **Validation:** typecheck passes; unit suite **135/135 in 17 files**; production build passes; browser suite **71/71**; lint has zero errors and eight Fast Refresh warnings (five UI warnings plus three in the phase-2 store). Build still reports third-party annotation, mixed-import and chunk-size warnings. Final parser relocation was checked by unit tests, typecheck and a production rebuild.
- The first attempted browser baseline was interrupted because it overlapped active file edits; use the subsequent complete 71/71 run as the verification result.

The sections below preserve the original handover context and implementation plan; the remaining-work headings are historical, not outstanding work.

---

## Goal and constraints

Improve the architecture of the new `/workspace` dashboard in `/home/dan/gramming/ExoGReactBits`, based on the six findings in the architecture review, starting with the most dire.

Constraints from `PRODUCT.md` and `docs/WORKSPACE-UMBAU.md`:

- Old routes and workflows must remain available.
- No second or weaker authorization path.
- Existing visual style is binding.
- Do not revert or commit the user's uncommitted work.
- Report vocabulary must use: **module, interface, implementation, depth, deep, shallow, seam, adapter, leverage, locality**.

Six candidates, in priority order:

1. Delete the ghost desk.
2. Replace the store's write interface (`setState`/raw client) with named mutations.
3. Unify the document workflow.
4. Collapse the `Pflegeeintrag` seam (`WorkspaceCareComposer`, 19 props).
5. Create one deep-link selection module.
6. Replace draft-guard callback plumbing with direct registration.

---

## What was completed

### Phase 1 — ghost desk deleted

- Deleted `src/pages/WorkspaceHome.tsx` (576 lines): a duplicate home/desk that was no longer routed.
- Renamed `src/components/workspace/WorkspaceDesk.tsx` → `AnimalRecordParts.tsx`; it now exports only the four live modules used by the workbench:
  - `AnimalHistory`
  - `AnimalPlacement`
  - `DeskHousing`
  - `DeskAuthority`
- Removed the old `WorkspaceDesk` route alias and renamed it `WorkspaceWorkbench` in `src/AppShell.tsx`.
- Removed dead `.wb-care-entry .workspace-care-composer` CSS.
- Verified: typecheck ✓, 50/50 unit tests ✓.

### Phase 2 — store write interface

`src/components/workspace/useWorkspaceData.tsx` is now the single workspace store:

- `useWorkspaceData` performs one aggregate read: animals, duties, profile, requests, shelter, interests, my interests, unread, loading, error.
- `WorkspaceDataProvider` is mounted once in `WorkspaceShell`, so the desk and the sidebar Meldungsbrett share one store instead of refetching independently.
- `useWorkspace()` gives consumers the aggregate.
- `setState` and the raw `client` were removed from the public interface.
- Named mutations added:
  - `saveTask`
  - `toggleTask`
  - `persistEnclosures`
  - `assignEnclosure`
  - `setAnimalStatus`
  - `saveAnimal`
  - `assignOwner`
  - `decideInterest`
  - `respondToRequest`
  - `readMessages`
  - `reload`
- `saveAnimal` owns photo upload, rollback on failure, the insert/update, and the cache patch using the real returned DB row. It no longer appends a fabricated draft row.
- `unread` was added to the aggregate.
- All workspace consumers were switched to `useWorkspace()`: Board, Workbench, Intake, Placements, Messages, CaseFiles, DocumentCatalog, AuthorityCase, AnimalRecordParts, Sections.
- `workspace:board-refresh` dispatches were removed from:
  - `src/lib/duties.ts`
  - `src/lib/messages.ts`
  - `src/lib/ward-assignment-requests.ts`
- Grep confirms zero remaining `data.client`, `data.setState`, `workspace:board-refresh`, or `WorkspaceHome` references.
- Added `src/components/workspace/useWardPhotos.ts`: one signed-photo URL implementation shared by the record view and intake preview.
- Verified: typecheck ✓, 50/50 unit tests ✓.

### Browser fixture correction

`tests/browser/workflows.spec.ts`: the mocked `POST /ward_listings` handler previously merged the insert into `storedWard` and returned the existing `WARD-TEST` id. The old intake flow hid this by remounting and refetching; the persistent store exposed an id collision.

Fixed in the fixture only:

- **POST** now creates a fresh row and appends it.
- **PATCH** still merges into `storedWard`.

Production behavior is unchanged.

### Glossary

Created `GLOSSARY.md` (untracked) with domain terms (Tierakte, Fallakte, Pflegeeintrag, Dokumentenregister, Meldungsbrett, Aufgaben) and the planned workspace module names.

---

## Original verification snapshot (superseded above)

| Check | Result |
|---|---|
| `npm run typecheck` | ✓ exit 0 |
| `npm test` | ✓ 50/50 in 12 files |
| `npm run test:ux` | **70 passed, 1 failed** in the last full run |

The one browser failure was:

- `workspace command menu opens workflows with search and keyboard` — Escape did not close the dialog within 5s.
- It passed when run standalone (`-g "command menu opens workflows"`), and it passed in the run before the fixture fix. Treat it as a flake until it reproduces; the likely area is Radix dialog close timing, not the store refactor.

**Important:** Chromium is not at `/usr/bin/google-chrome` on this machine. Use:

```bash
CHROME_PATH=/home/dan/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome npm run test:ux
```

Also note: the tree contains **concurrent user work** made after the initial review. The user added `WorkspaceCommandMenu.tsx`, `src/lib/motion.ts`, `.impeccable/review/`, `preferredScrollBehavior` usage, AppShell focus handling, and eight new browser tests. `WorkspaceShell.tsx`, `AppShell.tsx`, and `tests/browser/workflows.spec.ts` contain both user and agent edits. Do not revert them.

---

## Original remaining-work plan (now implemented)

### Phase 3 — one document workflow (next)

Targets:

- `src/components/workspace/WorkspaceDocumentCatalog.tsx` (498 lines, plus `RegisterStation`)
- `src/components/workspace/WorkspaceSections.tsx` (`DocumentStation`, `DocumentEditor`, `RegisterStation`)
- `src/lib/documents/catalog.ts`
- `src/lib/documents/cites-assessment.ts`
- `src/lib/documents/archive.ts`
- `src/lib/documents/generic-document.ts`

Current contract drift:

- `DocumentAnimal` (`catalog.ts:941`) carries only display strings for `status`, `intake`, `custody`, `quarantine`.
- `registerAnimal` (`catalog.ts:983`) accepts an intake **enum** but passes status/quarantine through as raw display strings.
- `assessDocumentNeeds` (`cites-assessment.ts:21`) branches on labels:
  - `animal.intake.startsWith("Beschlagnahmung")`
  - `animal.intake === "Fundtier"`
  - `animal.status === "Platziert" || "Zurückgezogen"`
  - `animal.custody.startsWith("Behördliche")`
  - `animal.quarantine.includes("Quarantäne")`
- Known drift: `care-logs.ts:43` maps `placed → "Vermittelt"`, while the workspace maps `placed → "Platziert"`.

Planned implementation:

1. Add raw enum fields to `DocumentAnimal`: `statusKind`, `intakeKind`, `quarantineKind`, `custodyKind` (or similar). Keep display strings for rendering/export.
2. Change `registerAnimal` to accept enums for status/quarantine/intake and own the canonical label maps.
3. Make `assessDocumentNeeds` and `recommendedTemplates` key on codes only; labels appear only at the render/export edge.
4. Normalize old archived payloads in `archivedPayload` (`archive.ts:100`) with a `withAnimalCodes` helper that accepts both label dialects, including `"Vermittelt"`.
5. Add `src/lib/documents/workflow.ts` with:
   - `saveDocumentVersion`
   - `archiveAndExport` (tolerate missing migration 00043)
   - `exportArchivedDocument`
6. Move CITES fetch/reference aggregation (`fetchCitesReferences`, `aggregateDocumentNeeds`) into `cites-assessment.ts`.
7. Replace the inline `.find(t => t.existing === key)` bridge with `catalogIdForDocumentKey`.
8. Add `parseDocumentKey` to validate the `?template` URL parameter, retiring the unchecked cast.
9. Deduplicate save/archive/export/version logic shared by `WorkspaceDocumentCatalog` and `RegisterStation`; the components keep form/list state only.
10. Keep specialist forms and old pages untouched.

Deliberate drift fix to make while here:

- `quarantine: "unknown"` should **not** recommend the quarantine document. The old label `"Quarantänestatus ungeklärt"` accidentally matched `includes("Quarantäne")`.

Tests:

- Update `src/test/document-catalog.test.ts` and `src/test/cites-assessment.test.ts` for the enum contract.
- Browser coverage: `tests/browser/workflows.spec.ts` around lines 805–854 (document assessment, archive/revisions, case-file documents).

### Phase 4 — collapse the Pflegeeintrag seam

- `WorkspaceCareComposer.tsx` currently exposes a 19-prop shallow seam.
- Move ownership into `WorkspaceDeskCare.tsx`: form state, range rules, rationale validation, save.
- Move range rules from the component into `src/lib/care-log-validation.ts` beside `RATIONALE_RULES`.
- Add the missing `validateRationale` unit test. The module already exists, but there is no test for it.
- Replace the key-remount history refresh with explicit reload/append.
- Keep rationale validation identical for composer live validation and PDF/JSON export; it is audit-relevant.
- Verify the Pflegeverlauf stays append-only.

### Phase 5 — one deep-link selection module

- Add `useWorkspaceSelection` (or equivalent) to parse/serialize:
  - `?animal`
  - `?ward`
  - `?case`
  - `/wards/:id`
  - `?template`
- Replace selection parsing in `WorkspaceWorkbench.tsx`, `WorkspaceShell.tsx`, and `WorkspaceDocumentCatalog.tsx`.
- Remove the `nativeDesk` regex in `WorkspaceShell.tsx` (around line 74) and the `childMainTarget` landmark branching; replace with route handles or one route metadata source.
- `AppShell.tsx` currently sets `#main` based on that regex and focuses it on path change. Ensure the browser test `workspace route changes move focus to the new main view` still passes.
- The regex encodes three landmark states; route handles must reproduce them exactly.

### Phase 6 — draft-guard plumbing

- Replace dirty/busy callback chains in:
  - `CaseFiles.tsx`
  - `WorkspaceSections.tsx`
  - `WorkspaceDocumentCatalog.tsx`
- Register directly via `useWorkspaceDraft` and `WorkspaceNavigationGuardContext`.
- `WorkspaceCommandMenu` already consumes the guard context (user's new code); keep it working.
- Browser tests: command menu, navigation guard, route focus.
- The old `DocumentsHub` duplicate `beforeunload` listener and its `pathname.startsWith("/workspace")` branch remain out of scope until the embed retires.

---

## Hazards and context

- **Working tree is dirty:** 59 changed paths, including user work. No commits.
- **Do not delete `workspace-care.css`:** old `SentinelView.tsx` imports it.
- **Remaining direct read clients are acceptable:** `WorkspaceSettings`, `WorkspaceAdmin`, `WorkspaceNetwork`, `WorkspaceDocumentCatalog`, `CaseFiles`, `AuthorityCase` still use `useExternalSupabase()` for read-only data. Phase 3 moves the CITES fetch and archive machinery.
- **Old DocumentsHub is still an embed:** it has its own unload listener and workspace-path branch. Out of scope until the embed retires.
- **No second auth path:** keep using the existing `useAuth` and `managesAnimal` gate.
- **Test fixture changed:** the POST id fix is in `tests/browser/workflows.spec.ts`; keep it.
- **One flaky browser test:** rerun before investigating; it passed standalone.

---

## Commands

```bash
npm run typecheck
npm test
CHROME_PATH=/home/dan/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome npm run test:ux
npm run build
```

---

## Original suggested continuation (completed)

1. Re-run the browser suite once with `CHROME_PATH` to confirm the command-menu failure is a flake.
2. Read `src/lib/documents/catalog.ts`, `cites-assessment.ts`, `archive.ts`, and `WorkspaceDocumentCatalog.tsx` end to end.
3. Implement Phase 3's enum contract first, then the shared `workflow.ts`, then UI deduplication.
4. Re-run typecheck, unit tests, the three document browser tests, and the full suite.
5. Continue with Phases 4–6 in order.
