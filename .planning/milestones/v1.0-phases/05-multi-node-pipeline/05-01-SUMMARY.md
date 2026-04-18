---
phase: 05-multi-node-pipeline
plan: 01
subsystem: runner
tags: [state-machine, workflow-runner, socket-io, mongoose, tdd, multi-node]

# Dependency graph
requires:
  - phase: 04-single-node-execution
    provides: PTYManager, WorkflowRunner (single-node), Socket.IO event helpers, RunModel
provides:
  - Node state machine (VALID_TRANSITIONS, validateTransition, transitionNode) with atomic DB updates
  - Multi-node sequential WorkflowRunner with advanceToNextNode loop
  - CHECKING intermediate state for all exit handling
  - emitRunComplete Socket.IO helper for run:complete event
  - RunCompleteEvent.finishedAt field in shared types
affects: [05-02-timeout-approve-rerun-cancel, 05-03-frontend-review-ui, 06-crash-recovery]

# Tech tracking
tech-stack:
  added: []
  patterns: [atomic-state-transition-via-findOneAndUpdate, checking-intermediate-state, advance-to-next-node-loop]

key-files:
  created:
    - packages/server/src/runner/node-state-machine.ts
    - packages/server/src/__tests__/node-state-machine.test.ts
  modified:
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/__tests__/workflow-runner.test.ts
    - packages/server/src/socket/run-events.ts
    - packages/shared/src/types/events.ts

key-decisions:
  - "transitionNode uses findOneAndUpdate with state precondition for atomic race-safe state changes"
  - "CHECKING intermediate state inserted between RUNNING and final state for all exit code paths"
  - "advanceToNextNode reloads Run from DB before starting next node (ensures fresh data after state writes)"
  - "COMPLETE -> RUNNING transition allowed in VALID_TRANSITIONS to support rerun from completed nodes"

patterns-established:
  - "State machine pattern: all node state changes go through transitionNode, never raw updateOne"
  - "CHECKING intermediate: RUNNING -> CHECKING -> (COMPLETE|PAUSED_FOR_REVIEW|ERROR)"
  - "advanceToNextNode loop: DB reload -> startNode -> PTY spawn -> onExit -> handleNodeExit -> advance"

requirements-completed: [FLOW-01, FLOW-02, FLOW-03, FLOW-04]

# Metrics
duration: 8min
completed: 2026-03-23
---

# Phase 5 Plan 01: Node State Machine + Multi-Node Runner Summary

**Node state machine with 11 valid transitions and atomic DB updates, multi-node sequential WorkflowRunner with CHECKING intermediate state, advanceToNextNode loop, and run:complete event -- 40 TDD tests**

## Performance

- **Duration:** 8 min
- **Started:** 2026-03-23T12:23:47Z
- **Completed:** 2026-03-23T12:32:00Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Created node-state-machine module with VALID_TRANSITIONS map (11 valid transitions across 7 states), validateTransition, and transitionNode using findOneAndUpdate with state precondition for atomic updates
- Extended WorkflowRunner for multi-node sequential execution: CHECKING intermediate state, advanceToNextNode loop that reloads from DB and starts next node, emitRunComplete on pipeline completion
- Added emitRunComplete helper to run-events.ts and finishedAt to RunCompleteEvent in shared types
- All 193 server tests pass with zero regressions (25 state machine + 15 workflow runner = 40 new tests)

## Task Commits

Each task was committed atomically:

1. **Task 1: Node state machine module** - `6b321d7` (feat) - TDD: 25 tests
2. **Task 2: Multi-node sequential runner** - `afc0250` (feat) - TDD: 15 tests

_Note: TDD tasks have tests and implementation in same commit due to combined RED+GREEN flow_

## Files Created/Modified
- `packages/server/src/runner/node-state-machine.ts` - VALID_TRANSITIONS map, validateTransition, transitionNode with atomic findOneAndUpdate
- `packages/server/src/__tests__/node-state-machine.test.ts` - 25 tests: valid/invalid transitions, atomic DB, Socket.IO emission, conflict detection
- `packages/server/src/runner/workflow-runner.ts` - Refactored: uses transitionNode, CHECKING state, advanceToNextNode multi-node loop
- `packages/server/src/__tests__/workflow-runner.test.ts` - 15 tests: single-node exit paths, 3-node full-auto, step-by-step, error, run:complete
- `packages/server/src/socket/run-events.ts` - Added emitRunComplete helper for run:complete event
- `packages/shared/src/types/events.ts` - Added finishedAt to RunCompleteEvent

## Decisions Made
- transitionNode uses findOneAndUpdate with `{ "nodes.state": fromState }` precondition for race-safe atomic state changes, replacing raw updateOne for all node state transitions
- CHECKING intermediate state inserted between RUNNING and all final states, ensuring consistent state machine behavior across all exit code paths
- advanceToNextNode reloads the Run document from DB before starting the next node, ensuring fresh data after all prior state writes
- COMPLETE -> RUNNING added to VALID_TRANSITIONS to support rerun from completed nodes (specified in plan)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- State machine and multi-node runner ready for Plan 02 (timeout with tree-kill, approve/rerun/cancel)
- transitionNode is the single entry point for all node state changes (approve/rerun/cancel will use it)
- advanceToNextNode pattern supports resume-after-approve (call advanceToNextNode after approve transitions node to COMPLETE)
- emitRunComplete ready for frontend consumption in Plan 03

---
*Phase: 05-multi-node-pipeline*
*Completed: 2026-03-23*
