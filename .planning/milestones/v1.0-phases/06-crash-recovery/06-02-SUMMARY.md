---
phase: 06-crash-recovery
plan: "02"
subsystem: ui
tags: [socket.io, reconnect, zustand, react, banner, catch-up]

requires:
  - phase: 06-crash-recovery/01
    provides: Server crash recovery (recoverRuns), catchup:required Socket.IO event emission
  - phase: 04-single-node-execution
    provides: Socket.IO client singleton, useRunSocket hook, runStore, runs-api
provides:
  - Socket.IO client reconnect wiring with uiStore connection state tracking
  - useRunSocket reconnection handler with run room re-join and state re-fetch
  - catchup:required event handler with REST log API offset fetch and CustomEvent dispatch
  - DisconnectionBanner component with auto-dismiss and reconnect counter
affects: [10-visual-polish, 07-file-preview]

tech-stack:
  added: []
  patterns: [CustomEvent for cross-component PTY catch-up data dispatch, socket.io.on for Manager-level events]

key-files:
  created:
    - packages/client/src/components/DisconnectionBanner.tsx
    - packages/client/src/components/DisconnectionBanner.css
    - packages/client/src/__tests__/DisconnectionBanner.test.tsx
  modified:
    - packages/client/src/lib/socket-client.ts
    - packages/client/src/hooks/useRunSocket.ts
    - packages/client/src/stores/uiStore.ts
    - packages/client/src/stores/runStore.ts
    - packages/client/src/App.tsx
    - packages/client/src/__tests__/useRunSocket.test.ts

key-decisions:
  - "Used CustomEvent('pty:catchup') on window for terminal catch-up data dispatch (decoupled from component tree)"
  - "Used socket.io.on('reconnect_attempt') for Manager-level reconnect tracking (not socket.on)"
  - "Added setActiveRun to runStore for direct replacement during reconnect state sync"
  - "Used 10_000_000 as fetchNodeLog limit for catch-up (effectively unbounded to get all missed content)"

patterns-established:
  - "CustomEvent dispatch pattern: window.dispatchEvent(new CustomEvent('pty:catchup', { detail })) for cross-tree data"
  - "uiStore connection state: isConnected + reconnectAttempts tracked via module-level socket listeners"

requirements-completed: [RECV-03, RECV-04, RECV-05]

duration: 6min
completed: 2026-03-23
---

# Phase 6 Plan 2: Client Socket.IO Reconnect Summary

**Socket.IO reconnect wiring with log catch-up via REST offset API, uiStore connection tracking, and Neon Magenta DisconnectionBanner**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-23T16:02:06Z
- **Completed:** 2026-03-23T16:08:13Z
- **Tasks:** 2
- **Files modified:** 11 (5 modified, 3 created, 3 test files)

## Accomplishments
- Socket.IO client tracks connection state (isConnected, reconnectAttempts) in uiStore with module-level listeners
- useRunSocket reconnect effect re-joins run room, re-fetches run state via fetchRun, and handles catchup:required events
- catchup:required triggers fetchNodeLog with offset and dispatches pty:catchup CustomEvent for terminal write
- DisconnectionBanner renders full-width fixed top banner with Neon Magenta background, shows attempt count after 2+ failures, auto-hides on reconnect

## Task Commits

Each task was committed atomically:

1. **Task 1: Socket.IO reconnect wiring, uiStore connection state, catch-up logic** - `dd61b14` (feat)
2. **Task 2: DisconnectionBanner component with auto-dismiss and reconnect counter** - `2089c37` (feat)

## Files Created/Modified
- `packages/client/src/stores/uiStore.ts` - Added isConnected, reconnectAttempts state and setters
- `packages/client/src/lib/socket-client.ts` - Added global connect/disconnect/reconnect_attempt listeners
- `packages/client/src/stores/runStore.ts` - Added setActiveRun action for reconnect state sync
- `packages/client/src/hooks/useRunSocket.ts` - Added reconnect effect with room re-join, fetchRun state sync, catchup:required handler
- `packages/client/src/components/DisconnectionBanner.tsx` - Full-width fixed banner with reconnect attempt counter
- `packages/client/src/components/DisconnectionBanner.css` - Banner styling with Neon Magenta, slide-down animation, z-index 9999
- `packages/client/src/App.tsx` - Integrated DisconnectionBanner in app layout
- `packages/client/src/__tests__/useRunSocket.test.ts` - 4 new reconnection tests (12 total)
- `packages/client/src/__tests__/DisconnectionBanner.test.tsx` - 6 component tests

## Decisions Made
- Used CustomEvent('pty:catchup') on window for terminal catch-up data dispatch, keeping the hook decoupled from xterm.js component tree
- Used socket.io.on('reconnect_attempt') for Manager-level reconnect tracking (Socket.IO Manager events vs Socket events)
- Added setActiveRun to runStore for direct run replacement during reconnect (simpler than dispatching individual node state updates)
- Used 10_000_000 as fetchNodeLog limit for catch-up to get all remaining content from offset
- Banner text follows Chinese spec: "連線中斷，重新連線中..." with "（第 N 次嘗試）" suffix

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all data sources are wired (uiStore -> DisconnectionBanner, socket events -> uiStore, catchup:required -> fetchNodeLog -> CustomEvent).

## Next Phase Readiness
- Phase 6 crash recovery complete: server restart recovery (Plan 01) and client reconnect with catch-up (Plan 02)
- Ready for Phase 7 (File Preview), Phase 8 (Chat Mode), Phase 9 (Run History) - all independent of Phase 6

## Self-Check: PASSED

All files exist, all commits verified.

---
*Phase: 06-crash-recovery*
*Completed: 2026-03-23*
