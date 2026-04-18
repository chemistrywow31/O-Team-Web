## 1. Node State Machine

- [ ] 1.1 Create packages/server/src/runner/node-state-machine.ts — define all valid state transitions as a map (fromState → [toStates])
- [ ] 1.2 Implement validateTransition(currentState, targetState) — return boolean, reject undefined transitions
- [ ] 1.3 Implement transitionNode(run, nodeId, targetState, metadata?) — validate transition, update RunNode in DB with findOneAndUpdate (atomic with state condition), emit run:node:state event
- [ ] 1.4 Write unit tests for all valid state transitions (PENDING→RUNNING, RUNNING→CHECKING, CHECKING→COMPLETE, CHECKING→PAUSED_FOR_REVIEW, CHECKING→ERROR, RUNNING→ERROR, PAUSED_FOR_REVIEW→COMPLETE, PAUSED_FOR_REVIEW→RUNNING, ERROR→RUNNING, Any→SKIPPED)
- [ ] 1.5 Write unit tests for invalid state transitions (PENDING→COMPLETE, COMPLETE→RUNNING without rerun, SKIPPED→RUNNING)

## 2. Pipeline Runner (Multi-Node)

- [ ] 2.1 Extend packages/server/src/runner/workflow-runner.ts — implement sequential multi-node execution loop
- [ ] 2.2 Implement auto-proceed logic: on node COMPLETE, check if next node exists → startNode; if no next node → complete Run
- [ ] 2.3 Implement PAUSED_FOR_REVIEW handling: on node PAUSED_FOR_REVIEW, set Run state to PAUSED, stop execution loop
- [ ] 2.4 Implement ERROR handling: on node ERROR, set Run state to PAUSED, stop execution loop
- [ ] 2.5 Implement approveNode(runId, nodeId): validate PAUSED_FOR_REVIEW state, transition to COMPLETE, set approvedBy/approvedAt, start next node
- [ ] 2.6 Implement rerunNode(runId, nodeId): validate ERROR/COMPLETE/PAUSED_FOR_REVIEW state, reset downstream nodes to PENDING, restart node
- [ ] 2.7 Implement Run state synchronization: derive RunState from node states (any RUNNING → RUNNING, any PAUSED/ERROR without RUNNING → PAUSED, all COMPLETE → COMPLETE)
- [ ] 2.8 Implement run:complete event emission when Run reaches terminal state (COMPLETE, ERROR, CANCELLED)
- [ ] 2.9 Write unit tests for multi-node execution flow (3-node pipeline, Full-Auto mode, all COMPLETE)
- [ ] 2.10 Write unit tests for PAUSED_FOR_REVIEW + approve + continue flow
- [ ] 2.11 Write unit tests for ERROR + rerun + downstream reset flow
- [ ] 2.12 Write unit tests for rerun COMPLETE node with downstream reset

## 3. Human Review APIs

- [ ] 3.1 Create POST /api/v1/runs/:runId/nodes/:nodeId/approve endpoint — validate run/node exist, validate PAUSED_FOR_REVIEW state, call runner.approveNode
- [ ] 3.2 Create POST /api/v1/runs/:runId/nodes/:nodeId/rerun endpoint — validate run/node exist, validate ERROR/COMPLETE/PAUSED_FOR_REVIEW state, call runner.rerunNode
- [ ] 3.3 Create POST /api/v1/runs/:runId/cancel endpoint — validate run exists and is active (RUNNING or PAUSED), call runner.cancel
- [ ] 3.4 Create GET /api/v1/runs/:runId/nodes/:nodeId/log endpoint — validate params, read log file with type/offset/limit, return content and totalBytes
- [ ] 3.5 Register all new endpoints in runs router
- [ ] 3.6 Write integration tests for approve endpoint (success, NODE_NOT_PAUSED, RUN_NOT_FOUND, NODE_NOT_FOUND)
- [ ] 3.7 Write integration tests for rerun endpoint (success from ERROR, success from COMPLETE, INVALID_NODE_STATE for PENDING)
- [ ] 3.8 Write integration tests for cancel endpoint (success, RUN_NOT_ACTIVE)
- [ ] 3.9 Write integration tests for log endpoint (clean, raw, offset/limit, file not exists)

## 4. Process Lifecycle Management

