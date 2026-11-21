---
version: 1
slug: "src-pages-workspacehome-tsx"
primary_target: "src/components/workspace/WorkspaceWorkbench.tsx"
related_targets: ["src/components/workspace/WorkspaceShell.tsx", "src/components/workspace/workbench.css"]
---

# Integrierter ExoGuard-Arbeitsplatz

Mode: Operate. Scope: `/workspace/*` core navigation and operational animal workflows.

THESIS: Every main section uses a distinct task-specific architecture. Today is an agenda and attention overview; Animals is a dossier with side index; Care is a horizontal patient roster with composition and history; Housing is a capacity/occupancy board; Contacts is a directory with tasks; Documents is a document station with case selector and contextual preparation checklist. Reuse actions and record data, not whole page layouts.

OWN-WORLD: Preserve the user's pinned Geist/Geist Mono, neutral dark/light surfaces, existing selectable accent, square controls and fine borders. No new brand identity.

STORY: Six primary areas follow the Plan PRD. Core work happens on one canvas: care and tasks beside history, with related documents and placement actions expanding in place. Intake/edit is embedded. Contacts combine directory and operational tasks. Specialist legacy flows remain reachable; no unavailable archive or authority connector is presented as working.

FIRST VIEWPORT: Compact page heading and live counts, search/filter, narrow animal index and selected case. Housing, status and record checks lead into editable care and tasks. Mobile keeps the index horizontally scrollable rather than pushing the user into another screen.

QUALITY BAR: Selected animal stays apparent; daily care does not require route navigation; draft changes survive cancelled navigation and template changes; forms remain readable at 390/768/1440px; no invented legal or clinical status. Documentation: docs/WORKSPACE-UMBAU.md maps implemented behavior to the Plan and explicitly identifies backend gaps.

Code-led implementation, no approved image comp. No generated raster assets. Browser captures use synthetic fixtures only. Detector warnings for Geist are intentional because the user pins the current style; type-ramp advisories are documented in DESIGN.md. Earlier independent review confirmed integrated direction and found draft reset and light case-ID contrast issues; both corrected. User then explicitly requested different layouts for every main section. Final review must assess this differentiated architecture.

## Final verification

Fresh independent review of the differentiated architecture: fix, limited to three eyebrow labels. Labels removed and Today/Documents recaptured. Reviewer verdict pass: **ship at the bounded fix-list scope**, all three required items resolved (labels, captures, production build). Mobile Care scroll depth remains a nonblocking observation. An earlier reviewer attempt failed due a usage limit and was replaced by this fresh review.

40 unit tests passed. Typecheck and lint passed (five existing shared UI fast-refresh warnings). 24 relevant browser tests passed after the section-specific reconstruction; targeted draft-preservation and final capture reruns passed. Full regression run before this final layout pass had 56/57 passing; the remaining stale page-title expectation was updated and passed in the targeted run. Final production build completed; bundle-size and mixed-import warnings remain nonblocking. No production account or authority service used.
