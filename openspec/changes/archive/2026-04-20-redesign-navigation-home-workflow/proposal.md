## Why

The first round of the O-Team-Web UX redesign has shipped the new shell: a 3-destination top navigation, a Home landing page, and a unified Workflow workspace that merges the old Canvas and Chains concepts. This change retroactively documents what was delivered so that the OpenSpec record matches the code, and sets up the two follow-up specs (Activity overhaul + Teams page redesign + Prompt-node server execution) that remain ahead.

Prior state: six scattered top-level routes (Dashboard, Teams, Canvas, Chains, Runs, Schedules), each with its own visual language and interaction pattern. Users reported "many features are unclear" and asked for a simpler, smoother, more visually polished experience while keeping the xyflow canvas intact.

## What Changes

- **New** horizontal top nav (`TopNav`) with three destinations — Home / Workflow / Activity — plus a ⌘K command palette and language switcher. Replaces the 6-icon left `Sidebar`.
- **New** Home page at `/` with a Hero CTA, recent-workflows grid, teams chip strip, and active-runs ticker. Supersedes the standalone Dashboard as the app's landing surface.
- **New** Workflow page at `/w/:id?` that consolidates Canvas + Chains + (inline) Run controls + live execution view behind a single route. Key UI shifts:
  - Permanent right rail with three tabs (Config / Run / Live) that auto-switch with context but are user-overrideable. Replaces the "panel swaps on run start" pattern that was losing user state.
  - Save+Run fused into a single primary action; unsaved state shown as an inline pulsing dot on the workflow name (no more blocking navigation modal on every dirty-state route change).
  - Inline workflow rename (click the title) replaces the name-dialog round-trip.
  - Secondary actions (template, generate-all, export/import YAML) collected under a "⋯" overflow menu.
  - Node library collapsed to a rail by default; expands on demand with search + tabbed Team / Prompt sources.
- **New** Prompt node type — a pure prompt step with no team backing — can be dragged onto the same canvas as Team nodes and wired into any position. Scoped at client level for this change; executor support for pure-prompt nodes is captured as a separate follow-up.
- **Modified** visual system: tokens extended with motion helpers, glow shadows, and gradient accents while keeping the existing Graffiti palette (acid / cyan / magenta). Hero orbs, palette blur, node pulse, shimmer skeletons, gradient underline on the primary CTA.
- **Modified** routing: new canonical routes (`/`, `/w`, `/w/:id`, `/activity`) plus redirects (`/dashboard` → `/`, `/canvas` → `/w`, `/canvas/:id` → `/w/:id`). Legacy pages (Teams, Chains, Runs, Schedules) are reachable but remain on their old UI until their own change lands.
- **Modified** i18n: new keys under `topnav.*`, `palette.*`, `home.*`, `workflow.*` in `en.json` and `zh-TW.json`; humanised labels replace jargon (`autoProceed` → `Auto-continue` / `自動繼續`).
- **Modified** store surface: `workflowStore` gains `addPromptNode(label, prompt, position)` and `updateNodeLabel(nodeId, label)` so new node creation and inline renames avoid touching the whole nodes array.

## Capabilities

### New Capabilities

- `workspace-navigation`: the 3-destination top nav, route table (legacy → canonical redirects), command palette surface, and active-run badge contract.
- `workflow-builder`: the unified Workflow page layout — left node library (collapsible), centre xyflow canvas, permanent right rail with Config / Run / Live tabs, inline rename, single primary Save-and-Run CTA, and auto-tab-switching rules.
- `prompt-node-type`: a second canvas node kind rendered alongside Team nodes, identified by the sentinel `teamSlug === "__prompt__"`. Covers drag sources, canvas rendering, config fields, and persistence encoding.

### Modified Capabilities

_None._ This change introduces new surfaces rather than altering existing spec'd behaviour. The existing canvas specs (`workflow-yaml`, `workflow-browser`, `pipeline-dashboard`, `run-management`) continue to apply unchanged to the preserved Canvas internals and data model; their spec files will be touched only when their pages are rebuilt in later changes.

## Impact

- **Affected code**
  - New: `packages/client/src/components/TopNav.{tsx,css}`
  - New: `packages/client/src/pages/HomePage.{tsx,css}`
  - New: `packages/client/src/pages/WorkflowPage.{tsx,css}`
  - New: `packages/client/src/components/workflow/{NodeLibraryPanel,WorkflowCanvasV2,WorkflowToolbar,WorkflowRightPanel,NodeConfigForm,RunSetupPanel,LiveRunPanel,PromptNode}.{tsx,css}`
  - Modified: `packages/client/src/App.{tsx,css}` — TopNav mounted, layout flexes column, full-bleed workflow page
  - Modified: `packages/client/src/main.tsx` — new route table, redirects
  - Modified: `packages/client/src/stores/workflowStore.ts` — `addPromptNode`, `updateNodeLabel`
  - Modified: `packages/client/src/i18n/{en,zh-TW}.json` — new keys (`topnav.*`, `palette.*`, `home.*`, `workflow.*`)
  - Modified: `packages/client/src/__tests__/App.test.tsx` — assertions updated for new nav
- **Tests**: updated `App.test.tsx` for the 3-destination nav smoke check. `workflowStore.test.ts` 37/37 passing unchanged. Other tests unaffected.
- **APIs**: no server changes — Prompt nodes persist using the existing `WorkflowNode` schema with sentinel `teamId/teamSlug = "__prompt__"`.
- **Runtime**: Prompt nodes render on the canvas and round-trip through save/load. Runtime execution of pure-prompt nodes is NOT wired in this change and is captured under `execute-prompt-nodes`.
- **Backward compatibility**: all legacy deep links (`/dashboard`, `/canvas/:id`, `/teams`, `/runs/:id`, etc.) continue to work via redirect or retained route.

## Out of Scope

- Activity page redesign (covered by `redesign-activity-page`)
- Teams page redesign — 3-tab import consolidation, detail panel refresh (covered by `redesign-teams-page`)
- Schedules as a first-class workflow attribute (folded into the Activity redesign)
- Server-side execution of Prompt nodes (covered by `execute-prompt-nodes`)
- Deletion of unused legacy components (`Sidebar.tsx`, `CanvasPage.tsx`, etc.) — left in place until their replacements are proven and their tests are migrated
