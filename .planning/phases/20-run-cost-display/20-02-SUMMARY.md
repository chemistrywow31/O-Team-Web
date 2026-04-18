---
phase: 20-run-cost-display
plan: 02
subsystem: ui
tags: [react, cost-display, formatting, i18n, zustand, css-modules]

requires:
  - phase: 20-run-cost-display
    provides: RunNode costUsd/durationMs fields, run:node:state event with cost data
provides:
  - formatCost and formatDurationMs utility functions for consistent cost/duration display
  - Cumulative run cost badge in ExecutionPanel header
  - Per-node cost badge in NodeStateList
  - Total cost and ms-based duration in RunListItem
affects: [future-cost-analytics, cost-reporting]

tech-stack:
  added: []
  patterns: [formatCost returns null for zero/falsy (caller decides fallback), acid green cost badges with monospace font]

key-files:
  created:
    - packages/client/src/utils/format.ts
    - packages/client/src/__tests__/format.test.ts
  modified:
    - packages/client/src/stores/runStore.ts
    - packages/client/src/components/execution/ExecutionPanel.tsx
    - packages/client/src/components/execution/ExecutionPanel.css
    - packages/client/src/components/runs/RunListItem.tsx
    - packages/client/src/components/runs/RunListItem.module.css
    - packages/client/src/components/runs/NodeStateList.tsx
    - packages/client/src/components/runs/NodeStateList.module.css
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json

key-decisions:
  - "formatCost returns null for zero/falsy values so callers render nothing (not $0.00) for pre-upgrade runs"
  - "Sub-cent costs use 4 decimal places ($0.0050) while normal costs use 2 ($0.05)"
  - "formatDurationMs preferred over timestamp-based formatDuration when node.durationMs is available"
  - "Cost badge uses acid green (#c8ff00) with translucent background for visual consistency"

patterns-established:
  - "Cost display pattern: formatCost returns null -> JSX conditional render -> graceful absence for zero cost"
  - "Duration fallback: formatDurationMs(node.durationMs) || formatDuration(startedAt, finishedAt)"

requirements-completed: [COST-04, COST-05]

duration: 5min
completed: 2026-03-28
---

# Phase 20 Plan 02: Frontend Cost Display Summary

**formatCost/formatDurationMs utilities with cost badges in ExecutionPanel header, NodeStateList per-node view, and RunListItem history**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-28T13:07:27Z
- **Completed:** 2026-03-28T13:13:19Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Created formatCost and formatDurationMs utility functions with 17 comprehensive tests
- runStore handleNodeStateUpdate now propagates costUsd/durationMs from Socket.IO events to in-memory node state
- ExecutionPanel header shows cumulative run cost badge (acid green, monospace) when total > 0
- Per-node cost badges appear in NodeStateList next to duration
- RunListItem shows total cost and prefers ms-based duration over timestamp-based calculation
- All cost displays hide gracefully when cost is zero or absent (pre-upgrade run compatibility)
- i18n keys added for EN and zh-TW

## Task Commits

Each task was committed atomically:

1. **Task 1: Create format utilities, update runStore to propagate cost, add i18n keys** - `f5fd092` (feat)
2. **Task 2: Display per-node cost badges, cumulative run cost in header, and total cost in RunListItem** - `6728736` (feat)

## Files Created/Modified
- `packages/client/src/utils/format.ts` - formatCost and formatDurationMs utility functions
- `packages/client/src/__tests__/format.test.ts` - 17 tests covering edge cases (null, undefined, zero, sub-cent, hours)
- `packages/client/src/stores/runStore.ts` - handleNodeStateUpdate propagates costUsd/durationMs
- `packages/client/src/i18n/en.json` - Added execution.totalCost and runs.totalCost keys
- `packages/client/src/i18n/zh-TW.json` - Added corresponding zh-TW translations
- `packages/client/src/components/execution/ExecutionPanel.tsx` - Cumulative cost display in header
- `packages/client/src/components/execution/ExecutionPanel.css` - Cost badge styling (acid green, monospace)
- `packages/client/src/components/runs/NodeStateList.tsx` - Per-node cost badge, prefer formatDurationMs
- `packages/client/src/components/runs/NodeStateList.module.css` - nodeCost style class
- `packages/client/src/components/runs/RunListItem.tsx` - Total cost and ms-based duration display
- `packages/client/src/components/runs/RunListItem.module.css` - cost style class

## Decisions Made
- formatCost returns null (not "$0.00") for zero/falsy values to hide cost display for pre-upgrade runs
- Sub-cent costs show 4 decimal places (e.g., $0.0050) for precision; normal costs show 2 (e.g., $0.05)
- NodeStateList prefers formatDurationMs(node.durationMs) over formatDuration(startedAt, finishedAt) when ms data available
- Cost badge uses acid green (#c8ff00) with rgba(200,255,0,0.1) background for consistency with project visual theme

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Updated test fixtures with costUsd/durationMs for type compliance**
- **Found during:** Task 2
- **Issue:** Test fixtures in runStore.test.ts, useRunSocket.test.ts, DashboardRunCard.test.tsx, and runStore.dashboard.test.ts constructed RunNode objects without the new costUsd/durationMs fields added by Plan 01, causing TypeScript compile errors
- **Fix:** Added costUsd: 0, durationMs: 0 to all RunNode fixtures in affected test files. Also added missing taskName field to useRunSocket.test.ts fixture
- **Files modified:** packages/client/src/__tests__/runStore.test.ts, packages/client/src/__tests__/useRunSocket.test.ts, packages/client/src/__tests__/DashboardRunCard.test.tsx, packages/client/src/__tests__/runStore.dashboard.test.ts
- **Verification:** TypeScript compile passes for all affected files; all related tests pass
- **Committed in:** 6728736 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Auto-fix necessary for TypeScript type compliance after Plan 01 added costUsd/durationMs to RunNode interface. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all cost fields are wired from real data flow (run:node:state event -> runStore -> UI components).

## Next Phase Readiness
- Phase 20 run-cost-display is complete (both plans)
- Cost data flows end-to-end: chat:complete -> persistNodeCost -> DB -> Socket.IO -> runStore -> UI
- Pre-upgrade runs with no cost data show no cost badge (graceful degradation)

## Self-Check: PASSED

- All created files exist on disk
- All commit hashes found in git log
- SUMMARY.md created successfully

---
*Phase: 20-run-cost-display*
*Completed: 2026-03-28*
