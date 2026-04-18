---
phase: 09-run-history
plan: 01
subsystem: api
tags: [express, mongoose, zustand, react, pagination, filtering]

# Dependency graph
requires:
  - phase: 04-single-node-execution
    provides: RunService, runs.router, RunModel, runs-api client, runStore
provides:
  - RunsQueryParams and GetRunsResponse shared types
  - RunService.queryRuns with filter + pagination
  - GET /runs API endpoint with validation
  - fetchRuns client API function
  - runStore history extensions (historyRuns, selectedRun, fetchHistoryRuns, selectRun)
  - formatDuration utility function
  - groupRunsByDate utility function
affects: [09-run-history]

# Tech tracking
tech-stack:
  added: []
  patterns: [history state prefixed with "history" to avoid collision with existing execution state]

key-files:
  created:
    - packages/client/src/utils/duration.ts
    - packages/client/src/utils/date-group.ts
    - packages/client/src/__tests__/duration.test.ts
    - packages/client/src/__tests__/date-group.test.ts
  modified:
    - packages/shared/src/types/api.ts
    - packages/shared/src/index.ts
    - packages/server/src/services/run-service.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/__tests__/runs.router.test.ts
    - packages/client/src/lib/runs-api.ts
    - packages/client/src/stores/runStore.ts

key-decisions:
  - "History store fields use 'history' prefix (historyRuns, historyTotal) to avoid collision with existing execution-time runs/isLoading"
  - "GET /runs route placed BEFORE /:runId to prevent Express path parameter capture on bare root"

patterns-established:
  - "History prefix pattern: new state fields for browsing use history/selected prefix to coexist with existing execution state"
  - "formatDuration utility: handles null start (returns '-'), running state (uses Date.now()), and multi-scale formatting (seconds, minutes+seconds, hours+minutes)"

requirements-completed: [HIST-03]

# Metrics
duration: 5min
completed: 2026-03-24
---

# Phase 9 Plan 1: Run History Data Pipeline Summary

**GET /runs query API with workflowId/state filters, limit/offset pagination, client fetchRuns, runStore history extensions, and formatDuration/groupRunsByDate utilities**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-24T01:48:08Z
- **Completed:** 2026-03-24T01:53:40Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Full-stack data pipeline for run history: shared types, backend query API, client API, store extensions, utility functions
- GET /runs API supports workflowId and state filtering with limit/offset pagination, validated with express-validator
- 22 new tests (11 server + 11 client) all passing, covering filter combos, validation errors, duration formatting, and date grouping

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared types + RunService.queryRuns + GET /runs query enhancement with tests** - `e721510` (feat)
2. **Task 2: Client API functions, runStore history extensions, and utility functions with tests** - `17902b3` (feat)

_Note: Both tasks followed TDD with RED-GREEN flow verified._

## Files Created/Modified
- `packages/shared/src/types/api.ts` - Added RunsQueryParams and GetRunsResponse interfaces
- `packages/shared/src/index.ts` - Barrel export for new types
- `packages/server/src/services/run-service.ts` - Added RunService.queryRuns static method with filter+pagination
- `packages/server/src/api/runs.router.ts` - Added GET /runs route with express-validator validation
- `packages/server/src/__tests__/runs.router.test.ts` - Added 11 tests for GET /runs endpoint
- `packages/client/src/lib/runs-api.ts` - Added fetchRuns function with typed params
- `packages/client/src/stores/runStore.ts` - Extended with historyRuns, historyTotal, selectedRun, fetchHistoryRuns, selectRun
- `packages/client/src/utils/duration.ts` - formatDuration utility (null, seconds, minutes, hours)
- `packages/client/src/utils/date-group.ts` - groupRunsByDate utility (local date grouping, newest first)
- `packages/client/src/__tests__/duration.test.ts` - 7 tests for formatDuration
- `packages/client/src/__tests__/date-group.test.ts` - 4 tests for groupRunsByDate

## Decisions Made
- History store fields use "history" prefix (historyRuns, historyTotal, historyLoading) to avoid collision with existing activeRun/runs/isLoading execution state
- GET /runs route placed BEFORE /:runId in router to prevent Express path parameter capture on the bare root path

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## Known Stubs

None - all data paths are fully wired from API through store.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Complete data layer ready for Plan 02 (Run History UI components)
- fetchHistoryRuns, selectRun, formatDuration, groupRunsByDate all available for UI consumption
- GET /runs API tested and operational

---
*Phase: 09-run-history*
*Completed: 2026-03-24*
