## 1. Server-side Crash Recovery

- [ ] 1.1 Create `packages/server/src/runner/recover-runs.ts` — implement `recoverRuns()` function that queries all RUNNING/PAUSED runs from MongoDB
- [ ] 1.2 Implement RUNNING node recovery logic: update node state to ERROR with message "Server restarted during execution", update Run state to PAUSED
- [ ] 1.3 Implement PAUSED_FOR_REVIEW node handling: keep state unchanged, re-emit `run:node:state` event after Socket.IO is ready
- [ ] 1.4 Add winston logging for recovery operations (run count, node ID, state transitions, completion time)
- [ ] 1.5 Integrate recoverRuns() into server startup sequence: MongoDB connect → recoverRuns() → Express listen

## 2. Log API Offset Support

- [ ] 2.1 Add `offset` query parameter support to `GET /api/v1/runs/:runId/nodes/:nodeId/log` endpoint — read from byte offset position in .raw.log file
- [ ] 2.2 Handle edge cases: offset >= file size returns empty content, missing offset returns full content
- [ ] 2.3 Add express-validator validation for offset parameter (non-negative integer)

## 3. Socket.IO Reconnection Server Logic

- [ ] 3.1 Implement `catchup:required` event emission: when client joins a run room, check each non-PENDING node's log file size and emit `{ nodeId, logOffset }` per node
- [ ] 3.2 Update Socket.IO `join` handler to detect reconnection scenario and trigger catch-up logic

## 4. Client Reconnection Logic

- [ ] 4.1 Configure Socket.IO client with built-in exponential backoff reconnection (default settings)
- [ ] 4.2 Implement `lastReceivedOffset` tracking per node: accumulate byte count from each `pty:output` event
- [ ] 4.3 Implement `catchup:required` event handler: call REST log API with offset for each node, write catch-up content to xterm.js terminal
- [ ] 4.4 Implement reconnection state sync: re-fetch run state via `GET /api/v1/runs/:runId` after reconnect, update Zustand runStore
- [ ] 4.5 Re-emit `join` for active run rooms after Socket.IO reconnection

## 5. Disconnection UI

- [ ] 5.1 Add `isConnected` state and `setConnected` action to uiStore (Zustand)
- [ ] 5.2 Create `packages/client/src/components/DisconnectionBanner.tsx` — full-width fixed top banner with warning styling
- [ ] 5.3 Implement reconnection attempt counter display ("連線中斷，重新連線中…（第 N 次嘗試）")
- [ ] 5.4 Implement auto-dismiss with fade-out animation on reconnection success (1 second delay)
- [ ] 5.5 Wire Socket.IO `disconnect` / `connect` events to uiStore.setConnected and integrate banner into App layout

## 6. Testing

- [ ] 6.1 Write unit tests for recoverRuns(): mock Run.find, verify state transitions for RUNNING/PAUSED_FOR_REVIEW nodes
- [ ] 6.2 Write unit tests for log API offset: verify partial read, empty content on overflow, full read without offset
- [ ] 6.3 Write unit tests for catchup:required emission logic: verify event payload with correct nodeId and logOffset
- [ ] 6.4 Write unit tests for client catch-up logic: verify offset tracking, REST API call, terminal write
- [ ] 6.5 Write component tests for DisconnectionBanner: verify show/hide behavior, attempt counter, animation

## 7. Verification

- [ ] 7.1 Run all existing tests to ensure no regressions
- [ ] 7.2 Manual verification: start run, kill server process, restart server, verify run state is PAUSED with ERROR node
- [ ] 7.3 Manual verification: disconnect client (network), reconnect, verify log catch-up and state sync
- [ ] 7.4 Verify disconnection banner appears on disconnect and auto-dismisses on reconnect
