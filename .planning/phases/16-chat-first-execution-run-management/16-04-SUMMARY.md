---
phase: 16-chat-first-execution-run-management
plan: 04
subsystem: ui
tags: [react, socket.io, chat, stream-json, i18n]

# Dependency graph
requires:
  - phase: 16-01
    provides: ChatStreamMessage and ChatCompleteMessage shared types, emitChatMessage/emitChatComplete server functions
  - phase: 16-02
    provides: WorkflowRunner stream-json parsing, POST /runs/:runId/nodes/:nodeId/prompt endpoint
provides:
  - Rewritten useChat hook consuming structured chat:message and chat:complete events
  - ChatBubble with text, tool_use indicator, and completion status rendering
  - ChatTab as primary execution view with conditional approve/follow-up controls
  - ExecutionPanel without Terminal Tab (chat-only execution UI)
  - sendFollowUpPrompt client API function
affects: [qa-verification, browser-verify]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "CustomEvent dispatch pattern for chat:message/chat:complete (consistent with existing pty:catchup, workspace:change)"
    - "Conditional input bar rendering based on node state (isPaused + isAutoProceed + isComplete)"

key-files:
  created: []
  modified:
    - packages/client/src/hooks/useChat.ts
    - packages/client/src/hooks/useRunSocket.ts
    - packages/client/src/lib/chat-api.ts
    - packages/client/src/components/chat/ChatBubble.tsx
    - packages/client/src/components/chat/ChatBubble.module.css
    - packages/client/src/components/chat/ChatMessageList.tsx
    - packages/client/src/components/chat/ChatTab.tsx
    - packages/client/src/components/chat/ChatInput.tsx
    - packages/client/src/components/execution/ExecutionPanel.tsx
    - packages/client/src/stores/uiStore.ts
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json

key-decisions:
  - "ChatInput accepts optional placeholder prop for context-aware hints (follow-up vs general)"
  - "ChatTab conditionally renders input bar based on node state: isPaused AND NOT isAutoProceed"
  - "Approve button only shown when isComplete is true (after chat:complete event received)"
  - "TerminalTab import removed from ExecutionPanel but file preserved for potential future use"
  - "uiStore activeTab type narrowed from terminal|preview|chat to chat|preview"
  - "Auto-switch effects removed from ExecutionPanel (chat is always shown, no terminal fallback)"

patterns-established:
  - "Structured chat event flow: Socket.IO -> useRunSocket CustomEvent -> useChat state update -> ChatBubble render"
  - "Node-state-aware UI controls: autoProceed determines visibility of input bar and approve button"

requirements-completed: [chat-ui-primary-execution-view, structured-json-stream-parsing, auto-proceed-chat-display, chat-based-node-execution]

# Metrics
duration: 9min
completed: 2026-03-24
---

# Phase 16 Plan 04: Chat-First Execution UI Summary

**Chat-only execution panel with structured JSON stream rendering (text + tool_use bubbles), conditional approve/follow-up for step-by-step nodes, Terminal Tab removed**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-24T17:57:25Z
- **Completed:** 2026-03-24T18:07:15Z
- **Tasks:** 2
- **Files modified:** 16

## Accomplishments
- Rewrote useChat hook to consume structured chat:message (text/tool_use) and chat:complete events instead of raw PTY output
- ChatBubble renders three content types: text with streaming cursor, tool_use with wrench icon and tool name, and completion status with duration
- ExecutionPanel shows Chat and Preview tabs only (Terminal Tab fully removed)
- ChatTab conditionally shows input bar and Approve button based on node state (step-by-step vs auto-proceed)
- sendFollowUpPrompt API function calls POST /runs/:runId/nodes/:nodeId/prompt for follow-up messages
- All tests updated for new interface (useChat, ChatTab, ExecutionPanel, App initial state)

## Task Commits

Each task was committed atomically:

1. **Task 1: Rewrite useChat hook and useRunSocket for structured JSON stream events** - `0f90e33` (feat)
2. **Task 2: ChatTab as primary execution view and ExecutionPanel without Terminal Tab** - `7a283de` (feat)

