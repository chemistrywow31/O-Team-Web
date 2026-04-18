---
phase: 16-chat-first-execution-run-management
verified: 2026-03-25T02:15:00Z
status: gaps_found
score: 7/8 must-haves verified
re_verification: false
gaps:
  - truth: "RunListItem displays start time"
    status: failed
    reason: "The run-list-item-detail spec requires each RunListItem to display start time, but the component only shows duration and node progress — start time is absent"
    artifacts:
      - path: "packages/client/src/components/runs/RunListItem.tsx"
        issue: "No startedAt display — only formatDuration and nodeProgress are rendered"
    missing:
      - "Add start time display (formatted run.startedAt) to RunListItem's right section"
  - truth: "chat:complete payload matches spec field contract (stopReason)"
    status: partial
    reason: "The spec defines the chat:complete payload as {runId, nodeId, result, durationMs, stopReason} but the implementation emits {runId, nodeId, result, durationMs, costUsd, isError, numTurns} — stopReason field is absent, replaced by isError boolean"
    artifacts:
      - path: "packages/server/src/runner/json-stream-parser.ts"
        issue: "ChatCompleteMessage omits stopReason; uses isError instead"
      - path: "packages/shared/src/types/events.ts"
        issue: "ChatCompleteMessage interface has no stopReason field"
    missing:
      - "Either add stopReason to ChatCompleteMessage (mapping claude result type) OR update the spec scenario to reflect the actual field names — the semantic intent is covered but the contract diverges"
---

# Phase 16: Chat-First Execution Run Management Verification Report

**Phase Goal:** Replace terminal-based execution with chat UI using claude -p stream-json, add run cancel/delete to history page
**Verified:** 2026-03-25T02:15:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | JSON stream parser converts claude stream-json stdout lines into structured ChatStreamMessage and ChatCompleteMessage objects | VERIFIED | `packages/server/src/runner/json-stream-parser.ts` exists, `JsonStreamParser.parseLine` handles assistant text, tool_use, result types; 12 tests all pass |
| 2 | assembleCommand always produces `claude -p "..." --output-format stream-json --verbose` | VERIFIED | `packages/server/src/runner/command-assembler.ts` line 44: both autoProceed branches return this template; 9 tests pass |
| 3 | Socket.IO emitChatMessage and emitChatComplete helpers exist and emit to correct rooms | VERIFIED | `packages/server/src/socket/run-events.ts` lines 130–146: both functions emit to `run:${runId}:node:${nodeId}` room |
| 4 | WorkflowRunner.startNode uses ChatPtyManager with JSON stream parsing (no PTYManager) | VERIFIED | `workflow-runner.ts` line 402: `chatPtyManager.spawnChat` called with `onLine` callback that calls `JsonStreamParser.parseLine`; PTYManager not imported |
| 5 | DELETE /runs/:runId removes run document and workspace for terminal-state runs | VERIFIED | `runs.router.ts` line 218: DELETE route calls `RunService.deleteRun`; run-service validates terminal state, calls `deleteOne` and `rm -rf`; 3 router tests pass |
| 6 | Concurrent run creation succeeds without 409 error | VERIFIED | `run-service.ts` line 148: comment confirms guard removed; tests verify 201 response for concurrent create |
| 7 | ExecutionPanel shows chat interface as the only execution view (no Terminal Tab) | VERIFIED | `ExecutionPanel.tsx` has no TerminalTab import; only "tab-chat" and "tab-preview" buttons; `uiStore.ts` activeTab typed as `"chat" \| "preview"` defaulting to "chat" |
| 8 | RunListItem displays start time per spec requirement | FAILED | `RunListItem.tsx` renders only `formatDuration` and `nodeProgress` — no `startedAt` display. Spec (run-management/spec.md scenario) requires "start time" in each list item |

