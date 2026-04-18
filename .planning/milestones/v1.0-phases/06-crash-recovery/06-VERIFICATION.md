---
phase: 06-crash-recovery
verified: 2026-03-24T00:25:00Z
status: gaps_found
score: 7/8 must-haves verified
gaps:
  - truth: "After client reconnects and joins a run room, server emits catchup:required with nodeId and logOffset for each node with logs"
    status: failed
    reason: "handleRunRoomJoin from catchup-handler.ts is never imported or called in socket/index.ts join handler. The server-side wiring is missing: catchup:required events will never be emitted in production."
    artifacts:
      - path: "packages/server/src/socket/index.ts"
        issue: "Join handler (line 15-17) only calls socket.join(room) and logs. It does not import handleRunRoomJoin from catchup-handler.ts and does not check for run-room pattern to trigger catch-up."
      - path: "packages/server/src/socket/catchup-handler.ts"
        issue: "Module exists and is correct, but is ORPHANED -- not wired into the socket connection handler."
    missing:
      - "In packages/server/src/socket/index.ts: import handleRunRoomJoin from ./catchup-handler.js"
      - "In the join handler, after socket.join(room): check if room matches /^run:([^:]+)$/ and if so, call void handleRunRoomJoin(socket, runId).catch(err => logger.error('Catchup handler error', { err }))"
---

# Phase 6: Crash Recovery & Reconnect Verification Report

**Phase Goal:** The system gracefully handles server crashes and client disconnections so no run state is lost and users can resume monitoring
**Verified:** 2026-03-24T00:25:00Z
**Status:** gaps_found
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | After server restart, previously RUNNING nodes are marked ERROR with message "Server restarted during execution" | VERIFIED | `recover-runs.ts` lines 36-56: queries RUNNING nodes, updates via RunModel.updateOne with $set nodes.$.state=ERROR and errorMessage. 6 tests pass. |
| 2 | After server restart, runs with RUNNING nodes have state PAUSED | VERIFIED | `recover-runs.ts` lines 63-71: after processing RUNNING nodes, updates run state to PAUSED via RunModel.updateOne. Tested in test cases 2, 4. |
| 3 | PAUSED_FOR_REVIEW nodes remain unchanged after server restart | VERIFIED | `recover-runs.ts` lines 57-59: only emitNodeState is called for PAUSED_FOR_REVIEW nodes, no DB update. Test case 3 confirms no updateOne called. |
| 4 | recoverRuns completes before Express starts listening for HTTP requests | VERIFIED | `index.ts` line 29: `await recoverRuns()` placed after connectDb/setupSocketIO/ensureDataDirs (lines 22-28) and before httpServer.listen (line 31). |
| 5 | After client reconnects and joins a run room, server emits catchup:required with nodeId and logOffset for each node with logs | FAILED | `catchup-handler.ts` exists and correctly implements handleRunRoomJoin (48 lines, tested, 5 tests pass). BUT `socket/index.ts` does NOT import or call handleRunRoomJoin. The join handler only does socket.join(room) -- catch-up logic is completely unreachable in production. |
| 6 | Socket.IO client automatically reconnects with exponential backoff after disconnection | VERIFIED | `socket-client.ts` uses Socket.IO defaults (reconnection=true, factor=2, delay 1000ms, max 5000ms). Global listeners track connect/disconnect/reconnect_attempt events. |
| 7 | After reconnect, client re-joins run room and receives catchup:required events then fetches missed PTY output via REST log API | VERIFIED (client side) | `useRunSocket.ts` lines 71-113: reconnect effect re-emits join, handles catchup:required by calling fetchNodeLog with offset, dispatches CustomEvent. 4 reconnection tests pass. Server-side emission is broken (see Truth 5). |
| 8 | Disconnection banner appears when Socket.IO disconnects and auto-dismisses on reconnect, shows attempt count after 2+ failures | VERIFIED | `DisconnectionBanner.tsx` reads isConnected/reconnectAttempts from uiStore, returns null when connected, renders alert banner with Chinese text and attempt counter. 6 component tests pass. Wired into App.tsx. |

