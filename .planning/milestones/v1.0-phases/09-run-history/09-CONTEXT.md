# Phase 9: Run History - Context

**Gathered:** 2026-03-24
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-9-run-history)

<domain>
## Phase Boundary

Phase 9 delivers run history browsing: RunsPage with dual-column layout (RunList left, RunDetailPanel right), date-grouped run list with status icons and filtering (workflowId/state/pagination), run detail panel with metadata, per-node state list, and integrated WorkspaceViewer (reuse from Phase 7).

</domain>

<decisions>
## Implementation Decisions

### Backend - Run Query API
- GET /runs already exists (Phase 4) — enhance with workflowId/state/limit/offset query params
- Response: { runs: Run[], total: number }
- Sort: createdAt desc, _id tiebreaker
- Default: limit=20, offset=0

### Frontend - RunsPage Layout
- Dual-column: RunList (left ~340px) + RunDetailPanel (right)
- /runs shows list only, /runs/:runId shows list + detail
- Run items grouped by date (createdAt), newest first
- Status icons: COMPLETE=✓ cyan, ERROR=✗ magenta, CANCELLED=⊘ grey, RUNNING=● yellow-green, PAUSED=⏸ magenta

### Frontend - RunDetailPanel
- Run metadata: runId, workflow name (from snapshot), state badge, duration, timestamps
- NodeStateList: ordered nodes with state icons, timing, expandable error messages
- WorkspaceViewer: reuses Phase 7 WorkspaceViewer component

### Frontend - State
- runStore: extend with runs[], fetchRuns, fetchRunById
- URL routing: /runs and /runs/:runId

### Claude's Discretion
- Date grouping implementation (groupBy utility)
- Pagination UI (load more vs page numbers)
- Filter dropdown styling
- Duration formatting

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs
- `openspec/changes/phase-9-run-history/proposal.md`
- `openspec/changes/phase-9-run-history/design.md`
- `openspec/changes/phase-9-run-history/specs/run-list/spec.md`
- `openspec/changes/phase-9-run-history/specs/run-detail/spec.md`
- `openspec/changes/phase-9-run-history/specs/run-query-api/spec.md`

### Phase 4-7 Implementation (Extend/Reuse)
- `packages/server/src/api/runs.router.ts` — Enhance GET /runs
- `packages/server/src/services/run-service.ts` — Add query method
- `packages/client/src/stores/runStore.ts` — Add history actions
- `packages/client/src/pages/RunsPage.tsx` — Placeholder page
- `packages/client/src/components/workspace/WorkspaceViewer.tsx` — Reuse

</canonical_refs>

<deferred>
## Deferred Ideas
- Run comparison view
- Export run data
- Bulk delete old runs

</deferred>

---

*Phase: 09-run-history*
*Context gathered: 2026-03-24 via OpenSpec artifacts*
