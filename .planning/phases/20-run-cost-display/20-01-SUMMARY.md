---
phase: 20-run-cost-display
plan: 01
subsystem: api
tags: [mongoose, socket-io, typescript, cost-tracking, mongodb-inc]

requires:
  - phase: 16-chat-first-execution
    provides: ChatPtyManager, JsonStreamParser, stream-json execution, ChatCompleteMessage
provides:
  - RunNode costUsd/durationMs fields across shared types, Mongoose schema, and Socket.IO events
  - WorkflowRunner persistNodeCost method with $inc accumulation for follow-up prompts
  - run:node:state event carries costUsd/durationMs for real-time client updates
affects: [20-run-cost-display-plan-02, frontend-cost-display]

tech-stack:
  added: []
  patterns: [$inc for cost accumulation (not $set), fire-and-forget persistNodeCost via void]

key-files:
  created:
    - packages/server/src/__tests__/workflow-runner-cost.test.ts
  modified:
    - packages/shared/src/types/run.ts
    - packages/shared/src/types/events.ts
    - packages/server/src/models/run.model.ts
    - packages/server/src/socket/run-events.ts
    - packages/server/src/runner/node-state-machine.ts
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/services/run-service.ts

key-decisions:
  - "Used $inc for costUsd accumulation (not $set) so follow-up prompts add to total cost"
  - "Used $set for durationMs (last completion's duration, not accumulated) per spec"
  - "persistNodeCost emits run:node:state with accumulated cost after DB persistence for real-time display"
  - "Fire-and-forget (void) for persistNodeCost in onLine callbacks since onLine is synchronous"
  - "findOneAndUpdate with {new:true} to read back accumulated cost in single round-trip"

patterns-established:
  - "$inc for monetary accumulation: costUsd uses $inc to safely accumulate across follow-ups"
  - "Cost emission via existing run:node:state event (no new event type needed)"

requirements-completed: [COST-01, COST-02, COST-03]

duration: 6min
completed: 2026-03-28
---

# Phase 20 Plan 01: Backend Cost Data Foundation Summary

**RunNode costUsd/durationMs fields added across shared types, Mongoose schema, WorkflowRunner persistence with $inc accumulation, and Socket.IO event propagation**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-28T12:59:01Z
- **Completed:** 2026-03-28T13:05:07Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- RunNode shared type and Mongoose schema include costUsd (number, default 0) and durationMs (number, default 0)
- WorkflowRunner persistNodeCost uses $inc for costUsd and $set for durationMs on chat:complete events
- Follow-up prompts accumulate cost correctly via $inc operator
- run:node:state Socket.IO events carry costUsd and durationMs for real-time client display
- TransitionMetadata and emitNodeState extended to support cost fields

## Task Commits

Each task was committed atomically:

1. **Task 1: Add costUsd/durationMs to shared types, Mongoose schema, and Socket.IO event pipeline** - `45d16a6` (feat)
2. **Task 2: Persist cost on chat:complete in WorkflowRunner and emit updated state** - `2706f57` (feat)

## Files Created/Modified
- `packages/shared/src/types/run.ts` - Added costUsd and durationMs to RunNode interface
- `packages/shared/src/types/events.ts` - Added optional costUsd/durationMs to RunNodeStateEvent
- `packages/shared/src/__tests__/types.test.ts` - Updated RunNode fixture with new fields
- `packages/server/src/models/run.model.ts` - Added costUsd/durationMs to runNodeSchema with default 0
- `packages/server/src/socket/run-events.ts` - Extended emitNodeState extra param for cost fields
- `packages/server/src/runner/node-state-machine.ts` - Added costUsd/durationMs to TransitionMetadata and $set logic
- `packages/server/src/runner/workflow-runner.ts` - Added persistNodeCost method, called from startNode and followUpPrompt
- `packages/server/src/__tests__/workflow-runner-cost.test.ts` - 5 tests for cost accumulation, zero-cost, and null safety
- `packages/server/src/services/run-service.ts` - Added costUsd/durationMs defaults to RunNode construction

## Decisions Made
- Used $inc for costUsd accumulation so follow-up prompts add to total (not replace)
- Used $set for durationMs (total elapsed per completion, not accumulated)
- persistNodeCost reads back accumulated cost via findOneAndUpdate({new:true}) in a single round-trip
- Emits cost updates via existing run:node:state event (no new event type needed)
- Fire-and-forget (void) for persistNodeCost since onLine callback is synchronous

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Updated types.test.ts fixture for new RunNode fields**
- **Found during:** Task 1
- **Issue:** Shared types test constructed RunNode without costUsd/durationMs, causing TypeScript compile error
- **Fix:** Added costUsd: 0, durationMs: 0 to the test fixture
- **Files modified:** packages/shared/src/__tests__/types.test.ts
- **Verification:** npx tsc --noEmit compiles cleanly
- **Committed in:** 45d16a6 (Task 1 commit)

**2. [Rule 3 - Blocking] Added costUsd/durationMs defaults to run-service.ts RunNode construction**
- **Found during:** Task 2
- **Issue:** run-service.ts constructs RunNode objects for new runs without the new fields
- **Fix:** Added costUsd: 0, durationMs: 0 to the RunNode map in createRun
- **Files modified:** packages/server/src/services/run-service.ts
- **Verification:** npx tsc --noEmit compiles cleanly
- **Committed in:** 2706f57 (Task 2 commit)

**3. [Rule 3 - Blocking] Fixed workflow-runner.test.ts mocks for persistNodeCost dependencies**
- **Found during:** Task 2
- **Issue:** Existing workflow-runner tests threw unhandled rejection because findOneAndUpdate mock lacked .exec() and emitNodeState was not mocked
- **Fix:** Added default mock return with exec() for findOneAndUpdate, added emitNodeState to socket mock
- **Files modified:** packages/server/src/runner/__tests__/workflow-runner.test.ts
- **Verification:** All 10 workflow-runner tests pass
- **Committed in:** 2706f57 (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (3 blocking)
**Impact on plan:** All auto-fixes necessary for correctness -- TypeScript compile and test suite require matching type definitions and mocks.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all fields are wired with real data flow (chat:complete -> persistNodeCost -> DB -> Socket.IO).

## Next Phase Readiness
- Backend cost data foundation complete
- Plan 02 can build frontend cost display components reading costUsd/durationMs from run:node:state events
- RunNode API responses include costUsd/durationMs for both real-time and historical run views

---
*Phase: 20-run-cost-display*
*Completed: 2026-03-28*