**Score:** 7/8 truths verified (1 FAILED due to server-side wiring gap)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/server/src/runner/recover-runs.ts` | recoverRuns function | VERIFIED | 80 lines, exports recoverRuns, uses RunModel.find/updateOne, emitNodeState/emitRunState, logger. Substantive implementation. |
| `packages/server/src/runner/recover-runs.test.ts` (at `__tests__/`) | Unit tests (min 80 lines) | VERIFIED | 221 lines at `__tests__/recover-runs.test.ts`, 6 test cases, all pass. |
| `packages/server/src/socket/catchup-handler.ts` | handleRunRoomJoin function | ORPHANED | 48 lines, correct implementation, 5 tests pass. But NOT imported/called from socket/index.ts. |
| `packages/server/src/socket/catchup-handler.test.ts` (at `__tests__/`) | Unit tests (min 40 lines) | VERIFIED | 143 lines at `__tests__/catchup-handler.test.ts`, 5 test cases, all pass. |
| `packages/client/src/components/DisconnectionBanner.tsx` | Banner component (min 30 lines) | VERIFIED | 26 lines (slightly under min_lines but complete implementation with conditional rendering, Chinese text, attempt counter). |
| `packages/client/src/components/DisconnectionBanner.css` | Banner styling (min 15 lines) | VERIFIED | 30 lines, fixed position, Neon Magenta (#FF2D78), z-index 9999, slide-down animation. |
| `packages/client/src/components/DisconnectionBanner.test.tsx` (at `__tests__/`) | Component tests (min 40 lines) | VERIFIED | 95 lines at `__tests__/DisconnectionBanner.test.tsx`, 6 test cases, all pass. |
| `packages/client/src/lib/socket-client.ts` | Socket reconnect wiring | VERIFIED | 47 lines, global connect/disconnect/reconnect_attempt listeners updating uiStore. |
| `packages/client/src/hooks/useRunSocket.ts` | Reconnect + catch-up logic | VERIFIED | 116 lines, reconnect effect with room re-join, fetchRun state sync, catchup:required handler with fetchNodeLog + CustomEvent. |
| `packages/client/src/stores/uiStore.ts` | isConnected + reconnectAttempts state | VERIFIED | isConnected (default true), reconnectAttempts (default 0), setConnected, setReconnectAttempts actions present. |
| `packages/client/src/stores/runStore.ts` | setActiveRun action | VERIFIED | setActiveRun action at line 57-59, used by reconnect handler. |
| `packages/client/src/App.tsx` | DisconnectionBanner integrated | VERIFIED | Line 3: imports DisconnectionBanner, line 11: renders before Sidebar. |
| `packages/shared/src/types/events.ts` | ReconnectCatchupEvent type | VERIFIED | Lines 35-38: interface with nodeId:string and logOffset:number. |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `packages/server/src/index.ts` | `recover-runs.ts` | `await recoverRuns()` | WIRED | Line 8: import, Line 29: `await recoverRuns()` between connectDb and listen. |
| `packages/server/src/socket/index.ts` | `catchup-handler.ts` | join handler calls handleRunRoomJoin | NOT_WIRED | catchup-handler.ts is never imported in socket/index.ts. The join handler (lines 15-17) only does socket.join(room). handleRunRoomJoin is completely unreachable. |
| `packages/client/src/lib/socket-client.ts` | `uiStore.ts` | socket events update isConnected | WIRED | Lines 19-30: connect sets true, disconnect sets false, reconnect_attempt sets count. |
| `packages/client/src/hooks/useRunSocket.ts` | `runs-api.ts` | catchup:required handler calls fetchNodeLog | WIRED | Line 91: fetchNodeLog called with runId, nodeId, "raw", logOffset, 10_000_000. |
| `packages/client/src/App.tsx` | `DisconnectionBanner.tsx` | DisconnectionBanner rendered | WIRED | Line 3: import, Line 11: rendered in layout. |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| RECV-01 | 06-01 | Server restarts recover RUNNING/PAUSED runs (recoverRuns) | SATISFIED | recover-runs.ts queries `{ state: { $in: ["RUNNING", "PAUSED"] } }`, processes all matching runs. |
| RECV-02 | 06-01 | RUNNING nodes marked ERROR, Run state set to PAUSED | SATISFIED | recover-runs.ts sets node state ERROR with "Server restarted during execution", run state PAUSED. |
| RECV-03 | 06-02 | Socket.IO auto-reconnect (built-in exponential backoff) | SATISFIED | socket-client.ts uses io() defaults (reconnection=true, factor=2). Global listeners track state. |
| RECV-04 | 06-01, 06-02 | Reconnect fetches missed PTY output via REST log API (offset) | BLOCKED | Client-side implementation is correct (useRunSocket handles catchup:required, calls fetchNodeLog with offset). BUT the server never emits catchup:required because handleRunRoomJoin is not wired in socket/index.ts. End-to-end flow is broken. |
| RECV-05 | 06-01, 06-02 | Server emits catchup:required to notify client of offset | BLOCKED | catchup-handler.ts correctly emits catchup:required per node, but the function is ORPHANED -- never called from the socket join handler. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `packages/server/src/socket/index.ts` | 15-17 | Orphaned module: catchup-handler.ts exists but is not imported or called | Blocker | catchup:required events never emitted; client catch-up flow completely broken |
| `packages/client/src/hooks/useRunSocket.ts` | 84, 101 | Empty catch blocks (silently swallow errors) | Warning | fetchRun and fetchNodeLog failures produce no user feedback and no logging |

### Human Verification Required

### 1. Server Restart Recovery Flow

**Test:** Kill the server while a run has a RUNNING node. Restart the server. Check MongoDB to verify the node is ERROR and the run is PAUSED. Open the browser and verify the user can rerun from the failed node.
**Expected:** Node state is ERROR with "Server restarted during execution" message, run state is PAUSED, user sees the paused state and can click rerun.
**Why human:** Requires a real MongoDB instance and actual server lifecycle management.

### 2. Socket.IO Reconnection Visual Behavior

**Test:** Start a run, then kill the server. Observe the DisconnectionBanner. Restart the server. Observe that the banner disappears and the client re-syncs.
**Expected:** Banner appears immediately on disconnect with Chinese text. After 2+ reconnect attempts, shows attempt counter. Auto-dismisses on reconnect. Run state refreshes.
**Why human:** Requires visual inspection of banner appearance, timing, and animation behavior.

### 3. Log Catch-Up After Reconnect (requires wiring fix first)

**Test:** Start a multi-node run, disconnect client (kill server), wait for node output, reconnect. Verify terminal shows the missed output.
**Expected:** After reconnect, catchup:required triggers fetch of missed log content, terminal displays the caught-up output seamlessly.
**Why human:** Requires real PTY output, actual file system logs, and visual verification of terminal content.

### Gaps Summary

**1 critical gap** prevents full goal achievement:

**catchup-handler.ts is ORPHANED** -- `handleRunRoomJoin` exists with correct implementation and passing tests, but `packages/server/src/socket/index.ts` never imports or calls it. The join handler only does `socket.join(room)` and a debug log. This means:

- The server will NEVER emit `catchup:required` events to clients
- The entire client-side catch-up flow (fetchNodeLog with offset, CustomEvent dispatch to terminal) is unreachable
- Requirements RECV-04 and RECV-05 are functionally broken despite all unit tests passing

**Root cause:** Plan 06-01 Task 2 explicitly instructs updating socket/index.ts to import and call handleRunRoomJoin (lines 209-212), but this wiring was not applied to the actual file. The module was created correctly, tests were written correctly, but the integration point was missed.

**Fix required in `packages/server/src/socket/index.ts`:**
1. Import `handleRunRoomJoin` from `./catchup-handler.js`
2. In the join handler, after `socket.join(room)`, check if room matches `/^run:([^:]+)$/`
3. If match, call `void handleRunRoomJoin(socket, runId).catch(err => logger.error("Catchup handler error", { err }))`

This is a ~5-line change that wires the existing, tested module into the socket connection handler.

---

_Verified: 2026-03-24T00:25:00Z_
_Verifier: Claude (gsd-verifier)_
