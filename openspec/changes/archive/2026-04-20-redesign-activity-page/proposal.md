## Why

The Round 1 redesign introduced `/activity` as a top-level nav destination but aliased it to the legacy `RunsPage` for continuity. Dashboard (active runs) and Schedules remain as separate routes (`/dashboard` redirects to `/`, `/schedules` still stands on its own). This fragments "anything that ran, is running, or will run" across three different pages, none of which reflect the redesigned visual system.

This change builds the real Activity page: a single hub that answers "what's the system doing right now, what has it done, and what will it do?" in one place.

## What Changes

- **New** `ActivityPage` at `/activity` with three sub-tabs:
  - **Live** — runs currently in progress (replaces the old Dashboard active section)
  - **History** — completed, failed, and cancelled runs with filtering and pagination (replaces `RunsPage`)
  - **Schedules** — cron-based scheduled workflows (replaces `SchedulesPage`)
- **New** active-filter chips (state: running / paused / complete / failed / cancelled) on the History tab
- **New** timeline grouping on History: runs clustered by day with sticky headers
- **New** run detail slide-over opened from any tab; replaces the split-pane Runs layout with an in-page drawer that doesn't re-mount on every selection
- **New** schedule inline enable/disable toggle directly on the row (no modal round-trip)
- **Modified** top nav active-run badge continues to work (read from `dashboardRuns.length`)
- **Modified** router: `/activity` becomes the canonical route, `/runs` and `/runs/:runId` redirect to `/activity?run=<id>`, `/schedules` redirects to `/activity?tab=schedules`
- **Modified** visual system: reuse Round 1 tokens — pulsing live dots, cyan accent for complete, magenta accent for errors, gradient separators between day groups
- **Deleted** (deferred but planned): the old `DashboardPage`, `RunsPage`, `SchedulesPage` source files once their consumers are migrated

## Capabilities

### New Capabilities

- `activity-hub`: the unified Activity page — tab structure, filter/grouping rules, slide-over detail view, schedule row toggle, URL query-param integration with tab + selected-run state.

### Modified Capabilities

- `pipeline-dashboard`: the Dashboard capability is folded into `activity-hub`. The existing Dashboard spec file will gain `MODIFIED` requirements pointing to the new surface and `REMOVED` requirements for the retired standalone page.
- `run-management`: the Runs page is folded into `activity-hub`. Same treatment — the behavioural requirements (list, filter, paginate, select) move into the Activity hub requirements; the Runs-page-specific layout requirements are removed.

## Impact

- **Affected code**
  - New: `packages/client/src/pages/ActivityPage.{tsx,css}`
  - New: `packages/client/src/components/activity/{ActivityTabs,LiveRunsList,HistoryList,SchedulesList,RunDetailDrawer}.{tsx,css}`
  - Modified: `packages/client/src/main.tsx` — activity route now mounts `ActivityPage`; runs/schedules redirect
  - Modified: `packages/client/src/components/TopNav.tsx` — palette commands for "Go to History" and "Go to Schedules" inside Activity
  - Modified: `packages/client/src/stores/runStore.ts` — expose selected-run setter that drives the drawer rather than pushing history entries
  - Retained (not deleted in this change): `pages/DashboardPage.tsx`, `pages/RunsPage.tsx`, `pages/SchedulesPage.tsx` — retired in a dedicated cleanup change
- **Tests**:
  - New: ActivityPage smoke test (tab switching, URL query sync)
  - New: LiveRunsList test (empty state, active badge count)
  - New: HistoryList filter + day-grouping test
  - New: SchedulesList inline enable/disable test
- **APIs**: no server changes. Reuses `fetchRuns`, `fetchDashboardRuns`, `schedules-api`
- **Runtime**: one extra Socket.IO room subscription is retained (the existing `useDashboardSocket` for active rooms); no new socket load
- **Backward compatibility**: `/runs/:runId` still resolves to the correct detail view via query-string translation

## Out of Scope

- Bulk actions (multi-select delete / re-run) — follow-up
- Advanced filtering (by workflow name, by team) — follow-up; the first version uses state chips only
- Schedule creation wizard overhaul — form stays as-is; only the list row UI is redesigned
- Exporting run history as CSV — not requested, deferred
