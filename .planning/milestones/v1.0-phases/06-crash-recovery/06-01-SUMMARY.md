---
plan: "06-01"
phase: "06-crash-recovery"
status: complete
started: "2026-03-23T22:00:00.000Z"
completed: "2026-03-23T22:15:00.000Z"
---

## Summary

Implemented server crash recovery (recoverRuns) and Socket.IO catchup handler. recoverRuns scans for RUNNING/PAUSED runs on startup, marks RUNNING nodes ERROR, sets run PAUSED. Catchup handler emits catchup:required with logOffset when client joins run room.

## Key Files

- `packages/server/src/runner/recover-runs.ts` — recoverRuns() with RUNNING→ERROR transition
- `packages/server/src/socket/catchup-handler.ts` — handleRunRoomJoin emits catchup:required
- `packages/server/src/index.ts` — recoverRuns() called before Express listen
- `packages/server/src/__tests__/recover-runs.test.ts` — 6 tests
- `packages/server/src/__tests__/catchup-handler.test.ts` — 5 tests

## Self-Check: PASSED
