---
version: 1
slug: "src-pages-workspacehome-tsx"
primary_target: "src/pages/WorkspaceHome.tsx"
related_targets: []
---

# ExoGuard parallel workspace

## Scope and mode

A new authenticated, role-aware interface under `/workspace/*` for the same ExoGuard product. Operate surface. It must remain parallel to the current routes; it is not a replacement or a tab inside `/shelters`.

## Audience, job, proof, and constraints

Authorities, Sentinels, shelters/institutions, administrators, and applicants need to reach the work allowed to their role and understand the next useful action. Reuse the current account, data, permissions, and workflow commands. Existing route behavior and authorization remain unchanged. Keep all current capabilities reachable under the new prefix; do not fabricate live status or demo data.

## Direction contract

THESIS: Let the user switch between a Fallphasen board and a Fall-Werkbank; both keep real work ahead of generic metrics and keep the case, animal, and next permitted action in view.

OWN-WORLD: Inherit ExoGuard's current visual language: Geist and Geist Mono, deep neutral surfaces, crisp square geometry, thin borders, switchable existing accent, and semantic urgency colors. No new identity, type system, decorative material, or control vocabulary.

STORY: Authorities start in Fallphasen and can switch into a case workbench. Sentinels and institutions start in the Fall-Werkbank for care logs, documents, and history, and can switch to the phase view. All views use the same authorized account and workflow operations; the old interface remains available.

FIRST VIEWPORT: Compact product header with the two view choices above a persistent role navigation rail. Fallphasen uses four status columns: In Prüfung, Verfügbar/Triage, Platziert/Pflege, and Zurückgezogen. Fall-Werkbank keeps the case list beside the selected case and its care, document, or history tabs. On mobile, navigation becomes a menu, columns stack, and case list/detail can be visited one screen at a time.

FORM: Roles-first workbench selected from the three dealt structures, extended by the user's two-mode brief; seed:cb7c2bb831b5108e.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Care workflow revision · 2026-11-18

The user explicitly delegated structure and UX decisions while pinning the existing visual style. The care workbench now centers on the selected animal: a searchable index on desktop, a compact animal selector on mobile, and three areas for care, documents, and animal records/photos. A compact summary replaces the large metric strip. Tasks link directly to their animal; the existing task and enclosure management remains reachable.

Care composition asks for the action first and then reveals relevant fields. Water is a distinct entry point into the existing Reinigung record type, explicitly labeled, without fabricated completion notes. Feeding and climate validation includes entered metrics. The current animal's paginated history sits alongside composition at wider desktop widths and below it on mobile. Documents show recommended templates in the same animal context. Draft protection covers metric-only drafts and animal changes; pending save blocks navigation.

Visual authority remains DESIGN.md and the incumbent implementation: existing Geist/Geist Mono, theme/accent tokens, square edges, flat surfaces and thin borders. No global token or visual-system replacement. Browser evidence uses synthetic fixtures, not live deployment evidence.

### Verification

Independent finish review: SHIP after resolving its single P2 finding (mobile empty animal list must retain its message and recovery action). Reviewer verified the fix in code and `.impeccable/review/empty-mobile.png`. Required visual captures: desktop.png, mobile.png, animal-record-desktop.png, documents-desktop.png, documents-mobile.png. Production build, TypeScript, targeted ESLint, 38 unit tests and final 14 care/document browser regressions passed. An earlier 13-test role/workbench batch also passed. Full-suite attempt was interrupted by process termination after 26 passing tests; no full-suite success is claimed. Existing DESIGN.md and design.json are retained because the visual system is unchanged; detector reported only typography advisories against the abbreviated documented type ramp.
