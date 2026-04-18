---
phase: 04-single-node-execution
plan: 02
subsystem: runner
tags: [node-pty, socket-io, pty-manager, workflow-runner, state-machine, strip-ansi, tdd]

# Dependency graph
requires:
  - phase: 01-project-foundation
    provides: Monorepo structure, shared types (Run, RunNode), Mongoose RunModel, Express server skeleton, Socket.IO setup
  - phase: 04-single-node-execution
    provides: RunService with createRun/getRunById, Runs REST API, extended RunNode types
provides:
  - PTYManager class with spawn (node-pty, 80ms batch, dual-track logging), kill, getSession
  - WorkflowRunner class with start(runId) single-node state machine
  - Socket.IO event helpers: emitRunState, emitNodeState, emitPtyOutput
  - POST /runs triggers WorkflowRunner.start() fire-and-forget
affects: [04-03-frontend-runs, 04-04-execution-ui, 05-multi-node-flow, 06-crash-recovery]

# Tech tracking
tech-stack:
  added: [strip-ansi 7.x, tree-kill 1.x]
  patterns: [pty-80ms-batch-flush, dual-track-logging, fire-and-forget-runner, async-strip-ansi-guard]

key-files:
  created:
    - packages/server/src/runner/pty-manager.ts
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/socket/run-events.ts
    - packages/server/src/__tests__/pty-manager.test.ts
    - packages/server/src/__tests__/workflow-runner.test.ts
  modified:
    - packages/server/src/api/runs.router.ts
    - packages/server/package.json

key-decisions:
  - "Mocked node-pty in tests (sandbox environment prevents real PTY spawn via posix_spawnp)"
  - "Added closed flag to PTYSession to guard against strip-ansi async write-after-end"
  - "WorkflowRunner.handleNodeExit called via void (fire-and-forget) from PTY onExit callback"
  - "POST /runs triggers workflowRunner.start() fire-and-forget, returning 201 immediately"

patterns-established:
  - "PTYManager: node-pty mock pattern for test environments without terminal access"
  - "Socket.IO room naming: run:{runId} for state events, run:{runId}:node:{nodeId} for PTY output"
  - "vi.waitFor() pattern for testing fire-and-forget async callbacks"

requirements-completed: [EXEC-02, EXEC-03]

# Metrics
duration: 17min
completed: 2026-03-23
---

# Phase 4 Plan 02: Execution Engine (PTYManager + WorkflowRunner) Summary

**PTYManager with node-pty spawn (80ms batch flush, dual-track logging), WorkflowRunner single-node state machine (COMPLETE/PAUSED_FOR_REVIEW/ERROR transitions), and Socket.IO event emission helpers -- 22 TDD tests**

## Performance

- **Duration:** 17 min
- **Started:** 2026-03-23T11:22:49Z
- **Completed:** 2026-03-23T11:40:30Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Created PTYManager: spawns node-pty with xterm-256color/cols 220/rows 50, 80ms batch output flush, dual-track logging (.raw.log preserves ANSI, .clean.log strips via strip-ansi), clean resource cleanup on exit
- Created WorkflowRunner: start(runId) loads Run, transitions node to RUNNING, spawns PTY, handles exit code (0+autoProceed=COMPLETE, 0+!autoProceed=PAUSED_FOR_REVIEW, nonzero=ERROR), updates DB and emits Socket.IO events
- Created Socket.IO helpers (emitRunState, emitNodeState, emitPtyOutput) emitting to correct room namespaces
- Wired POST /runs to trigger workflowRunner.start() fire-and-forget for background execution
- All 163 server tests pass with zero regressions

## Task Commits

Each task was committed atomically:

1. **Task 1: PTYManager + Socket.IO event helpers with TDD** - `ded3f5a` (feat)
2. **Task 2: WorkflowRunner single-node state machine with TDD** - `db6e431` (feat)

_Note: TDD tasks have tests and implementation in same commit due to combined RED+GREEN flow_

## Files Created/Modified
- `packages/server/src/runner/pty-manager.ts` - PTYManager class: spawn, kill, getSession, 80ms batch, dual-log
- `packages/server/src/runner/workflow-runner.ts` - WorkflowRunner class: start, startNode, handleNodeExit state machine
- `packages/server/src/socket/run-events.ts` - emitRunState, emitNodeState, emitPtyOutput helpers
- `packages/server/src/__tests__/pty-manager.test.ts` - 12 tests: spawn config, batching, logging, cleanup, Socket.IO events
- `packages/server/src/__tests__/workflow-runner.test.ts` - 10 tests: start flow, all exit code paths, DB updates, error handling
- `packages/server/src/api/runs.router.ts` - Added workflowRunner.start() fire-and-forget to POST /runs
- `packages/server/package.json` - Added strip-ansi and tree-kill dependencies

## Decisions Made
- Mocked node-pty in tests because the sandbox environment prevents real PTY spawning (posix_spawnp fails without terminal device access). Tests verify spawn arguments, callback wiring, and state transitions.
- Added `closed` boolean flag to PTYSession to guard against strip-ansi's async Promise resolving after stream.end() is called (prevents ERR_STREAM_WRITE_AFTER_END)
- WorkflowRunner.handleNodeExit is called via `void this.handleNodeExit()` (fire-and-forget) from PTY onExit callback, matching the async-safe pattern
- POST /runs uses `void workflowRunner.start().catch()` pattern to return 201 immediately while runner executes in background
- Used `vi.waitFor()` in tests to handle fire-and-forget async callbacks (waiting for mock calls to appear)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed missing strip-ansi and tree-kill dependencies**
- **Found during:** Task 1
- **Issue:** strip-ansi and tree-kill were not in server package.json despite being listed in tech stack
- **Fix:** Ran `npm install strip-ansi tree-kill --workspace=packages/server --save`
- **Files modified:** packages/server/package.json, package-lock.json
- **Verification:** Tests import and use strip-ansi successfully
- **Committed in:** ded3f5a (Task 1 commit)

**2. [Rule 1 - Bug] Added write-after-end guard for async strip-ansi**
- **Found during:** Task 1
- **Issue:** strip-ansi's async import could resolve its Promise and write to cleanLogStream after the stream was already ended (on PTY exit), causing ERR_STREAM_WRITE_AFTER_END
- **Fix:** Added `closed` boolean flag to PTYSession, checked before writing to cleanLogStream
- **Files modified:** packages/server/src/runner/pty-manager.ts
- **Verification:** Tests pass with zero unhandled errors
- **Committed in:** ded3f5a (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both fixes essential for correctness. No scope creep.

## Issues Encountered
- node-pty's `posix_spawnp` fails in sandboxed test environments without terminal device access. Resolved by mocking node-pty in tests and verifying spawn arguments/callbacks rather than running actual processes.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Execution engine complete: PTYManager spawns processes, WorkflowRunner manages single-node lifecycle
- Ready for Plan 03 (frontend run integration) and Plan 04 (execution mode UI)
- Phase 5 extension point: WorkflowRunner.handleNodeExit has TODO comment for multi-node advancement
- Socket.IO event helpers ready for frontend consumption (emitRunState, emitNodeState, emitPtyOutput)

---
*Phase: 04-single-node-execution*
*Completed: 2026-03-23*
