---
phase: 21-gate-edit-skip
plan: 01
subsystem: api
tags: [express, workflow-runner, state-machine, skip, output, rest-api]

# Dependency graph
requires:
  - phase: 05-multi-node-flow
    provides: node state machine, WorkflowRunner approve/rerun/cancel, RunService
  - phase: 19-prompt-viewer
    provides: GET prompt endpoint pattern, fsPromises usage in runs.router
provides:
  - PAUSED_FOR_REVIEW -> SKIPPED state transition
  - WorkflowRunner.skipNode method with input.md pass-through
  - GET /runs/:runId/nodes/:nodeId/output endpoint
  - PUT /runs/:runId/nodes/:nodeId/output endpoint (PAUSED_FOR_REVIEW only)
  - POST /runs/:runId/nodes/:nodeId/skip endpoint
affects: [21-gate-edit-skip-02, frontend-gate-ui]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "fs/promises import for async file ops in WorkflowRunner (copyFile, stat, mkdir)"
    - "vi.hoisted() for sharing fs mock functions across vi.mock factory and test body"

key-files:
  created: []
  modified:
    - packages/server/src/runner/node-state-machine.ts
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/__tests__/node-state-machine.test.ts
    - packages/server/src/__tests__/workflow-runner.test.ts
    - packages/server/src/__tests__/runs.router.test.ts

key-decisions:
  - "skipNode uses fs/promises (copyFile, stat, mkdir) for async input.md pass-through instead of context-relay module"
  - "Skip on last node directly finalizes run as COMPLETE (same pattern as advanceToNextNode terminal branch)"
  - "PUT output returns 409 NODE_NOT_PAUSED for non-PAUSED_FOR_REVIEW nodes (not 400) to indicate conflict"
  - "vi.hoisted() pattern for fs/promises mock sharing in workflow-runner tests"
  - "fs mock in runs.router.test uses importOriginal to preserve non-mocked fs functionality"

patterns-established:
  - "vi.hoisted() + vi.mock factory pattern for fs/promises mock sharing"
  - "409 Conflict for state-gated write operations"

requirements-completed: [gate-edit-skip]

# Metrics
duration: 6min
completed: 2026-03-28
---

# Phase 21 Plan 01: Gate Edit/Skip Backend Summary

**Three new API endpoints (GET/PUT output, POST skip) and WorkflowRunner.skipNode with PAUSED_FOR_REVIEW->SKIPPED state transition and input.md pass-through relay**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-28T13:26:54Z
- **Completed:** 2026-03-28T13:33:33Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Added PAUSED_FOR_REVIEW -> SKIPPED as valid state machine transition
- Implemented WorkflowRunner.skipNode with input.md pass-through copy to next node, chat session cleanup, and run completion on last node
- Added GET/PUT output.md endpoints for reading and editing node output during review
- Added POST skip endpoint delegating to WorkflowRunner.skipNode
- 17 new tests (1 state machine + 6 skipNode + 10 API endpoint tests), all passing

## Task Commits

Each task was committed atomically:

1. **Task 1: State machine update + WorkflowRunner.skipNode + pass-through context relay** - `1386af2` (feat)
2. **Task 2: GET/PUT output endpoints + POST skip endpoint + API tests** - `85b6f53` (feat)

## Files Created/Modified
- `packages/server/src/runner/node-state-machine.ts` - Added SKIPPED to PAUSED_FOR_REVIEW transitions, updated JSDoc
- `packages/server/src/runner/workflow-runner.ts` - Added skipNode method with fs/promises imports for async file ops
- `packages/server/src/api/runs.router.ts` - Added GET/PUT output and POST skip endpoints
- `packages/server/src/__tests__/node-state-machine.test.ts` - Added PAUSED_FOR_REVIEW->SKIPPED validation test
- `packages/server/src/__tests__/workflow-runner.test.ts` - Added 6 skipNode tests with fs/promises mocks
- `packages/server/src/__tests__/runs.router.test.ts` - Added 10 output/skip endpoint tests with fs mock

## Decisions Made
- Used fs/promises (copyFile, stat, mkdir) directly in skipNode rather than context-relay module because skip copies input.md (not output.md) as pass-through
- PUT output returns 409 Conflict (not 400) when node is not PAUSED_FOR_REVIEW to distinguish state conflicts from validation errors
- Used vi.hoisted() pattern to share fs mock functions between vi.mock factory and test assertions
- fs mock in runs.router.test uses importOriginal to preserve non-mocked fs functionality (readLog still works)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all endpoints are fully wired to WorkflowRunner logic.

## Next Phase Readiness
- Backend API complete for gate edit/skip actions
- Plan 02 can build frontend UI components that call these endpoints
- All 108 tests pass across the 3 modified test files

---
*Phase: 21-gate-edit-skip*
*Completed: 2026-03-28*
