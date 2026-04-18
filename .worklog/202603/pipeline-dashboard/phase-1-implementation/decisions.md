# Decisions

## Decision: Extend runStore with dashboard slice instead of separate store
**Rationale:** The runStore already manages all run-related state. Adding a separate store would require cross-store communication for shared Run types and would duplicate API client imports. The existing historyRuns pattern (separate array + separate loading flag) is the established precedent in this codebase.
**Alternatives rejected:** Separate `dashboardStore.ts` — rejected because it fragments run management state unnecessarily.
**Evidence:** `findings.md > Store Pattern`

## Decision: useDashboardSocket uses `runIds.join(",")` as useEffect dependency
**Rationale:** React's useEffect compares arrays by identity — a new array created each render would cause infinite re-subscriptions. Joining to a string creates a stable primitive for comparison while still triggering re-subscription when the run list changes.
**Alternatives rejected:** `JSON.stringify(runIds)` — more complex, slower, same result.
**Evidence:** `findings.md > Socket Pattern`

## Decision: DashboardPage uses plain CSS (`DashboardPage.css`) for page styles
**Rationale:** RunsPage uses a CSS Module for layout (`.module.css`), but the page-level layout for DashboardPage uses BEM class names that don't benefit from scoping. Plain CSS is consistent with other page-level styles in the project.
**Alternatives rejected:** CSS Module for page — unnecessary since there's no naming collision risk at page level.
**Evidence:** `references.md > packages/client/src/pages/RunsPage.module.css`

## Decision: DashboardRunCard uses article element as container
**Rationale:** Each run card represents a distinct content unit — `<article>` is semantically correct HTML for self-contained content items. This follows accessibility best practices.
**Alternatives rejected:** `<div>` — less semantic.
**Evidence:** HTML5 spec for `<article>` element.

## Decision: "Go to Canvas" navigates to /canvas/:workflowId (not /canvas/:workflowId/run/:runId)
**Rationale:** The spec says "navigates to `/canvas/:workflowId`" (from spec.md Scenario: Navigate to canvas). The existing CanvasPage already loads the current active run for a workflow from the store.
**Evidence:** `references.md > openspec/specs/pipeline-dashboard/spec.md` line 35.

## Decision: Cancel and Delete in DashboardPage use existing store actions (cancelHistoryRun, deleteRun) with toast feedback
**Rationale:** These operations are already implemented in `runStore.ts`. Reusing them avoids API duplication. After cancel, `fetchDashboardRuns()` is called to refresh the active list. After delete, `removeDashboardRun()` removes from local state immediately.
**Alternatives rejected:** Adding new store actions `cancelDashboardRun`/`deleteDashboardRun` — redundant with existing actions.
**Evidence:** `references.md > packages/client/src/stores/runStore.ts`

## Decision: Recently Completed section uses fetchHistoryRuns with limit:10
**Rationale:** The spec says "last 10 terminal-state runs". The existing `fetchHistoryRuns` API accepts a `limit` param, and returns all states by default. Using `limit: 10` without state filter gets the most recent runs regardless of terminal state.
**Alternatives rejected:** Adding a `state: 'COMPLETE'` filter — this would exclude ERROR and CANCELLED runs from the recently completed view, contradicting the spec.
**Evidence:** `references.md > openspec/specs/pipeline-dashboard/spec.md` line 65.
