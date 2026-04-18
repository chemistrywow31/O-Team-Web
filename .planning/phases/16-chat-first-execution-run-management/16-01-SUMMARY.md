---
phase: 16-chat-first-execution-run-management
plan: 01
subsystem: api, runner, shared
tags: [stream-json, socket-io, json-parser, delete-endpoint, chat-types]

# Dependency graph
requires:
  - phase: 14-pipeline-auto-config
    provides: command-assembler module, context-relay pattern
provides:
  - ChatStreamMessage and ChatCompleteMessage shared types
  - JsonStreamParser module for claude stream-json stdout parsing
  - assembleCommand with --output-format stream-json --verbose for all execution
  - emitChatMessage and emitChatComplete Socket.IO emit helpers
  - DELETE /runs/:runId endpoint with terminal state validation
  - Concurrent run support (no 409 guard)
affects: [16-02-PLAN, 16-03-PLAN, 16-04-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [stream-json parsing, chat event emission, terminal-state-only deletion]

key-files:
  created:
    - packages/server/src/runner/json-stream-parser.ts
    - packages/server/src/runner/__tests__/json-stream-parser.test.ts
    - packages/server/src/runner/__tests__/command-assembler.test.ts
  modified:
    - packages/shared/src/types/events.ts
    - packages/shared/src/index.ts
    - packages/server/src/runner/command-assembler.ts
    - packages/server/src/socket/run-events.ts
    - packages/server/src/services/run-service.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/__tests__/runs.router.test.ts
    - packages/server/src/__tests__/command-assembler.test.ts

key-decisions:
  - "All execution uses claude -p --output-format stream-json --verbose (D1 implementation)"
  - "assembleCommand(false) no longer returns bare 'claude' — both modes produce stream-json command"
  - "deleteRun uses dynamic import for fs/promises rm to avoid unused import overhead"
  - "Updated existing 409 WORKFLOW_ALREADY_RUNNING test to verify concurrent runs succeed with 201"

patterns-established:
  - "JsonStreamParser.parseLine static method for line-by-line stdout parsing"
  - "isComplete type guard for ChatCompleteMessage discrimination"
  - "emitChatMessage/emitChatComplete Socket.IO helpers following existing emit pattern"

requirements-completed: [structured-json-stream-parsing, chat-based-node-execution, delete-run-from-history, allow-concurrent-runs]

# Metrics
duration: 7min
completed: 2026-03-25
---

# Phase 16 Plan 01: Backend Chat Foundation Summary

**JSON stream parser, shared chat event types, stream-json command assembly, DELETE endpoint, and Socket.IO chat emitters for structured claude CLI output**

## Performance

- **Duration:** 7 min
- **Started:** 2026-03-24T17:30:34Z
- **Completed:** 2026-03-24T17:37:34Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Created JsonStreamParser module that converts claude stream-json stdout lines into typed ChatStreamMessage and ChatCompleteMessage objects
- Updated assembleCommand to always produce `claude -p ... --output-format stream-json --verbose` for all execution modes (implementing design decision D1)
- Added DELETE /runs/:runId endpoint with terminal-state validation, MongoDB document removal, and workspace directory cleanup
- Verified concurrent run creation succeeds (no 409 guard), updated existing test to reflect new behavior

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared types, json-stream-parser module, command-assembler update, and Socket.IO emitters** - `a59b998` (feat)
2. **Task 2: DELETE /runs/:runId endpoint and concurrent run verification** - `9363ba3` (feat)

## Files Created/Modified
- `packages/shared/src/types/events.ts` - Added ChatStreamMessage and ChatCompleteMessage interfaces
- `packages/shared/src/index.ts` - Re-exported new chat event types
- `packages/server/src/runner/json-stream-parser.ts` - New module: parses claude stream-json stdout into typed events
- `packages/server/src/runner/command-assembler.ts` - Updated to always use --output-format stream-json --verbose
- `packages/server/src/socket/run-events.ts` - Added emitChatMessage and emitChatComplete helpers
- `packages/server/src/services/run-service.ts` - Added deleteRun static method with terminal state validation
- `packages/server/src/api/runs.router.ts` - Added DELETE /:runId route
- `packages/server/src/runner/__tests__/json-stream-parser.test.ts` - 12 tests for parser and type guard
- `packages/server/src/runner/__tests__/command-assembler.test.ts` - 9 tests for updated command assembly
- `packages/server/src/__tests__/command-assembler.test.ts` - Updated existing tests for stream-json behavior
- `packages/server/src/__tests__/runs.router.test.ts` - Added 3 DELETE tests, updated concurrent run test

## Decisions Made
- assembleCommand(false) no longer returns bare "claude" -- both autoProceed modes now produce the same stream-json command shape, per design decision D1
- Dynamic import for fs/promises rm in deleteRun avoids pulling in fs module when not deleting
- Updated the existing 409 test rather than removing it, to explicitly verify concurrent run creation succeeds

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated existing command-assembler tests for new behavior**
- **Found during:** Task 1
- **Issue:** Existing test at packages/server/src/__tests__/command-assembler.test.ts expected assembleCommand(false) to return bare "claude", but D1 changes all execution to stream-json
- **Fix:** Updated test to expect stream-json flags for both autoProceed=true and autoProceed=false
- **Files modified:** packages/server/src/__tests__/command-assembler.test.ts
- **Verification:** All tests pass
- **Committed in:** a59b998 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Necessary update to keep existing tests in sync with D1 design decision. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All shared types, parser, emitters, and endpoints ready for downstream plans
- Plan 02 can integrate JsonStreamParser into WorkflowRunner
- Plan 03 can build chat UI consuming chat:message and chat:complete events
- Plan 04 can add Cancel/Delete buttons in RunDetailPanel using the DELETE endpoint

## Self-Check: PASSED

All 11 files verified present. Both task commits (a59b998, 9363ba3) confirmed in git log. 61 tests passing across 4 test files.

---
*Phase: 16-chat-first-execution-run-management*
*Completed: 2026-03-25*
