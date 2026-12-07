---
name: ExoGuard
description: Role-based custody and care workspace for exotic-animal cases.
colors:
  accent: "hsl(var(--v2a))"
  background: "hsl(var(--background))"
  foreground: "hsl(var(--foreground))"
  surface: "hsl(var(--surface))"
  surface-elevated: "hsl(var(--surface-elevated))"
  border: "hsl(var(--border))"
  muted-foreground: "hsl(var(--muted-foreground))"
  critical: "hsl(var(--destructive))"
  warning: "hsl(var(--warning))"
  success: "hsl(var(--success))"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 600
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
  label:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "10px"
    letterSpacing: "0.16em"
rounded:
  none: "0px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "hsl(var(--primary-foreground))"
    rounded: "{rounded.none}"
    height: "40px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.none}"
    height: "40px"
---

# Design System: ExoGuard

## Overview

**Creative North Star: "Evidence in view."**

ExoGuard uses a restrained, high-contrast operations interface for role-based case handling. The visual language is already present in the product: neutral surfaces, square geometry, thin rules, compact metadata, and a user-selectable accent. The interface should feel institutional and direct, keeping the animal, case, custody state, and next permitted action easy to identify.

The workspace shell adds a persistent role navigation rail on desktop and a menu on smaller screens. Existing feature screens keep their established component language inside that shell. The interface does not imply regulatory integrations or data that the current account cannot access.

**Key Characteristics:**
- Geist for interface text; Geist Mono for metadata, codes, and compact labels.
- Near-neutral light and dark themes with an existing selectable accent.
- Square surfaces, thin borders, and semantic colors for urgency and status.
- Role-aware navigation and data; no invented counts or cross-role shortcuts.

## Colors

The app uses neutral light and dark surfaces. The accent is selected by the user; orange is the default. Status colors are reserved for meaning rather than decoration.

### Primary
- **Selected accent** (`hsl(var(--v2a))`): Primary actions, focused navigation, and selection. Its value follows the existing accent selector.

### Neutral
- **Canvas** (`hsl(var(--background))`): Main application background.
- **Surface** (`hsl(var(--surface))`): Panels and grouped work areas.
- **Raised surface** (`hsl(var(--surface-elevated))`): Selected or raised content.
- **Foreground** (`hsl(var(--foreground))`): Primary text and icons.
- **Muted foreground** (`hsl(var(--muted-foreground))`): Supporting text and metadata.
- **Border** (`hsl(var(--border))`): Panel edges, dividers, and control outlines.

### Semantic
- **Critical** (`hsl(var(--destructive))`): Critical urgency and destructive actions.
- **Warning** (`hsl(var(--warning))`): Elevated but non-critical urgency.
- **Success** (`hsl(var(--success))`): Confirmed or completed state.

## Typography

**Display Font:** Geist  
**Body Font:** Geist  
**Label/Mono Font:** Geist Mono

**Character:** Compact, legible sans-serif text supports operational reading. Monospaced text is reserved for measured or coded data and small uppercase labels.

### Hierarchy
- **Heading:** Geist, semibold, tight tracking; page titles establish the current work area.
- **Body:** Geist at the standard interface size; concise supporting descriptions.
- **Label:** Geist Mono, small uppercase text with tracked letters; status, category, case codes, and region.

## Layout

The public application keeps its centered fluid container. `/workspace` uses a 64px sticky header, a 200–232px role rail with task areas chosen for the current role, and a fluid workbench up to 1700px wide. A 185–216px animal index stays beside the selected record. Status, housing, checks and basic facts lead the animal record. Care, tasks, history and shared case files are disclosures; care opens expanded on its dedicated route. Document actions open the document workspace with the selected animal preserved. Placement and authority controls follow role and record permissions. Embedded intake replaces the record temporarily and returns to the same context. The rail becomes a menu below 1024px; below 700px the animal index scrolls horizontally and record sections stack. No phase/workbench mode switch or record tabs are used.

## Elevation & Depth

The system is flat by default. Thin borders and subtle surface shifts establish groups and selection. Shadows are limited to overlays and controls that must separate from the page, such as dialogs, sheets, and popovers.

## Shapes

The app skin uses square corners (`--radius: 0rem`) and 1px borders. Panels and navigation rows use rectangular outlines; avoid decorative rounded containers.

## Components

### Buttons
- **Shape:** Square corners; compact, familiar controls.
- **Primary:** Uses the selected accent with dark foreground text.
- **Outline:** Neutral background with a thin input border.
- **Hover / Focus:** Subtle surface change; visible 2px ring for keyboard focus.

### Cards / Containers
- **Corner Style:** Square.
- **Background:** Main or card surface, selected through semantic tokens.
- **Shadow Strategy:** Flat; borders and tonal surfaces do most of the grouping.
- **Border:** Thin neutral rule.
- **Internal Padding:** Common steps are 16px and 24px.

### Inputs / Fields
- **Style:** 40px control height, neutral background, thin border, square corners.
- **Focus:** Visible ring uses the current accent.
- **Error / Disabled:** Semantic destructive state; disabled controls remain visibly unavailable.

### Navigation
- **Style:** Compact labels, current route highlighted by surface and accent.
- **Desktop:** Persistent role-specific rail with a compact top bar.
- **Mobile:** Accessible menu; active state and back path remain explicit.

## Do's and Don'ts

### Do:
- **Do** show the user's current role and only the workflows available to that role.
- **Do** put real due work and urgent cases ahead of aggregate decoration.
- **Do** preserve loading, empty, error, and retry states instead of implying zero work on failure.
- **Do** use accent and status colors only for action, focus, selection, and meaningful state.

### Don't:
- **Don't** invent counts, due work, or access beyond the authenticated data.
- **Don't** bypass role checks when adding a workspace route or shortcut.
- **Don't** change the established type, color, or shape system for the parallel interface.
- **Don't** use color alone to communicate urgency or status.

## Integrated workspace density

The user explicitly pins the existing Geist/Geist Mono typography, neutral surfaces and selectable accent. Operational text uses 12–14px; secondary IDs and metadata use 10–11px. Record titles use 19–21px and page titles 25–28px. Fine borders distinguish neighboring work areas; avoid a separate card for every datum. This documented density is intentional. Inputs retain visible labels, focus rings and native semantics. Task, care and document actions preserve the selected animal context across workspace routes.

## Section-specific composition · latest direction

Do not reuse the same workbench canvas across every section. Today uses a wide agenda with a narrower attention list; handoff links appear only when there are unassigned animals or incoming requests. Animals uses the vertical master/detail dossier. Care uses a horizontal roster with a broad treatment-entry surface. Housing uses an occupancy board and unassigned queue, followed by an external housing link. Documents uses a full-width preparation header and paper-like form beside case context. Contacts uses a full-width directory. General tasks live on Today and animal-specific tasks stay in the animal record. Shared controls, tokens and inline actions bind these different layouts into the same product.

## Workspace simplification

Keep the sidebar calendar and its keyboard and mobile behavior. Avoid repeating aggregate counts, intake buttons or account settings on unrelated pages. Intake belongs on Today and the animal inventory; account settings have their own route. The document workspace is the single entry for templates, archives and registers; specialized forms expand on request or an explicit template deep link. Placement navigation is available to Sentinels and shelters. Admin review has one primary navigation entry. Shared case files remain accessible below individual records without displacing the selected animal.

Permission checks must agree across visible actions, direct editor routes and store mutations. Record ownership, the shelter relationship and authority jurisdiction are distinct from role alone. An authority may request placement only while it holds the animal in its assigned region; external care history and entry have their own access rules. Database policies remain the enforcement boundary.
