---
phase: 14-pipeline-auto-config
plan: 02
subsystem: api
tags: [typescript, workflow-runner, mongoose, nanoid, command-assembly, context-relay, pipeline-integration]

# Dependency graph
requires:
  - phase: 14-pipeline-auto-config
    plan: 01
    provides: assembleCommand, setupContext, relayOutput, cleanupContext, NodeConfig.prompt, Run.taskName, RunNode.prompt, nanoid
  - phase: 04-run-execution
    provides: WorkflowRunner, RunService.createRun, PTYManager, RunModel
  - phase: 05-multi-node-flow
    provides: handleNodeExit, advanceToNextNode, approveNode, rerunNode, cancel
provides:
  - WorkflowRunner with command assembly integration (assembleCommand in startNode with fallback)
  - WorkflowRunner with context relay integration (setupContext, relayOutput, cleanupContext at lifecycle hooks)
  - RunService.createRun with taskName auto-generation and team fsPath workingDir resolution
  - Mongoose schema with taskName on Run, prompt on RunNode and snapshotNodeConfig
  - POST /runs accepts taskName in request body
affects: [14-03-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [lifecycle hook integration for command assembly and context relay, team fsPath batch-fetch for workingDir resolution]

key-files:
  created: []
  modified:
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/services/run-service.ts
    - packages/server/src/models/run.model.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/__tests__/run-service.test.ts
    - packages/server/src/__tests__/runs.router.test.ts
    - packages/server/src/__tests__/workflow-runner.test.ts

key-decisions:
  - "assembleCommand returns empty string for empty prompt, falling back to stored node.command for backward compatibility"
  - "Context relay occurs in both autoProceed and manual review branches of handleNodeExit (next node gets context before it starts)"
  - "approveNode relays context after approval transition so manual-review nodes also propagate output to next node"
  - "Cleanup runs after workspace watcher stop (cancel) or after emitRunComplete (finalization)"
  - "Team fsPath batch-fetched via TeamModel.find with $in query for efficiency (single DB call per createRun)"

patterns-established:
  - "Lifecycle hook integration: pure function modules called at specific WorkflowRunner lifecycle points"
  - "Batch team lookup pattern: collect unique teamIds, single find query, Map for O(1) lookup per node"

requirements-completed: [prompt-config, context-relay]

# Metrics
duration: 11min
completed: 2026-03-24
---

# Phase 14 Plan 02: Backend Integration Summary

**WorkflowRunner lifecycle hooks for command assembly, context relay, and cleanup wired at 5 hook points, plus RunService.createRun with taskName auto-generation and team fsPath workingDir resolution**

## Performance

- **Duration:** 11 min
- **Started:** 2026-03-24T08:52:09Z
- **Completed:** 2026-03-24T09:03:14Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Integrated assembleCommand into WorkflowRunner.startNode with prompt-based command assembly and fallback to stored command
- Wired setupContext, relayOutput, and cleanupContext at 5 lifecycle hook points in WorkflowRunner
- Extended RunService.createRun with optional taskName (auto-generated via nanoid), team fsPath batch resolution, and prompt field on RunNode
- Updated Mongoose schema with taskName on Run, prompt on RunNode and snapshotNodeConfig
- Updated POST /runs API route to accept taskName parameter

## Task Commits

Each task was committed atomically:

1. **Task 1: Update Mongoose schema + RunService.createRun + API route** - `f9b3b2c` (feat)
2. **Task 2: Integrate command-assembler and context-relay into WorkflowRunner** - `a36eecc` (feat)

## Files Created/Modified
- `packages/server/src/models/run.model.ts` - Added taskName to runSchema, prompt to runNodeSchema and snapshotNodeConfigSchema
- `packages/server/src/services/run-service.ts` - createRun with taskName, nanoid, TeamModel fsPath batch lookup, prompt on RunNode
- `packages/server/src/api/runs.router.ts` - POST /runs validates and passes taskName to createRun
- `packages/server/src/runner/workflow-runner.ts` - 5 hook integrations: assembleCommand + setupContext in startNode, relayOutput in handleNodeExit + approveNode, cleanupContext in cancel + advanceToNextNode
- `packages/server/src/__tests__/run-service.test.ts` - Added TeamModel mock, prompt in fixtures
- `packages/server/src/__tests__/runs.router.test.ts` - Updated createRun call expectations for 3 args, added prompt/taskName to fixtures
- `packages/server/src/__tests__/workflow-runner.test.ts` - Added command-assembler and context-relay mocks, prompt field in fixtures, updated findOne count

## Decisions Made
- assembleCommand called with node.prompt and node.autoProceed; returns empty string for empty prompt which triggers fallback to node.command (backward compatibility)
- Context relay happens in both autoProceed and manual-review branches so next node always has context regardless of review mode
- approveNode also relays output (in case handleNodeExit relay was for the paused case and approval triggers fresh relay)
- cleanupContext placed after workspace watcher stop in cancel, and after emitRunComplete in finalization
- Team fsPath batch-fetched via single TeamModel.find with $in query rather than per-node lookups

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated test fixtures for new imports and fields**
- **Found during:** Task 1 and Task 2
- **Issue:** Adding TeamModel import to run-service, prompt field to NodeConfig, and command-assembler/context-relay imports to workflow-runner caused test failures due to missing mocks and fixture fields
- **Fix:** Added TeamModel mock to run-service test, prompt field to all fake node configs, command-assembler and context-relay mocks to workflow-runner test, updated findOne call count expectation, updated createRun call expectations for 3rd argument
- **Files modified:** run-service.test.ts, runs.router.test.ts, workflow-runner.test.ts
- **Verification:** All 47 run-service tests, 33 runs.router tests, and 36 workflow-runner tests pass
- **Committed in:** f9b3b2c (Task 1), a36eecc (Task 2)

---

**Total deviations:** 1 auto-fixed (Rule 1 - test fixture updates for new fields and imports)
**Impact on plan:** Essential fix for test compatibility. No scope creep.

## Issues Encountered
None - plan executed smoothly.

## Known Stubs
None - all integration points are fully wired with real logic, no placeholder data.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Backend pipeline auto-config is fully functional: command assembly, context relay, and cleanup integrated into WorkflowRunner lifecycle
- Plan 03 (frontend NodeConfigPanel restructuring) can now build UI for prompt-centric configuration
- RunService.createRun ready to accept taskName from frontend
- POST /runs API ready to receive taskName from client

## Self-Check: PASSED

- All 7 modified files exist on disk
- Both task commits (f9b3b2c, a36eecc) found in git log
- 752 tests passing (5 pre-existing failures in team-service/zip-validator unrelated to this plan)

---
*Phase: 14-pipeline-auto-config*
*Completed: 2026-03-24*
