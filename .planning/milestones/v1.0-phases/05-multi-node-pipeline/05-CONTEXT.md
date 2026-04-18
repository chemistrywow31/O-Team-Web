# Phase 5: Multi-Node Pipeline Flow - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-5-multi-node-pipeline)

<domain>
## Phase Boundary

Phase 5 completes the execution engine: multi-node sequential pipeline execution with full state machine (PENDING→RUNNING→CHECKING→COMPLETE/ERROR/PAUSED_FOR_REVIEW), auto-proceed logic, human review gates (approve/rerun/cancel APIs), per-node timeout with two-phase termination (SIGTERM→5s→SIGKILL via tree-kill), and dual-track logging (.raw.log + .clean.log). Frontend adds approve/rerun/cancel buttons, node state list, and log retrieval API.

</domain>

<decisions>
## Implementation Decisions

### Backend - State Machine
- Full NodeState transitions: PENDING→RUNNING→CHECKING→COMPLETE/PAUSED_FOR_REVIEW/ERROR
- CHECKING is intermediate state after CLI exits, before deciding next state
- autoProceed=true + exit 0 → COMPLETE → auto-start next node
- autoProceed=false + exit 0 → PAUSED_FOR_REVIEW → wait for approve
- exit ≠ 0 → ERROR
- timeout → ERROR with "Execution timeout" message
- Invalid state transitions rejected

### Backend - Human Review APIs
- POST /runs/:runId/nodes/:nodeId/approve — PAUSED_FOR_REVIEW → COMPLETE → start next, Error 400 NODE_NOT_PAUSED
- POST /runs/:runId/nodes/:nodeId/rerun — ERROR/COMPLETE → RUNNING (downstream reset to PENDING), Error 400 INVALID_NODE_STATE
- POST /runs/:runId/cancel — SIGTERM current node, PENDING→SKIPPED, run state CANCELLED
- GET /runs/:runId/nodes/:nodeId/log — Query: ?type=clean|raw&offset=0&limit=10000 (chars)

### Backend - Process Lifecycle
- Per-node timeout: setTimeout → SIGTERM via tree-kill → 5s grace → SIGKILL via tree-kill
- tree-kill 1.x for recursive process tree termination
- Cancel kills current process, skips remaining PENDING nodes
- Rerun resets all downstream nodes to PENDING before restarting

### Backend - Dual-Track Logging
- .raw.log: raw PTY output with ANSI codes (fs.WriteStream append)
- .clean.log: strip-ansi cleaned output (fs.WriteStream append)
- Log API returns content with offset/limit char pagination
- On rerun: truncate existing logs before restart

### Frontend - Review UI
- Approve button visible when node is PAUSED_FOR_REVIEW
- Rerun button visible when node is ERROR or COMPLETE
- Cancel button visible when run is RUNNING or PAUSED
- Confirmation dialog before cancel
- Node state icons in execution panel header

### Socket.IO Events
- run:state — overall run state changes (RUNNING, PAUSED, COMPLETE, ERROR, CANCELLED)
- run:node:state — per-node transitions with errorMessage, startedAt, finishedAt
- run:complete — final event with terminal state
- pty:output — already implemented in Phase 4

### Claude's Discretion
- WorkflowRunner multi-node loop implementation pattern
- Rerun downstream reset batch update approach
- Cancel graceful shutdown sequence
- Log truncation strategy on rerun
- Frontend state transition animation timing

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs (Source of Truth)
- `openspec/changes/phase-5-multi-node-pipeline/proposal.md`
- `openspec/changes/phase-5-multi-node-pipeline/design.md`
- `openspec/changes/phase-5-multi-node-pipeline/specs/node-state-machine/spec.md`
- `openspec/changes/phase-5-multi-node-pipeline/specs/pipeline-runner/spec.md`
- `openspec/changes/phase-5-multi-node-pipeline/specs/human-review/spec.md`
- `openspec/changes/phase-5-multi-node-pipeline/specs/process-lifecycle/spec.md`
- `openspec/changes/phase-5-multi-node-pipeline/specs/dual-track-logging/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 7.1 (State Machine), Section 7.2 (WorkflowRunner), Section 7.3 (PTY Manager timeout), Section 5.6 (Runs API approve/rerun/cancel/log)

### Phase 4 Implementation (Extend)
- `packages/server/src/runner/workflow-runner.ts` — Single-node runner (extend to multi-node)
- `packages/server/src/runner/pty-manager.ts` — PTY manager (add timeout, tree-kill)
- `packages/server/src/services/run-service.ts` — RunService (add approve/rerun/cancel)
- `packages/server/src/api/runs.router.ts` — Runs router (add new endpoints)
- `packages/server/src/socket/run-events.ts` — Socket.IO helpers
- `packages/client/src/stores/runStore.ts` — Run store (add approve/rerun/cancel actions)
- `packages/client/src/hooks/useRunSocket.ts` — Socket hook (handle run:complete)
- `packages/client/src/components/execution/ExecutionPanel.tsx` — Add review controls

</canonical_refs>

<specifics>
## Specific Ideas

- tree-kill already listed in package.json dependencies from Phase 1
- strip-ansi already used in PTYManager for .clean.log
- WorkflowRunner.start() currently handles single node — extend loop to iterate nodes[]
- currentNodeIndex tracks execution position in Run document
- Run state mirrors node states: all COMPLETE→run COMPLETE, any PAUSED→run PAUSED, etc.

</specifics>

<deferred>
## Deferred Ideas

- Crash recovery (Phase 6)
- Chat mode during PAUSED_FOR_REVIEW (Phase 8)
- Run history browsing (Phase 9)
- ExecutionPanel resize (Phase 10)

</deferred>

---

*Phase: 05-multi-node-pipeline*
*Context gathered: 2026-03-23 via OpenSpec artifacts*
