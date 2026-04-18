# Phase 6: Crash Recovery & Reconnect - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-6-crash-recovery)

<domain>
## Phase Boundary

Phase 6 handles server crashes and client disconnections gracefully: on server restart, recoverRuns() scans for RUNNING/PAUSED runs, marks RUNNING nodes as ERROR with run state PAUSED; Socket.IO auto-reconnects with exponential backoff; after reconnect, server emits catchup:required and client fetches missed PTY output via REST log API with offset-based pagination; disconnection shows a full-width top banner that auto-dismisses on reconnect.

</domain>

<decisions>
## Implementation Decisions

### Backend - Crash Recovery
- recoverRuns() executes BEFORE Express starts listening (during server init)
- Query: Run.find({ state: { $in: ['RUNNING', 'PAUSED'] } })
- RUNNING nodes → mark ERROR with "Server restarted during execution"
- Run state → PAUSED (user can rerun from error node)
- PAUSED_FOR_REVIEW nodes → keep state unchanged, no PTY spawn
- chatPty cannot be recovered (lost with server crash)
- Emit node state events for reconnecting clients

### Backend - Socket.IO Reconnect
- Built-in Socket.IO exponential backoff (default settings)
- After client joins room post-reconnect, server emits catchup:required
- catchup:required: { event, nodeId, logOffset } — tells client where to catch up
- Client calls GET /runs/:runId/nodes/:nodeId/log?type=raw&offset={lastOffset}

### Frontend - Disconnection UI
- Full-width top banner: "連線中斷，重新連線中…"
- Auto-dismiss on successful reconnect
- uiStore tracks connectionState: 'connected' | 'disconnected' | 'reconnecting'
- Banner uses Neon Magenta background (#FF2D78)

### Frontend - Catch-up Logic
- On reconnect: re-join Socket.IO rooms for active run
- Listen for catchup:required event
- Fetch missed log content via REST API with offset
- Write caught-up content to xterm.js terminal

### Claude's Discretion
- Exact logOffset calculation strategy on server side
- Reconnection attempt counter display
- Banner animation (slide-down vs instant)
- Error notification for failed catch-up

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs
- `openspec/changes/phase-6-crash-recovery/proposal.md`
- `openspec/changes/phase-6-crash-recovery/design.md`
- `openspec/changes/phase-6-crash-recovery/specs/crash-recovery/spec.md`
- `openspec/changes/phase-6-crash-recovery/specs/socket-reconnect/spec.md`
- `openspec/changes/phase-6-crash-recovery/specs/disconnection-ui/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 7.5 (Crash Recovery), Section 6.4 (Reconnect strategy)

### Phase 4-5 Implementation (Extend)
- `packages/server/src/index.ts` — Server startup (add recoverRuns before listen)
- `packages/server/src/runner/workflow-runner.ts` — WorkflowRunner (recovery logic)
- `packages/server/src/socket/run-events.ts` — Socket.IO helpers (add catchup:required)
- `packages/server/src/services/log-service.ts` — LogService (already has offset read)
- `packages/client/src/lib/socket-client.ts` — Socket.IO client (add reconnect handlers)
- `packages/client/src/hooks/useRunSocket.ts` — Socket hook (add catchup handling)
- `packages/client/src/stores/uiStore.ts` — UI store (add connectionState)

</canonical_refs>

<deferred>
## Deferred Ideas

- chatPty recovery after crash (not possible — PTY session lost)
- Automatic rerun after crash recovery (user manually decides)

</deferred>

---

*Phase: 06-crash-recovery*
*Context gathered: 2026-03-23 via OpenSpec artifacts*