**Score:** 7/8 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/server/src/runner/json-stream-parser.ts` | JSON stream parser module | VERIFIED | Exports `JsonStreamParser`, `isComplete`; substantive implementation; imported by workflow-runner.ts |
| `packages/server/src/runner/command-assembler.ts` | Updated with stream-json flags | VERIFIED | Exports `assembleCommand`, `PROMPT_SUFFIX`; both autoProceed paths produce stream-json command |
| `packages/shared/src/types/events.ts` | ChatStreamMessage and ChatCompleteMessage types | VERIFIED | Both interfaces present at lines 48–66 |
| `packages/server/src/socket/run-events.ts` | emitChatMessage and emitChatComplete helpers | VERIFIED | Both functions export correctly and emit to node-level rooms |
| `packages/server/src/runner/workflow-runner.ts` | Chat-first execution flow via ChatPtyManager | VERIFIED | Uses `chatPtyManager.spawnChat` exclusively; imports `JsonStreamParser`; `followUpPrompt` method present |
| `packages/server/src/runner/chat-pty-manager.ts` | onLine line-buffering for JSON parsing | VERIFIED | `lineBuffer` field on session; `onLine` callback in `ChatPtySpawnConfig`; flush on exit |
| `packages/server/src/api/chat.router.ts` | Follow-up prompt endpoint | VERIFIED | `POST /:runId/nodes/:nodeId/prompt` at line 105; delegates to `workflowRunner.followUpPrompt` |
| `packages/client/src/lib/runs-api.ts` | deleteRun API function | VERIFIED | `deleteRun` function at line 115; calls `apiDelete(/runs/${runId})` |
| `packages/client/src/stores/runStore.ts` | deleteRun and cancelHistoryRun store actions | VERIFIED | Both actions present at lines 188, 206; update historyRuns and clear selection |
| `packages/client/src/components/runs/RunDetailPanel.tsx` | Cancel and Delete buttons | VERIFIED | Conditional rendering: `isActive` shows cancel btn, `isTerminal` shows delete btn; confirmation dialogs and toast |
| `packages/client/src/components/runs/RunListItem.tsx` | Node progress display | VERIFIED | `completedNodes` + `totalNodes` computation; `runs.nodeProgress` i18n key displayed |
| `packages/client/src/hooks/useChat.ts` | Rewritten for structured JSON stream events | VERIFIED | Listens for `chat:message`/`chat:complete` CustomEvents; `isComplete` state; `sendFollowUpPrompt` |
| `packages/client/src/components/chat/ChatBubble.tsx` | Tool_use indicator support | VERIFIED | Three content type branches: text, tool_use (wrench icon + name), complete (duration) |
| `packages/client/src/components/execution/ExecutionPanel.tsx` | Chat-only panel without Terminal Tab | VERIFIED | No TerminalTab import or reference; only chat and preview tabs |
| `packages/client/src/components/chat/ChatTab.tsx` | Primary execution view with follow-up | VERIFIED | `showInput`/`showApprove` conditional on `isPaused && !isAutoProceed`; approve button wired |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `json-stream-parser.ts` | `packages/shared/src/types/events.ts` | imports ChatStreamMessage, ChatCompleteMessage | WIRED | Line 1: `import type { ChatStreamMessage, ChatCompleteMessage } from "@o-team/shared"` |
| `run-events.ts` | `packages/shared/src/types/events.ts` | imports event types for emit helpers | WIRED | Line 1: imports `ChatStreamMessage, ChatCompleteMessage` |
| `workflow-runner.ts` | `json-stream-parser.ts` | JsonStreamParser.parseLine in onLine callback | WIRED | Line 7: import; line 418: `JsonStreamParser.parseLine(line, run.runId, node.id)` in `onLine` |
| `workflow-runner.ts` | `run-events.ts` | emitChatMessage and emitChatComplete calls | WIRED | Line 10: import; lines 422, 425: called in onLine handler |
| `workflow-runner.ts` | `chat-pty-manager.ts` | chatPtyManager.spawnChat in startNode | WIRED | Line 5: import; line 402: `chatPtyManager.spawnChat({...})` |
| `useRunSocket.ts` | `packages/shared/src/types/events.ts` | dispatches chat:message and chat:complete as CustomEvents | WIRED | Lines 10–11: imports; lines 80–84: `window.dispatchEvent` for both events |
| `useChat.ts` | `packages/shared/src/types/events.ts` | listens for ChatStreamMessage and ChatCompleteMessage via CustomEvents | WIRED | Lines 2–3: imports; lines 49, 107: typed usage in event handlers |
| `ChatTab.tsx` | `chat-api.ts` | calls sendFollowUpPrompt via useChat.sendMessage | WIRED | `useChat` hook's `sendMessage` calls `sendFollowUpPrompt`; `ChatTab` calls `handleSend` -> `sendMessage` |
| `ExecutionPanel.tsx` | `ChatTab.tsx` | renders ChatTab as the only content view | WIRED | Line 11: import; line 125: `{activeTab === "chat" && selectedNodeId && <ChatTab .../>}` |
| `RunDetailPanel.tsx` | `runStore.ts` | useRunStore deleteRun and cancelHistoryRun actions | WIRED | Lines 41, 51: `useRunStore.getState().cancelHistoryRun` / `deleteRun` |
| `runStore.ts` | `runs-api.ts` | calls deleteRun and cancelRun API functions | WIRED | Line 10: `deleteRun as apiDeleteRun`; lines 188, 206: invoked in store actions |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| `chat-based-node-execution` | 16-01, 16-02, 16-04 | Node spawns `claude -p --output-format stream-json --verbose` | SATISFIED | `assembleCommand` always produces stream-json; `startNode` uses `chatPtyManager.spawnChat`; no PTYManager in execution path |
| `structured-json-stream-parsing` | 16-01, 16-04 | Backend parses each stdout line as JSON, emits typed Socket.IO events | SATISFIED | `JsonStreamParser.parseLine` handles all types; `onLine` in startNode wired to emit helpers; `useRunSocket` + `useChat` consume events |
| `chat-ui-primary-execution-view` | 16-04 | ExecutionPanel shows chat as the only execution view | SATISFIED | Terminal Tab removed from ExecutionPanel; only chat and preview tabs; `uiStore` defaults to "chat" |
| `auto-proceed-chat-display` | 16-02, 16-04 | Auto-proceed nodes display results and auto-advance | SATISFIED | `handleNodeExit` line 516: autoProceed=true -> COMPLETE + `advanceToNextNode`; ChatTab shows no input bar for auto-proceed nodes |
| `cancel-run-from-history` | 16-03 | RunDetailPanel Cancel button for RUNNING/PAUSED | SATISFIED | `RunDetailPanel.tsx` shows cancel btn when `isActive`; calls `cancelHistoryRun`; toast feedback |
| `delete-run-from-history` | 16-01, 16-03 | DELETE endpoint + RunDetailPanel Delete button for terminal states | SATISFIED | Backend: `DELETE /runs/:runId` with terminal state validation; Frontend: delete btn when `isTerminal`; confirmation dialog; removes from list |
| `run-list-item-detail` | 16-03 | RunListItem shows workflow name, state icon, start time, duration, node progress | PARTIAL | Shows: workflow name, state icon (RunStatusIcon), duration, node progress. Missing: start time (startedAt not rendered in RunListItem) |
| `allow-concurrent-runs` | 16-01 | No 409 WORKFLOW_ALREADY_RUNNING guard | SATISFIED | `run-service.ts` line 148: comment confirms removal; test verifies 201 on concurrent create |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `packages/server/src/__tests__/run-service.test.ts` | 295, 324, 342, 360 | Pre-existing TS error: `edges` type mismatch in test fixture | Info | Pre-existing from Phase 14, not introduced by Phase 16 |
| `packages/server/src/__tests__/workflow-runner.test.ts` | 779 | Pre-existing TS error: Model cast to Record type | Info | Pre-existing from Phase 14, not introduced by Phase 16 |
| `packages/client/src/components/execution/TerminalTab.tsx` | — | Orphaned file — no imports reference it | Warning | Noted in Plan 04 decisions as intentionally deferred; no functional impact |
| `packages/client/src/hooks/useRunSocket.ts` | 76 | Stale comment: "source=pty events are already handled by TerminalTab's direct socket listener" — TerminalTab no longer used | Info | Comment is misleading post-Phase-16 but no functional impact |

### Human Verification Required

#### 1. Chat streaming renders in real-time

**Test:** Start a run with a step-by-step node. Observe the ExecutionPanel during execution.
**Expected:** Chat bubbles for text content appear incrementally as the model streams output. Tool-use indicators (wrench icon + tool name) appear when the model invokes tools. On completion, a "Execution complete" bubble appears with duration.
**Why human:** Streaming timing and real-time rendering cannot be verified by static analysis.

#### 2. Follow-up prompt spawns a new response

**Test:** After a step-by-step node completes (PAUSED_FOR_REVIEW), type a follow-up prompt in the input bar and press Enter.
**Expected:** A new user bubble appears, followed by a new streaming response from the model. The Approve button disappears while the follow-up is processing, then reappears.
**Why human:** Round-trip prompt spawning and socket event ordering requires runtime verification.

#### 3. Auto-proceed node auto-advances

**Test:** Create a workflow with two nodes in full-auto mode. Start the run.
**Expected:** First node executes, shows streaming chat response, then automatically completes and advances to the second node without any user action.
**Why human:** Multi-node auto-advance timing depends on actual claude CLI exit behavior.

#### 4. Delete run removes workspace from disk

**Test:** Complete a run, then click Delete in RunDetailPanel. Confirm the dialog.
**Expected:** Run disappears from the history list, detail panel closes, success toast shows. The workspace directory on disk is removed.
**Why human:** File system cleanup requires runtime verification; workspace path resolution depends on runtime config.

### Gaps Summary

Two gaps found:

**Gap 1 — RunListItem missing start time display (spec requirement):**
The `run-management/spec.md` scenario for `run-list-item-detail` specifies that each run list item SHALL display "workflow name, run state with status icon, start time, duration (if finished), and node progress". The `RunListItem.tsx` component renders workflow name, state icon, duration, and node progress — but does not render `startedAt`. This is a direct spec omission. Start time appears in `RunMeta` (the detail panel) but not in the list item. This is a focused fix: add a formatted `startedAt` display to the right section of `RunListItem.tsx`.

**Gap 2 — `chat:complete` payload uses `isError` instead of `stopReason` (spec field divergence):**
The spec scenario states the backend emits `chat:complete` with `{runId, nodeId, result, durationMs, stopReason}`. The actual `ChatCompleteMessage` interface uses `isError: boolean` and `numTurns: number` instead of `stopReason`. The semantic intent is preserved (`isError` communicates failure), but the field name diverges from the spec. This requires either a spec amendment (preferred — `isError` is more directly useful than `stopReason`) or adding `stopReason` to the interface. Neither the frontend `ChatBubble` nor `useChat` references `stopReason`, so no code paths are broken, but the contract recorded in the spec is inaccurate.

---

_Verified: 2026-03-25T02:15:00Z_
_Verifier: Claude (gsd-verifier)_
