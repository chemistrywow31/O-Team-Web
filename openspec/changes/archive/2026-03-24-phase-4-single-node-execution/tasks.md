## 1. Run Creation API & Data Layer

- [ ] 1.1 Create packages/server/src/services/run-service.ts — generateRunId() function: query today's max runId, return YYYY-MM-DD-NNN format
- [ ] 1.2 Create packages/server/src/services/run-service.ts — createRun(workflowId, mode) function: validate workflow exists, check no active run, snapshot workflow, create RunNodes from topological sort, create workspace dir, save Run document
- [ ] 1.3 Create packages/server/src/services/run-service.ts — getRunById(runId) function: query Run by runId, return Run or null
- [ ] 1.4 Create packages/server/src/api/runs.router.ts — POST /api/v1/runs endpoint with express-validator (workflowId required), call run-service.createRun, return 201 with run
- [ ] 1.5 Create packages/server/src/api/runs.router.ts — GET /api/v1/runs/:runId endpoint, call run-service.getRunById, return 200 or 404
- [ ] 1.6 Register runs router in packages/server/src/index.ts Express app
- [ ] 1.7 Write unit tests for generateRunId() (first run of day, multiple runs, date boundary)
- [ ] 1.8 Write unit tests for createRun() (success, workflow not found, already running, snapshot correctness)
- [ ] 1.9 Write integration tests for POST /api/v1/runs and GET /api/v1/runs/:runId endpoints

## 2. PTY Manager

- [ ] 2.1 Create packages/server/src/runner/pty-manager.ts — PTYManager class with spawn(config) method: node-pty spawn with shell -c command, xterm-256color, cols 220, rows 50
- [ ] 2.2 Implement PTYManager environment variable merging: process.env + envOverrides + ANTHROPIC_API_KEY + FORCE_COLOR=1
- [ ] 2.3 Implement 80ms batch flush: accumulate stdout data in buffer, flush on 80ms interval, skip empty buffers
- [ ] 2.4 Implement dual-track log writing: raw.log (fs.WriteStream append) and clean.log (strip-ansi + fs.WriteStream append)
- [ ] 2.5 Implement PTY exit handler: flush remaining buffer, close WriteStreams, clear batch timer, invoke exit callback with exit code
- [ ] 2.6 Implement PTYManager.kill() method for external termination (used by cancel/timeout in Phase 5)
- [ ] 2.7 Write unit tests for PTYManager (spawn config, batch flush timing, log writing, exit cleanup, environment merging)

## 3. Workflow Runner (Single Node)

- [ ] 3.1 Create packages/server/src/runner/workflow-runner.ts — WorkflowRunner class (singleton service) with start(runId) method
- [ ] 3.2 Implement start(runId): load Run from DB, update Run state to RUNNING, create workspace dir, call startNode for first node
- [ ] 3.3 Implement startNode(run, nodeIndex): update RunNode state to RUNNING, emit run:node:state via Socket.IO, spawn PTY via PTYManager
- [ ] 3.4 Implement PTY output callback: emit pty:output to node Socket.IO room
- [ ] 3.5 Implement PTY exit callback: if exit code 0 + autoProceed → COMPLETE; if exit code 0 + !autoProceed → PAUSED_FOR_REVIEW; if exit ≠ 0 → ERROR. Update RunNode and Run state in DB, emit Socket.IO events
- [ ] 3.6 Write unit tests for WorkflowRunner (start flow, node state transitions, exit code handling, autoProceed logic)

## 4. Socket.IO Event Layer

- [ ] 4.1 Extend packages/server/src/socket/index.ts — add Socket.IO room join/leave handlers for run:{runId} and run:{runId}:node:{nodeId} patterns
- [ ] 4.2 Create packages/server/src/socket/run-events.ts — helper functions: emitRunState(io, runId, state), emitNodeState(io, runId, nodeId, state), emitPtyOutput(io, runId, nodeId, data)
- [ ] 4.3 Wire WorkflowRunner to use run-events.ts for all Socket.IO emissions
- [ ] 4.4 Write unit tests for Socket.IO event emission (room targeting, event payload format)

## 5. Frontend Run Store & Socket Integration

- [ ] 5.1 Implement packages/client/src/stores/runStore.ts — activeRun state, startRun(workflowId, mode) action calling POST /api/v1/runs
- [ ] 5.2 Implement runStore handleNodeStateUpdate(event) — update specific node state in activeRun
- [ ] 5.3 Implement runStore handleRunComplete(event) — update activeRun overall state
- [ ] 5.4 Create packages/client/src/hooks/useRunSocket.ts — custom hook: connect Socket.IO, join run/node rooms, wire events to runStore actions, cleanup on unmount
- [ ] 5.5 Write unit tests for runStore (startRun, handleNodeStateUpdate, handleRunComplete)

## 6. Canvas Execution Mode

- [ ] 6.1 Add execution mode state to workflowStore or uiStore (isExecutionMode boolean)
- [ ] 6.2 Modify Canvas component to disable all editing interactions (drag, add, delete, connect) when isExecutionMode is true
- [ ] 6.3 Create packages/client/src/components/canvas/ExecutionNodeOverlay.tsx — overlay component showing RunNode state on canvas nodes (PENDING/RUNNING/COMPLETE/ERROR/PAUSED_FOR_REVIEW visual indicators)
- [ ] 6.4 Implement RUNNING state animation (pulse/glow using --color-acid)
- [ ] 6.5 Wire run:node:state events to update node overlay states in real-time
- [ ] 6.6 Write unit tests for execution mode toggle and node state rendering

## 7. Execution Panel & Terminal

- [ ] 7.1 Create packages/client/src/components/execution/ExecutionPanel.tsx — bottom panel (40vh height), shown only during execution mode
- [ ] 7.2 Create packages/client/src/components/execution/TerminalTab.tsx — xterm.js terminal component with theme config (background #0D0D0D, foreground #E0E0E0, cursor #C8FF00), JetBrains Mono 13px, disableStdin, scrollback 10000
- [ ] 7.3 Wire TerminalTab to useRunSocket — receive pty:output events, write to xterm.js instance
- [ ] 7.4 Implement node selection: clicking canvas node switches Terminal to that node's output (leave old node room, join new node room)
- [ ] 7.5 Implement auto-follow: when new node starts RUNNING, auto-switch Terminal to that node
- [ ] 7.6 Write unit tests for ExecutionPanel visibility and TerminalTab socket integration

## 8. Execution Mode Toggle UI

- [ ] 8.1 Create packages/client/src/components/canvas/RunControls.tsx — Run button + Full-Auto / Step-by-Step toggle
- [ ] 8.2 Implement Full-Auto mode: set all nodes autoProceed=true when creating run
- [ ] 8.3 Implement Step-by-Step mode: set all nodes autoProceed=false when creating run
- [ ] 8.4 Wire RunControls to runStore.startRun() with selected mode
- [ ] 8.5 Disable RunControls during active run (prevent double-start)
- [ ] 8.6 Write unit tests for RunControls mode selection and run trigger

## 9. Integration Verification

- [ ] 9.1 Write end-to-end test: create workflow with single node (echo command), start run in Full-Auto mode, verify node COMPLETE and terminal output received
- [ ] 9.2 Write end-to-end test: start run in Step-by-Step mode, verify node reaches PAUSED_FOR_REVIEW after exit code 0
- [ ] 9.3 Write end-to-end test: node with failing command (exit 1), verify ERROR state and errorMessage propagation
- [ ] 9.4 Verify dual-track log files exist and contain correct content after run completion