## Files Created/Modified
- `packages/client/src/hooks/useChat.ts` - Rewritten hook: ChatMessage with contentType, listens for chat:message/chat:complete, sendFollowUpPrompt
- `packages/client/src/hooks/useChat.test.ts` - Updated tests for new event types and isComplete state
- `packages/client/src/hooks/useRunSocket.ts` - Added ChatStreamMessage/ChatCompleteMessage dispatch as CustomEvents
- `packages/client/src/lib/chat-api.ts` - Added sendFollowUpPrompt function for POST /prompt endpoint
- `packages/client/src/components/chat/ChatBubble.tsx` - Three content types: text, tool_use, complete with role-based rendering
- `packages/client/src/components/chat/ChatBubble.module.css` - Added toolUse, toolIndicator, complete, completeError styles
- `packages/client/src/components/chat/ChatMessageList.tsx` - Passes all new ChatBubble props (contentType, toolName, durationMs, etc.)
- `packages/client/src/components/chat/ChatInput.tsx` - Added optional placeholder prop
- `packages/client/src/components/chat/ChatTab.tsx` - Primary execution view with conditional approve/follow-up controls
- `packages/client/src/components/chat/ChatTab.test.tsx` - Updated tests for node-state-aware rendering
- `packages/client/src/components/execution/ExecutionPanel.tsx` - Removed Terminal Tab, ChatTab is only content view
- `packages/client/src/__tests__/ExecutionPanel.test.tsx` - Updated for chat-only tab structure
- `packages/client/src/__tests__/App.test.tsx` - Updated initial activeTab assertion from "terminal" to "chat"
- `packages/client/src/stores/uiStore.ts` - activeTab type narrowed to "chat" | "preview", defaults to "chat"
- `packages/client/src/i18n/en.json` - Added chat.executionComplete, chat.executionError, chat.followUp, chat.promptPlaceholder
- `packages/client/src/i18n/zh-TW.json` - Added corresponding zh-TW translations

## Decisions Made
- ChatInput accepts optional placeholder prop for context-aware hints (follow-up prompt vs general chat)
- ChatTab conditionally renders input bar: only when isPaused AND NOT isAutoProceed (auto-proceed nodes display without controls)
- Approve button only appears when isComplete is true (ensures user sees full response before approving)
- TerminalTab.tsx file preserved in codebase but import removed from ExecutionPanel (cleanup deferred)
- Auto-switch effects between terminal/chat tabs removed (chat is always the primary view now)
- uiStore activeTab type narrowed from "terminal"|"preview"|"chat" to "chat"|"preview"

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed ChatTab referencing removed isReady property**
- **Found during:** Task 1 (useChat rewrite)
- **Issue:** ChatTab.tsx still referenced `isReady` from old useChat interface after rewrite to `isComplete`
- **Fix:** Updated ChatTab to use `isComplete` and removed `!isReady` from disabled check
- **Files modified:** packages/client/src/components/chat/ChatTab.tsx
- **Verification:** TypeScript compiles, no property errors
- **Committed in:** 0f90e33 (Task 1 commit)

**2. [Rule 1 - Bug] Updated tests for new useChat and ChatTab interfaces**
- **Found during:** Task 1 and Task 2
- **Issue:** Test files referenced old `isReady`, `chat:output`, `chat:ready`, `sendChatMessage`, and "terminal" tab
- **Fix:** Rewrote useChat.test.ts, ChatTab.test.tsx, ExecutionPanel.test.tsx, and App.test.tsx assertions
- **Files modified:** 4 test files
- **Verification:** TypeScript compiles for all modified test files
- **Committed in:** 0f90e33 and 7a283de

**3. [Rule 3 - Blocking] Added placeholder prop to ChatInput component**
- **Found during:** Task 2 (ChatTab rewrite)
- **Issue:** ChatInput hardcoded its placeholder text, but ChatTab needs to pass context-aware placeholder (follow-up vs general)
- **Fix:** Added optional `placeholder` prop to ChatInputProps, fallback to default i18n key
- **Files modified:** packages/client/src/components/chat/ChatInput.tsx
- **Verification:** TypeScript compiles, ChatTab passes placeholder correctly
- **Committed in:** 7a283de (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 blocking)
**Impact on plan:** All auto-fixes necessary for correctness. No scope creep.

## Issues Encountered
None - plan executed as written with minor interface adjustments.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Chat-first execution UI is complete: structured chat bubbles, tool-use indicators, follow-up prompts
- Phase 16 all 4 plans complete: shared types, backend integration, run management UI, chat-first frontend
- Ready for QA verification and spec conformance check

## Self-Check: PASSED

All 11 source files verified present. Both commit hashes (0f90e33, 7a283de) found in git log.

---
*Phase: 16-chat-first-execution-run-management*
*Completed: 2026-03-24*
