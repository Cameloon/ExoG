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

The application uses a centered, fluid container with a 1320px maximum width and 24px horizontal padding. The parallel workspace uses a 232px left rail beside the content, with a 64px sticky header and a two-option switch between Fallphasen and Fall-Werkbank. Behörde defaults to phases; Sentinels and institutions default to the workbench. Phase columns reflow from four to two to one; the rail collapses to a menu below 1024px. Task, case, and account context stack on narrow screens.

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