- [ ] 4.1 Implement timeout timer in WorkflowRunner.startNode — start setTimeout(timeoutSeconds * 1000) when node enters RUNNING
- [ ] 4.2 Implement two-phase termination: timeout fires → tree-kill(pid, 'SIGTERM') → setTimeout(5000) → tree-kill(pid, 'SIGKILL')
- [ ] 4.3 Implement cancel(runId) in WorkflowRunner: kill current RUNNING node (two-phase), set PENDING nodes to SKIPPED, set Run to CANCELLED
- [ ] 4.4 Implement timer cleanup: clear timeout timer on node exit, clear SIGKILL grace timer if process exits after SIGTERM
- [ ] 4.5 Implement atomic state transition guard: use findOneAndUpdate with state condition to prevent race between timeout and normal exit
- [ ] 4.6 Extend PTYManager.kill(signal) — delegate to tree-kill for recursive process tree termination
- [ ] 4.7 Write unit tests for timeout (fires correctly, cancelled on normal exit, two-phase SIGTERM→SIGKILL)
- [ ] 4.8 Write unit tests for cancel (kill current, skip pending, Run state CANCELLED)
- [ ] 4.9 Write unit tests for race condition guard (timeout vs normal exit)

## 5. Dual-Track Logging Enhancement

- [ ] 5.1 Implement log file truncation on rerun — truncate both .raw.log and .clean.log before restarting PTY
- [ ] 5.2 Implement log read service: readLog(logPath, offset, limit) → { content, totalBytes }
- [ ] 5.3 Implement log stream error handling: catch WriteStream errors, log warning, do not interrupt PTY execution
- [ ] 5.4 Write unit tests for log truncation on rerun
- [ ] 5.5 Write unit tests for log read service (full read, partial read, offset beyond file, empty file)
- [ ] 5.6 Write unit tests for log stream error resilience

## 6. Frontend Human Review UI

- [ ] 6.1 Create packages/client/src/components/execution/NodeActions.tsx — conditional Approve / Rerun buttons based on node state
- [ ] 6.2 Implement Approve button: visible when node PAUSED_FOR_REVIEW, calls POST /runs/:runId/nodes/:nodeId/approve, loading state
- [ ] 6.3 Implement Rerun button: visible when node ERROR or COMPLETE, calls POST /runs/:runId/nodes/:nodeId/rerun, loading state
- [ ] 6.4 Create packages/client/src/components/execution/CancelButton.tsx — visible when Run RUNNING or PAUSED, calls POST /runs/:runId/cancel with confirmation dialog
- [ ] 6.5 Extend runStore: add approveNode(nodeId), rerunNode(nodeId), cancelRun() actions
- [ ] 6.6 Update ExecutionPanel to show NodeActions for selected node
- [ ] 6.7 Update Canvas execution overlay to show Approve/Rerun actions on nodes
- [ ] 6.8 Write unit tests for NodeActions (button visibility per state, API calls, loading states)
- [ ] 6.9 Write unit tests for CancelButton (visibility, confirmation dialog, API call)

## 7. Socket.IO Event Enhancement

- [ ] 7.1 Implement run:complete event emission in WorkflowRunner (on COMPLETE, CANCELLED states)
- [ ] 7.2 Extend run:node:state event payload to include errorMessage, approvedBy, approvedAt when applicable
- [ ] 7.3 Update useRunSocket hook to handle run:complete event → update runStore
- [ ] 7.4 Write unit tests for run:complete event payload and timing

## 8. Integration Verification

- [ ] 8.1 Write end-to-end test: 3-node pipeline Full-Auto, all succeed → Run COMPLETE
- [ ] 8.2 Write end-to-end test: 3-node pipeline Step-by-Step, approve each node → Run COMPLETE
- [ ] 8.3 Write end-to-end test: node-2 fails → PAUSED → rerun node-2 → succeeds → continues to node-3
- [ ] 8.4 Write end-to-end test: cancel during node-2 execution → node-2 ERROR, node-3 SKIPPED, Run CANCELLED
- [ ] 8.5 Write end-to-end test: node timeout → ERROR → rerun succeeds
- [ ] 8.6 Verify log files after multi-node run: each node has .raw.log and .clean.log with correct content
- [ ] 8.7 Verify log API returns correct content after rerun (old log truncated, new log present)
