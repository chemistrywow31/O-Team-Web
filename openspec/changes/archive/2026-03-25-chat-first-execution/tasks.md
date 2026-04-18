## 1. Backend: JSON Stream Parser + Command Assembly

- [x] 1.1 Create `json-stream-parser.ts` module: parse stdout JSON lines, filter system/init events, emit structured objects for `assistant` (text/tool_use) and `result` types
- [x] 1.2 Update `command-assembler.ts`: add `--output-format stream-json --verbose` flags to all `claude -p` commands
- [x] 1.3 Add shared types: `ChatMessageEvent` (contentType: text|tool_use, text?, toolName?, input?), `ChatCompleteEvent` (result, durationMs, stopReason)
- [x] 1.4 Add Socket.IO emit helpers in `run-events.ts`: `emitChatMessage()`, `emitChatComplete()`
- [x] 1.5 Write unit tests for json-stream-parser and updated command-assembler

## 2. Backend: WorkflowRunner Chat-First Integration

- [x] 2.1 Modify `WorkflowRunner.startNode()`: use ChatPtyManager instead of PTYManager, pipe stdout through json-stream-parser, emit structured events
- [x] 2.2 Modify `handleNodeExit()`: for auto-proceed, transition COMPLETE + advance; for step-by-step, transition PAUSED_FOR_REVIEW (skip separate chat spawn since chat is already active)
- [x] 2.3 Add follow-up prompt support: new API endpoint `POST /runs/:runId/nodes/:nodeId/prompt` that spawns a new `claude -p` process for the same node
- [x] 2.4 Write unit tests for modified WorkflowRunner flow

## 3. Backend: Run Management Endpoints

- [x] 3.1 Add `DELETE /runs/:runId` endpoint: validate terminal state, delete MongoDB document, remove workspace directory
- [x] 3.2 Remove 409 WORKFLOW_ALREADY_RUNNING guard from `RunService.createRun()` (already partially done)
- [x] 3.3 Write unit tests for DELETE endpoint and concurrent run creation

## 4. Frontend: Chat Execution UI

- [x] 4.1 Upgrade `ChatBubble` component: support contentType=text (with markdown rendering) and contentType=tool_use (with tool indicator icon/label)
- [x] 4.2 Update `useChat` hook: listen for new `chat:message` and `chat:complete` events, handle tool_use messages, track completion state
- [x] 4.3 Modify `ChatTab`: remove PAUSED_FOR_REVIEW restriction, show from node start, add follow-up input after completion, show "Re-prompt" flow
- [x] 4.4 Modify `ExecutionPanel`: remove Terminal Tab and tab switching, render chat view directly, remove xterm.js dependency
- [x] 4.5 Add i18n keys for new UI text (EN + zh-TW)
- [x] 4.6 Write unit tests for upgraded ChatBubble, ChatTab, ExecutionPanel

## 5. Frontend: Run Management UI

- [x] 5.1 Add `deleteRun(runId)` to `runs-api.ts` and `cancelRun` action to runStore (for history context)
- [x] 5.2 Add Cancel/Delete buttons to `RunDetailPanel` with confirmation dialogs and toast feedback
- [x] 5.3 Update `RunListItem` to show duration and node progress (e.g., "2/5 nodes")
- [x] 5.4 Add i18n keys for run management UI text (EN + zh-TW)
- [x] 5.5 Write unit tests for RunDetailPanel actions and RunListItem updates
