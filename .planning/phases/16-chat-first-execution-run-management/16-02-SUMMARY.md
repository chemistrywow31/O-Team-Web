---
phase: 16-chat-first-execution-run-management
plan: 02
subsystem: runner
tags: [chatpty, json-stream, workflow-runner, follow-up-prompt, socket.io]

requires:
  - phase: 16-01
    provides: JsonStreamParser, emitChatMessage/emitChatComplete, ChatPtySpawnConfig types
provides:
  - ChatPtyManager with onLine line-buffered JSON parsing
  - WorkflowRunner chat-first execution flow via chatPtyManager.spawnChat
  - followUpPrompt method for PAUSED_FOR_REVIEW follow-up claude -p processes
  - POST /runs/:runId/nodes/:nodeId/prompt endpoint
  - Self-contained timeout handling via timeoutTimers Map
  - Dual-track logging (raw + clean) in startNode
affects: [16-03, 16-04]

tech-stack:
  added: []
  patterns: [line-buffered PTY output parsing, self-contained timeout timers, follow-up prompt via new process spawn]

key-files:
  created:
    - packages/server/src/runner/__tests__/workflow-runner.test.ts
  modified:
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/runner/chat-pty-manager.ts
    - packages/server/src/api/chat.router.ts
    - packages/server/src/__tests__/workflow-runner.test.ts
    - packages/server/src/__tests__/chat.router.test.ts
    - packages/server/src/__tests__/fs-browse-router.test.ts

key-decisions:
  - "Timeout handling moved from PTYManager to WorkflowRunner via private timeoutTimers Map"
  - "Log streams created directly in startNode rather than delegating to ChatPtyManager"
  - "sendChat removed — follow-up prompts always spawn new claude -p processes via followUpPrompt"
  - "Old chat lifecycle (generateChatContext, startChatForNode, handleChatExit) fully removed"
  - "Existing POST /chat endpoint updated to use followUpPrompt instead of sendChat for backward compat"

patterns-established:
  - "onLine callback on ChatPtySpawnConfig for line-buffered parsing alongside batch-flushed onOutput"
  - "followUpPrompt spawns a fresh claude -p process per follow-up (no persistent PTY session)"

requirements-completed: [chat-based-node-execution, auto-proceed-chat-display]

duration: 13min
completed: 2026-03-24
---

# Phase 16 Plan 02: WorkflowRunner Chat-First Integration Summary

**Rewired WorkflowRunner to use ChatPtyManager with JSON stream parsing for all node execution, added follow-up prompt API endpoint**

## Performance

- **Duration:** 13 min
- **Started:** 2026-03-24T17:40:58Z
- **Completed:** 2026-03-24T17:54:09Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- All node execution now routes through ChatPtyManager with line-buffered JSON parsing via onLine callback
- stdout lines parsed by JsonStreamParser emit structured chat:message and chat:complete Socket.IO events
- Follow-up prompts for PAUSED_FOR_REVIEW nodes spawn new claude -p processes via dedicated API endpoint
- PTYManager completely removed from workflow-runner.ts; timeout handling is self-contained
- 10 new unit tests + 30 existing tests updated to match chat-first execution model

## Task Commits

Each task was committed atomically:

1. **Task 1: Rewire startNode to use ChatPtyManager with JSON stream parsing** - `bd9d5b7` (feat) TDD: RED->GREEN with 10 tests
2. **Task 2: Follow-up prompt API endpoint and chat router update** - `f633a94` (feat)

## Files Created/Modified
- `packages/server/src/runner/workflow-runner.ts` - Complete rewrite: ChatPtyManager-based execution, followUpPrompt, self-contained timeout
- `packages/server/src/runner/chat-pty-manager.ts` - Added onLine callback + lineBuffer to ChatPtySession/ChatPtySpawnConfig
- `packages/server/src/api/chat.router.ts` - New POST prompt endpoint, updated existing chat endpoint to use followUpPrompt
- `packages/server/src/runner/__tests__/workflow-runner.test.ts` - 10 new tests for chat-first WorkflowRunner
- `packages/server/src/__tests__/workflow-runner.test.ts` - Updated 30 existing tests for ChatPtyManager-based flow
- `packages/server/src/__tests__/chat.router.test.ts` - Updated mock from sendChat to followUpPrompt
- `packages/server/src/__tests__/fs-browse-router.test.ts` - Updated mock from sendChat to followUpPrompt

## Decisions Made
- **Timeout in WorkflowRunner**: Moved timeout handling from PTYManager.startTimeout/clearTimeoutTimer to a private `timeoutTimers` Map on WorkflowRunner. This keeps timeout logic co-located with the execution flow and avoids coupling ChatPtyManager to timeout semantics.
- **Log streams in startNode**: Rather than adding log stream support to ChatPtyManager (which was intentionally designed without log streams), log streams are created directly in startNode's onOutput callback. This preserves ChatPtyManager's lightweight design.
- **sendChat removed entirely**: The old stdin-write approach is replaced by followUpPrompt which spawns a new process. This matches the chat-first design where each interaction is a separate claude -p invocation.
- **Existing chat endpoint backward compat**: The POST /chat endpoint now calls followUpPrompt instead of sendChat, maintaining backward compatibility for the frontend chat input.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated existing test files referencing removed sendChat method**
- **Found during:** Task 1
- **Issue:** Removing sendChat from WorkflowRunner broke existing test mocks in chat.router.test.ts, fs-browse-router.test.ts, and the old workflow-runner.test.ts
- **Fix:** Updated all mock definitions and assertions to use followUpPrompt instead of sendChat
- **Files modified:** chat.router.test.ts, fs-browse-router.test.ts, workflow-runner.test.ts (old)
- **Verification:** All 51 tests pass across 3 test files
- **Committed in:** bd9d5b7 (Task 1 commit)

**2. [Rule 1 - Bug] Updated old workflow-runner.test.ts for ChatPtyManager-based execution**
- **Found during:** Task 1
- **Issue:** 22 existing tests referenced ptyManager.spawn, ptyManager.startTimeout, ptyManager.clearTimeoutTimer, generateChatContext, cleanupChatContext — all removed from WorkflowRunner
- **Fix:** Replaced all ptyManager references with chatPtyManager, removed chat lifecycle tests that tested removed methods, updated timeout tests
- **Files modified:** packages/server/src/__tests__/workflow-runner.test.ts
- **Verification:** All 30 existing tests pass
- **Committed in:** bd9d5b7 (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs from removing old API surface)
**Impact on plan:** All auto-fixes were necessary to maintain test suite integrity after removing old methods. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Backend chat-first execution flow is complete and tested
- Frontend plans (16-03 for run management UI, 16-04 for chat execution UI) can now build on these APIs
- POST /runs/:runId/nodes/:nodeId/prompt endpoint ready for frontend integration
- chat:message and chat:complete Socket.IO events flowing from all node execution

## Self-Check: PASSED

- All created/modified files verified on disk
- Both task commits (bd9d5b7, f633a94) verified in git log
- 10 new tests + 30 updated tests + 11 chat router tests = 51 tests all passing
- TypeScript compiles without errors (only pre-existing test type issues remain)

---
*Phase: 16-chat-first-execution-run-management*
*Completed: 2026-03-24*
