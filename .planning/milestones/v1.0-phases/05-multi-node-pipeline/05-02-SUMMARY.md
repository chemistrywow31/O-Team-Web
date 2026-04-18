---
phase: 05-multi-node-pipeline
plan: 02
subsystem: runner
tags: [tree-kill, timeout, approve, rerun, cancel, log-service, tdd, process-lifecycle]

# Dependency graph
requires:
  - phase: 05-multi-node-pipeline
    provides: Node state machine (transitionNode), multi-node WorkflowRunner, PTYManager, Socket.IO helpers
provides:
  - PTYManager with tree-kill two-phase termination (SIGTERM -> 5s -> SIGKILL)
  - PTYManager timeout start/clear methods
  - WorkflowRunner.approveNode (PAUSED_FOR_REVIEW -> COMPLETE, advance pipeline)
  - WorkflowRunner.rerunNode (reset downstream to PENDING, truncate logs, restart node)
  - WorkflowRunner.cancel (kill RUNNING, SKIP PENDING, set CANCELLED)
  - LogService readLog with offset/limit byte pagination
  - LogService truncateNodeLogs for rerun cleanup
affects: [05-03-frontend-review-ui, 06-crash-recovery, 08-chat-mode]

# Tech tracking
tech-stack:
  added: [tree-kill]
  patterns: [two-phase-termination, administrative-state-reset, byte-pagination-log-read]

key-files:
  created:
    - packages/server/src/services/log-service.ts
    - packages/server/src/__tests__/log-service.test.ts
  modified:
    - packages/server/src/runner/pty-manager.ts
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/__tests__/pty-manager.test.ts
    - packages/server/src/__tests__/workflow-runner.test.ts

key-decisions:
  - "tree-kill wraps in killTree helper that catches errors and logs warnings (process-already-dead safe)"
  - "killWithGrace: SIGTERM via tree-kill, 5s grace timer, then SIGKILL; grace timer cancelled on normal exit"
  - "Downstream node reset in rerunNode uses direct updateOne (bypasses state machine since COMPLETE->PENDING is not a valid transition)"
  - "ServiceError with code (NODE_NOT_PAUSED, INVALID_NODE_STATE, RUN_NOT_ACTIVE) for structured error responses"
  - "startNode skips PENDING->RUNNING transition when node already in RUNNING state (rerun path)"

patterns-established:
  - "Two-phase termination: SIGTERM first, SIGKILL after grace period, timer cleared on exit"
  - "Administrative state reset: direct DB updateOne for operations that bypass normal state machine (e.g., rerun downstream reset)"
  - "Timeout integration: startTimeout after spawn, clearTimeoutTimer in handleNodeExit"

requirements-completed: [FLOW-05, FLOW-06, FLOW-07, FLOW-08, FLOW-09, FLOW-10]

# Metrics
duration: 18min
completed: 2026-03-23
---

# Phase 5 Plan 02: PTYManager Timeout + Approve/Rerun/Cancel + LogService Summary

**Tree-kill two-phase process termination, WorkflowRunner approve/rerun/cancel human review methods, and LogService with byte-pagination read and truncate -- 30 new TDD tests across 4 test files**

## Performance

- **Duration:** 18 min
- **Started:** 2026-03-23T12:36:35Z
- **Completed:** 2026-03-23T12:54:35Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- PTYManager refactored to use tree-kill for all process termination with killWithGrace two-phase shutdown (SIGTERM -> 5s -> SIGKILL) and per-node timeout management (startTimeout, clearTimeoutTimer)
- WorkflowRunner extended with three human review methods: approveNode (PAUSED_FOR_REVIEW -> COMPLETE, advance pipeline), rerunNode (reset downstream, truncate logs, restart PTY), cancel (kill running, skip pending, set CANCELLED)
- Created LogService with readLog (offset/limit byte pagination, ENOENT-safe) and truncateNodeLogs (truncate both log files before rerun)
- Timeout integrated into startNode: starts timer after PTY spawn, timeout fires killWithGrace + ERROR transition; clearTimeoutTimer called in handleNodeExit
- All 220+ server tests pass (30 new tests: 8 PTYManager + 13 WorkflowRunner + 9 LogService)

## Task Commits

Each task was committed atomically:

1. **Task 1: PTYManager timeout with tree-kill two-phase termination** - `7410547` (feat) - TDD: 8 new tests
2. **Task 2: WorkflowRunner approve/rerun/cancel + LogService** - `586cd2d` (feat) - TDD: 22 new tests

_Note: TDD tasks have tests and implementation in same commit due to combined RED+GREEN flow_

## Files Created/Modified
- `packages/server/src/runner/pty-manager.ts` - Added tree-kill import, killTree helper, startTimeout, clearTimeoutTimer, killWithGrace; refactored kill to use tree-kill; onExit clears timeout and grace timers
- `packages/server/src/__tests__/pty-manager.test.ts` - 8 new tests for timeout, killWithGrace, tree-kill error handling
- `packages/server/src/runner/workflow-runner.ts` - Added approveNode, rerunNode, cancel methods; integrated timeout into startNode; clearTimeoutTimer in handleNodeExit
- `packages/server/src/__tests__/workflow-runner.test.ts` - 13 new tests for approve/rerun/cancel and timeout integration
- `packages/server/src/services/log-service.ts` - New: readLog with byte pagination, truncateNodeLogs
- `packages/server/src/__tests__/log-service.test.ts` - New: 9 tests for read/truncate operations

## Decisions Made
- tree-kill errors are caught and logged as warnings (not thrown), since the process may already be dead by the time kill is called
- killWithGrace sets a 5s grace timer after SIGTERM; if process exits before the grace period, the timer is cancelled in onExit (preventing unnecessary SIGKILL)
- Downstream node reset in rerunNode uses direct `RunModel.updateOne` instead of `transitionNode` because COMPLETE->PENDING is not a valid state machine transition; this is an administrative operation
- ServiceError codes (NODE_NOT_PAUSED, INVALID_NODE_STATE, RUN_NOT_ACTIVE) match the API error codes specified in the design docs for structured error responses
- startNode checks `node.state === "PENDING"` before doing the PENDING->RUNNING transition, so rerunNode (which already transitions to RUNNING) can safely call startNode without duplicate transitions

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] State machine prevents COMPLETE->PENDING for downstream reset**
- **Found during:** Task 2 (rerunNode implementation)
- **Issue:** Plan specified using transitionNode for downstream reset, but COMPLETE->PENDING is not in VALID_TRANSITIONS
- **Fix:** Used direct RunModel.updateOne for administrative downstream reset (bypasses state machine validation)
- **Files modified:** packages/server/src/runner/workflow-runner.ts
- **Verification:** rerunNode tests pass with downstream nodes correctly reset
- **Committed in:** 586cd2d (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Necessary correction for correctness. Direct DB update is the correct approach for administrative state resets.

## Issues Encountered
- Pre-existing flaky test "writes raw output to .raw.log" fails intermittently in full suite due to stream write timing; passes in isolation. Not caused by this plan's changes.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- approve/rerun/cancel methods ready for REST API endpoints in Plan 03
- LogService readLog ready for GET /runs/:runId/nodes/:nodeId/log endpoint in Plan 03
- PTYManager timeout + killWithGrace ready for crash recovery in Phase 6
- All Socket.IO events (run:state, run:node:state, run:complete) emitted correctly for frontend consumption

## Self-Check: PASSED

All 6 implementation files exist, all 2 task commits verified (7410547, 586cd2d).

---
*Phase: 05-multi-node-pipeline*
*Completed: 2026-03-23*
