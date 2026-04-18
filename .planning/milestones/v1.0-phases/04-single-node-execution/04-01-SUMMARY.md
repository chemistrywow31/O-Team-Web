---
phase: 04-single-node-execution
plan: 01
subsystem: api
tags: [mongoose, express, rest-api, run-management, topological-sort, tdd]

# Dependency graph
requires:
  - phase: 01-project-foundation
    provides: Monorepo structure, shared types (Run, RunNode, Workflow), Mongoose RunModel, Express server skeleton
  - phase: 03-canvas-builder
    provides: WorkflowModel, WorkflowService, workflow CRUD endpoints
provides:
  - Extended RunNode type with execution fields (autoProceed, command, workingDir, timeoutSeconds)
  - RunService with generateRunId, createRun (workflow snapshot + topological sort + workspace creation), getRunById
  - POST /api/v1/runs endpoint (create and start run)
  - GET /api/v1/runs/:runId endpoint (get run detail)
  - RunNodeStateEvent extended with errorMessage, startedAt, finishedAt
affects: [04-02-pty-manager, 04-03-frontend-runs, 04-04-execution-ui, 05-multi-node-flow]

# Tech tracking
tech-stack:
  added: []
  patterns: [topological-sort-for-node-ordering, run-id-YYYY-MM-DD-NNN-format, workflow-snapshot-immutability]

key-files:
  created:
    - packages/server/src/services/run-service.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/__tests__/run-service.test.ts
    - packages/server/src/__tests__/runs.router.test.ts
  modified:
    - packages/shared/src/types/run.ts
    - packages/shared/src/types/events.ts
    - packages/server/src/models/run.model.ts
    - packages/server/src/api/index.ts
    - packages/shared/src/__tests__/types.test.ts

key-decisions:
  - "Topological sort via Kahn's algorithm (BFS) for deterministic node ordering from workflow edges"
  - "mode parameter controls autoProceed: full-auto sets all true, step-by-step sets all false"
  - "Active run check uses RUNNING and PAUSED states (not PENDING) to match spec requirement"
  - "Run state set to RUNNING immediately on creation (runner will start first node separately)"

patterns-established:
  - "RunService static class pattern: matches existing TeamService and WorkflowService conventions"
  - "Runs router pattern: validation middleware, ServiceError mapping, same structure as workflows.router"

requirements-completed: [EXEC-01]

# Metrics
duration: 6min
completed: 2026-03-23
---

# Phase 4 Plan 01: Run Data Layer and REST API Summary

**RunService with YYYY-MM-DD-NNN ID generation, workflow snapshot + topological sort, workspace directory creation, and Runs REST API (POST/GET) with 21 TDD tests**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-23T11:12:53Z
- **Completed:** 2026-03-23T11:19:06Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- Extended RunNode type with execution fields (autoProceed, command, workingDir, timeoutSeconds) and updated RunModel schema
- Created RunService with generateRunId (YYYY-MM-DD-NNN), createRun (validates workflow, checks active runs, snapshots workflow, topologically sorts nodes, creates workspace, saves Run), and getRunById
- Implemented Runs REST API router with POST /api/v1/runs (201) and GET /api/v1/runs/:runId (200/404)
- All 141 server tests pass with zero regressions

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend RunNode type + RunService with TDD** - `6fe25bb` (feat)
2. **Task 2: Runs REST API router with TDD** - `c00d1a1` (feat)

## Files Created/Modified
- `packages/shared/src/types/run.ts` - Extended RunNode with autoProceed, command, workingDir, timeoutSeconds
- `packages/shared/src/types/events.ts` - Extended RunNodeStateEvent with errorMessage, startedAt, finishedAt
- `packages/server/src/models/run.model.ts` - Added new fields to runNodeSchema
- `packages/server/src/services/run-service.ts` - RunService with generateRunId, createRun, getRunById
- `packages/server/src/api/runs.router.ts` - POST /runs and GET /runs/:runId endpoints
- `packages/server/src/api/index.ts` - Registered runsRouter
- `packages/server/src/__tests__/run-service.test.ts` - 14 unit tests for RunService
- `packages/server/src/__tests__/runs.router.test.ts` - 7 integration tests for Runs API
- `packages/shared/src/__tests__/types.test.ts` - Updated RunNode type test for new fields

## Decisions Made
- Used Kahn's algorithm (BFS) for topological sort of workflow nodes, providing deterministic ordering from edges
- mode parameter controls autoProceed globally: "full-auto" overrides all nodes to true, "step-by-step" overrides all to false
- Active run check uses RUNNING and PAUSED states to match spec requirements (WORKFLOW_ALREADY_RUNNING 409)
- All nodes start as PENDING state; the runner (Plan 02) is responsible for transitioning the first node to RUNNING

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed shared types test for new RunNode fields**
- **Found during:** Task 1 (type extension)
- **Issue:** Existing types.test.ts created a RunNode without the new required fields, causing TypeScript compilation failure
- **Fix:** Added autoProceed, command, workingDir, timeoutSeconds to the test fixture
- **Files modified:** packages/shared/src/__tests__/types.test.ts
- **Verification:** `npx tsc --project packages/shared/tsconfig.json --noEmit` passes
- **Committed in:** 6fe25bb (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Necessary fix for TypeScript compilation. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Run data layer and REST API complete, ready for Plan 02 (PTYManager + WorkflowRunner)
- RunService.createRun returns a Run document that WorkflowRunner can load and execute
- Workspace directory created at DATA_ROOT/runs/{runId}/workspace/ for node execution
- Log paths pre-set in RunNode for dual-track logging

## Self-Check: PASSED

All 9 created/modified files verified on disk. Both task commits (6fe25bb, c00d1a1) verified in git log.

---
*Phase: 04-single-node-execution*
*Completed: 2026-03-23*
