---
phase: 08-chat-mode
plan: 01
subsystem: api
tags: [chat, pty, socket.io, node-pty, context-generator]

# Dependency graph
requires:
  - phase: 04-single-node-execution
    provides: PTYManager patterns, node-pty mocking conventions
  - phase: 05-multi-node-pipeline
    provides: Socket.IO run-events helpers, tree-kill patterns
provides:
  - ChatMessageRequest, ChatMessageResponse, ChatReadyEvent shared types
  - ChatContextGenerator service (generateChatContext, cleanupChatContext)
  - ChatPtyManager class with spawn/write/kill lifecycle
  - emitChatOutput and emitChatReady Socket.IO helpers
affects: [08-02-lifecycle-api, 08-03-frontend-chat]

# Tech tracking
tech-stack:
  added: []
  patterns: [chat-pty-manager-separate-from-pty-manager, context-file-injection, source-discriminated-pty-events]

key-files:
  created:
    - packages/server/src/services/chat-context-generator.ts
    - packages/server/src/services/chat-context-generator.test.ts
    - packages/server/src/runner/chat-pty-manager.ts
    - packages/server/src/runner/chat-pty-manager.test.ts
  modified:
    - packages/shared/src/types/api.ts
    - packages/shared/src/types/events.ts
    - packages/shared/src/index.ts
    - packages/server/src/socket/run-events.ts

key-decisions:
  - "ChatPtyManager is intentionally separate from PTYManager (no inheritance) because chat PTY has no log streams, no timeout timer, and different lifecycle"
  - "Tree depth 3 means 3 levels of directory recursion (files at nesting depths 0-3 visible, deeper shows ...)"
  - "Chat context files (.chat-context-*.md) are filtered from workspace tree listing to avoid self-referencing clutter"

patterns-established:
  - "source discriminator on PtyOutputEvent: 'pty' for execution, 'chat' for chat sessions"
  - "Context file injection pattern: generate temp .md file in workspace, pass to spawned CLI"

requirements-completed: [CHAT-01, CHAT-02, CHAT-03]

# Metrics
duration: 11min
completed: 2026-03-24
---

# Phase 08 Plan 01: Chat Mode Backend Foundation Summary

**Shared chat types (ChatMessageRequest/Response, ChatReadyEvent), ChatContextGenerator with log truncation and 3-level dir tree, and ChatPtyManager with 80ms batch flush and SIGTERM/SIGKILL grace**

## Performance

- **Duration:** 11 min
- **Started:** 2026-03-24T01:07:28Z
- **Completed:** 2026-03-24T01:18:44Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Shared types for chat API and events exported from @o-team/shared
- ChatContextGenerator creates .chat-context-{nodeId}.md with node info, last 5000 chars of clean.log, and 3-level workspace directory tree
- ChatPtyManager spawns/writes/kills independent chat PTY sessions with 80ms batch flush
- emitChatOutput and emitChatReady Socket.IO helpers for chat-specific event routing
- 22 new tests all passing, zero regressions on existing PTYManager tests

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared types + ChatContextGenerator** - `467fdbc` (test: RED) -> `ba4022c` (feat: GREEN)
2. **Task 2: ChatPtyManager + emitChatOutput** - `e640338` (test: RED) -> `cdd258d` (feat: GREEN)

_TDD tasks have RED (test) and GREEN (feat) commits._

## Files Created/Modified
- `packages/shared/src/types/api.ts` - Added ChatMessageRequest, ChatMessageResponse interfaces
- `packages/shared/src/types/events.ts` - Added ChatReadyEvent interface
- `packages/shared/src/index.ts` - Re-exported new chat types
- `packages/server/src/services/chat-context-generator.ts` - generateChatContext + cleanupChatContext
- `packages/server/src/services/chat-context-generator.test.ts` - 11 tests for context generation
- `packages/server/src/runner/chat-pty-manager.ts` - ChatPtyManager class + chatPtyManager singleton
- `packages/server/src/runner/chat-pty-manager.test.ts` - 11 tests for chat PTY management
- `packages/server/src/socket/run-events.ts` - Added emitChatOutput and emitChatReady helpers

## Decisions Made
- ChatPtyManager is intentionally a separate class from PTYManager (no inheritance/extension) because chat PTY has no log streams, no timeout timer, and a fundamentally different lifecycle
- Tree depth parameter means "recurse into N levels of directories" with files at all those levels visible; deeper levels show "..."
- Chat context files (.chat-context-*.md) are filtered from the workspace directory tree to avoid self-referencing noise
- source discriminator on PtyOutputEvent ('pty' vs 'chat') enables frontend to route events to different renderers

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed off-by-one in directory tree depth calculation**
- **Found during:** Task 1 (ChatContextGenerator GREEN phase)
- **Issue:** Initial implementation used `currentDepth + 1 < maxDepth` which showed only 2 levels of directory contents instead of 3
- **Fix:** Changed to `currentDepth + 1 <= maxDepth` to correctly recurse 3 levels deep
- **Files modified:** packages/server/src/services/chat-context-generator.ts
- **Verification:** Tree depth test now passes, showing files at level 3 while truncating level 4
- **Committed in:** ba4022c (part of Task 1 GREEN commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Minor off-by-one in depth comparison, caught by tests.

## Issues Encountered
None - plan executed smoothly with TDD catching the off-by-one bug immediately.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Shared types ready for Plan 02 (lifecycle/API) to consume
- ChatContextGenerator ready for WorkflowRunner integration (Plan 02 will call generateChatContext on PAUSED_FOR_REVIEW)
- ChatPtyManager ready for chat REST API route (Plan 02 will expose POST /runs/:runId/nodes/:nodeId/chat)
- emitChatOutput ready for Plan 03 (frontend) to receive via Socket.IO

## Self-Check: PASSED

All 9 files verified present. All 4 commit hashes verified in git log.

---
*Phase: 08-chat-mode*
*Completed: 2026-03-24*
