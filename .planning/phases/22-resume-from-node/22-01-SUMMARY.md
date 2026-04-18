---
phase: 22-resume-from-node
plan: 01
subsystem: api
tags: [mongoose, express-validator, workflow-runner, context-relay, resume]

# Dependency graph
requires:
  - phase: 04-run-creation-execution
    provides: RunService.createRun, WorkflowRunner.start, RunModel
  - phase: 14-pipeline-auto-config
    provides: context-relay module (setupContext, relayOutput)
provides:
  - resumedFrom field on Run shared type and Mongoose schema
  - CreateRunRequest type for POST /runs body
  - Resume validation (source run, node completeness, output.md existence)
  - Artifact copying from source run to new run
  - WorkflowRunner resume-from-node start logic
affects: [22-resume-from-node plan 02, frontend resume UI]

# Tech tracking
tech-stack:
  added: []
  patterns: [resume-from-node with artifact copying, source run validation pattern]

key-files:
  created: []
  modified:
    - packages/shared/src/types/run.ts
    - packages/shared/src/types/api.ts
    - packages/server/src/models/run.model.ts
    - packages/server/src/services/run-service.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/runner/workflow-runner.ts

key-decisions:
  - "Source run validation checks both node state COMPLETE and output.md file existence on disk"
  - "startNodeIndex=0 treated as fresh run (no resume logic applied)"
  - "resumedFrom stored on run document for WorkflowRunner to detect at start time"
  - "Prior nodes marked COMPLETE with source timestamps for accurate history"
  - "Context relay from N-1 to N ensures resumed node has upstream context"

patterns-established:
  - "Resume validation: load source run, validate prior nodes COMPLETE with output.md, reject with INCOMPLETE_SOURCE_NODES"
  - "Post-creation DB mutations: copy artifacts then re-fetch from DB for accurate return state"

requirements-completed: [run-resume]

# Metrics
duration: 5min
completed: 2026-03-28
---

# Phase 22 Plan 01: Resume-from-Node Backend Summary

**POST /runs extended with resumeFromRunId/startNodeIndex for creating resumed runs with prior node artifact copying and WorkflowRunner start-at-N logic**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-28T13:53:39Z
- **Completed:** 2026-03-28T13:58:52Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Added resumedFrom field to Run shared type and Mongoose schema for tracking resume lineage
- Extended RunService.createRun with source run validation, artifact copying, and context relay for resumed runs
- Extended POST /runs API with resumeFromRunId/startNodeIndex validators and pass-through to service
- Modified WorkflowRunner.start to detect resumed runs and jump to startNodeIndex

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared types and Mongoose schema for resume-from-node** - `3c7ca9e` (feat)
2. **Task 2: Run service resume logic, API extension, and WorkflowRunner start modification** - `b9668e8` (feat)

## Files Created/Modified
- `packages/shared/src/types/run.ts` - Added resumedFrom optional field to Run interface
- `packages/shared/src/types/api.ts` - Added CreateRunRequest type with resume fields
- `packages/server/src/models/run.model.ts` - Added resumedFromSchema embedded subdocument
- `packages/server/src/services/run-service.ts` - Extended createRun with resume validation, artifact copying, context relay
- `packages/server/src/api/runs.router.ts` - Added resumeFromRunId/startNodeIndex validators to POST /runs
- `packages/server/src/runner/workflow-runner.ts` - Added resumedFrom detection to start method

## Decisions Made
- Source run validation checks both node state COMPLETE and output.md file existence on disk (belt-and-suspenders approach)
- startNodeIndex=0 is treated as a fresh run to avoid unnecessary resume logic for edge case
- resumedFrom metadata stored on the run document so WorkflowRunner can read it at start time without extra parameters
- Prior nodes are marked COMPLETE with timestamps copied from source run for accurate timing history
- Context relay from node N-1 to node N ensures the resumed node has upstream context as input.md

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Pre-existing test failures (16 tests) in run-service.test.ts due to incomplete RunModel mock (RunModel.find().sort not mocked). These failures exist on the base branch and are not caused by this plan's changes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Backend resume-from-node support is complete
- Plan 02 can build frontend resume UI on top of the extended POST /runs API
- The CreateRunRequest type provides the contract for the frontend API client

## Self-Check: PASSED

All 6 files verified present. Both commit hashes (3c7ca9e, b9668e8) found in git log.

---
*Phase: 22-resume-from-node*
*Completed: 2026-03-28*
