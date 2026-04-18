# Phase 4: Single Node Execution - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-4-single-node-execution)

<domain>
## Phase Boundary

Phase 4 delivers single-node pipeline execution: users click Run, backend spawns a CLI process via node-pty, PTY stdout streams to browser via Socket.IO (80ms batch), xterm.js renders terminal output in real-time, Canvas switches to Execution Mode (read-only with node state visualization), and an Execution Panel appears at the bottom with a Terminal tab. Includes execution mode toggle (Full-Auto vs Step-by-Step), Run creation API, workspace directory setup, and dual-track logging (.raw.log + .clean.log).

</domain>

<decisions>
## Implementation Decisions

### Backend - Run Creation
- POST /api/v1/runs — create and start run, Body: { workflowId }, Response 201: { run: Run }
- GET /api/v1/runs/:runId — get run detail
- Run ID format: YYYY-MM-DD-NNN (counting runs per day, 3-digit padded)
- workflowSnapshot: complete copy of workflow frozen at run creation time
- Workspace: DATA_ROOT/runs/{runId}/workspace/ created at run start
- Logs: DATA_ROOT/runs/{runId}/logs/{nodeId}.raw.log and .clean.log

### Backend - PTY Execution
- node-pty spawn: shell -c command, xterm-256color, cols 220, rows 50
- cwd: workspace root + node.config.workingDir
- env: process.env + envOverrides + ANTHROPIC_API_KEY + FORCE_COLOR=1
- 80ms batch flush interval for Socket.IO output
- stdout → buffer → emit pty:output { event, nodeId, source: 'pty', data }
- stdout → strip-ansi → .clean.log append
- raw → .raw.log append

### Backend - WorkflowRunner (single node version)
- start(runId) → load run, create workspace dir, start first node
- startNode → update state RUNNING, emit run:node:state, spawn PTY
- On exit code 0 + autoProceed → COMPLETE
- On exit code 0 + !autoProceed → PAUSED_FOR_REVIEW
- On exit ≠ 0 → ERROR
- RunnerService as singleton service

### Backend - Socket.IO Events
- Client joins rooms: run:{runId} and run:{runId}:node:{nodeId}
- Server emits: run:state, run:node:state, pty:output
- PtyOutputEvent: { event: 'pty:output', nodeId, source: 'pty'|'chat', data }

### Frontend - Execution Mode
- Canvas switches to read-only when activeRun exists
- Nodes show state visualization (color-coded borders)
- ExecutionPanel at bottom (40vh default) with Terminal tab
- xterm.js: theme { background: #0D0D0D, foreground: #E0E0E0, cursor: #C8FF00 }
- fontFamily: JetBrains Mono, fontSize: 13, disableStdin: true, scrollback: 10000

### Frontend - Mode Toggle
- Full-Auto: all nodes autoProceed=true, runs end-to-end
- Step-by-Step: each node pauses for review (autoProceed=false)
- Toggle UI before clicking Run

### Frontend - State
- runStore Zustand: activeRun, startRun, handleNodeStateUpdate, handleRunComplete
- useRunSocket hook for Socket.IO event handling

### Claude's Discretion
- RunnerService singleton initialization approach
- PTY session cleanup on unexpected errors
- xterm.js addon selection (fit addon, webgl renderer)
- Execution panel resize handle (defer to Phase 10)
- Node state color mapping implementation (basic in Phase 4, polished in Phase 10)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### OpenSpec Specs (Source of Truth)
- `openspec/changes/phase-4-single-node-execution/proposal.md`
- `openspec/changes/phase-4-single-node-execution/design.md`
- `openspec/changes/phase-4-single-node-execution/specs/run-creation/spec.md`
- `openspec/changes/phase-4-single-node-execution/specs/pty-execution/spec.md`
- `openspec/changes/phase-4-single-node-execution/specs/execution-streaming/spec.md`
- `openspec/changes/phase-4-single-node-execution/specs/execution-mode-ui/spec.md`
- `openspec/changes/phase-4-single-node-execution/specs/execution-mode-toggle/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 5.6 (Runs API), Section 7 (Execution Engine), Section 6 (WebSocket Events), Section 8.5 (xterm.js)

### Phase 1-3 Implementation (Build On)
- `packages/shared/src/types/run.ts` — Run, RunNode, NodeState, RunState interfaces
- `packages/shared/src/types/events.ts` — Socket.IO event interfaces
- `packages/server/src/models/Run.ts` — Mongoose Run schema
- `packages/server/src/socket/index.ts` — Socket.IO server setup
- `packages/server/src/config/env.ts` — Environment config (ANTHROPIC_API_KEY, DATA_ROOT)
- `packages/client/src/stores/runStore.ts` — Zustand store shell
- `packages/client/src/pages/CanvasPage.tsx` — Canvas page (add execution mode)
- `packages/client/src/components/canvas/WorkflowCanvas.tsx` — Canvas (make read-only in exec mode)

</canonical_refs>

<specifics>
## Specific Ideas

- strip-ansi 7.x for cleaning ANSI codes from PTY output
- tree-kill 1.x for process termination (used more in Phase 5, but install now)
- node-pty already installed in Phase 1
- Socket.IO rooms: run:{runId} for state events, run:{runId}:node:{nodeId} for PTY output
- Run button in Toolbar (already exists, disabled) — enable when workflow is saved

</specifics>

<deferred>
## Deferred Ideas

- Multi-node sequential execution (Phase 5)
- Approve/rerun/cancel controls (Phase 5)
- Timeout handling (Phase 5)
- Crash recovery (Phase 6)
- ExecutionPanel resize (Phase 10)

</deferred>

---

*Phase: 04-single-node-execution*
*Context gathered: 2026-03-23 via OpenSpec artifacts*
