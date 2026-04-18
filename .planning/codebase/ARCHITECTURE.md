# Architecture

**Analysis Date:** 2026-03-23

## Pattern Overview

**Overall:** Monolithic Node.js Application with Frontend-Backend Separation

O-Team is a single-host workflow orchestration system built as a Node.js monolith with an npm workspaces structure. The architecture follows a three-tier pattern:

- **Presentation**: React 18 + Vite frontend with Canvas-based UI
- **Application**: Express 4.x REST API + Socket.IO real-time layer
- **Persistence**: MongoDB 7.x for metadata + filesystem for team code and execution logs

**Key Characteristics:**

- Modular monorepo structure (`packages/shared`, `packages/server`, `packages/client`)
- Real-time communication via WebSocket (Socket.IO) for PTY streaming and run updates
- Workflow state machine driven by Orchestrator (event-driven runner)
- Multi-language agent execution via node-pty (spawns CLI processes)
- File-based execution workspace with shared global context across pipeline nodes

## Layers

**Presentation Layer:**

- Purpose: Interactive UI for team management, workflow design, and execution monitoring
- Location: `packages/client/src/`
- Contains: React components, pages, stores (Zustand), routing (react-router-dom)
- Depends on: Express REST API, Socket.IO WebSocket connection
- Used by: Web browser (end user)

**Application/API Layer:**

- Purpose: HTTP endpoints for CRUD operations on teams/workflows/runs, WebSocket event broker, workflow execution orchestration
- Location: `packages/server/src/api/`, `packages/server/src/services/`, `packages/server/src/runner/`
- Contains: Express route handlers, business logic services, workflow state machine, PTY lifecycle management
- Depends on: MongoDB (Mongoose), filesystem, node-pty, Socket.IO
- Used by: React frontend, CLI processes (indirect via workspace)

**Data Layer:**

- Purpose: Persistent storage of teams, workflows, runs; file storage for team code and logs
- Location: MongoDB collection schemas + `DATA_ROOT` filesystem
- Contains: Mongoose models (Team, Workflow, Run), directories (teams/, runs/, templates/)
- Depends on: MongoDB driver, Node.js fs module
- Used by: Application layer services

## Data Flow

**Workflow Execution (Main Flow):**

1. User clicks "Run" in UI → `POST /api/v1/runs` (creates Run document, state = PENDING)
2. Socket.IO: Client joins room `run:{runId}` and node-specific room `run:{runId}:node:{nodeId}`
3. Server: `RunnerService.start(runId)` begins orchestration
4. For each node in workflow (sequential execution):
   - Update `node.state = RUNNING` → emit `run:node:state` event
   - `PTYManager.spawn()` launches CLI process with `node-pty`
   - PTY stdout is piped to two destinations:
     - Real-time streaming: 80ms buffer → Socket.IO `run:{runId}:node:{nodeId}:output` → xterm.js in browser
     - Persistent logging: strip ANSI codes → `.clean.log` file; raw bytes → `.raw.log` file
   - CLI process runs to completion (timeout or normal exit)
   - `node.exitCode` captured; if exit ≠ 0, node.state = ERROR (awaits human decision)
   - If exit = 0 and `node.autoProceed = true`: node.state = COMPLETE → automatically proceed to next node
   - If exit = 0 and `node.autoProceed = false`: node.state = PAUSED_FOR_REVIEW → emit `run:paused` → UI shows approval button
   - Human approves (POST `/api/v1/runs/:runId/nodes/:nodeId/approve`) → runner resumes with next node
5. Final node completes → run.state = COMPLETE → emit `run:complete`
6. Workspace directory contains all node outputs (shared across nodes)

**State Management:**

- Run/Node states stored in MongoDB (document-oriented)
- Execution state maintained in-memory during active runs (RunnerService instance)
- Client state managed via Zustand stores (CurrentRun, WorkflowEditor, etc.)

## Key Abstractions

**Team:**

- Purpose: Represents a single AI agent team (uploaded as ZIP/Git/local path)
- Examples: `packages/server/src/models/Team.ts`, `packages/shared/src/types/Team.ts`
- Pattern: Mongoose model with denormalized metadata (agentCount, claudeMdPreview). Slug is unique identifier.

**Workflow:**

- Purpose: Directed acyclic graph (DAG) of execution nodes and edges
- Examples: `packages/server/src/models/Workflow.ts`, `packages/shared/src/types/Workflow.ts`
- Pattern: Node-edge representation using @xyflow/react. Nodes define command, working directory, permissions. Edges define execution order.

**Run:**

- Purpose: Immutable snapshot of a workflow execution with current state and logs
- Examples: `packages/server/src/models/Run.ts`, `packages/shared/src/types/Run.ts`
- Pattern: Contains embedded `workflowSnapshot` (frozen copy to prevent retroactive workflow changes affecting history). Each node has log paths and state.

**Orchestrator / RunnerService:**

- Purpose: State machine that orchestrates sequential node execution
- Examples: `packages/server/src/runner/RunnerService.ts`, `packages/server/src/runner/PTYManager.ts`
- Pattern: Event-driven runner that polls node states, spawns processes, captures exit codes, and decides whether to proceed/pause/error.

**FileService:**

- Purpose: Abstraction for workspace navigation, file reading (with preview type detection), team unpacking
- Examples: `packages/server/src/services/FileService.ts`
- Pattern: Encapsulates filesystem operations with path traversal protection, MIME type detection, and encoding handling.

## Entry Points

**Backend Server:**

- Location: `packages/server/src/index.ts` (or `server.ts`)
- Triggers: `npm run dev:server` or `npm start`
- Responsibilities: Initialize Express app, Socket.IO server, MongoDB connection, start listening on port 3000

**Frontend Development:**

- Location: `packages/client/src/main.tsx` or `packages/client/index.html`
- Triggers: `npm run dev:client` (Vite dev server on port 5174)
- Responsibilities: Bootstrap React app, connect Socket.IO client, initialize Zustand stores

**Workflow Execution (Programmatic):**

- Location: `packages/server/src/runner/RunnerService.ts` method `start(runId)`
- Triggers: POST `/api/v1/runs` endpoint
- Responsibilities: Load Run document, iterate nodes, spawn processes, manage PTY lifecycle, emit socket events

**CLI Process Execution:**

- Location: invoked via `node-pty` from RunnerService
- Triggers: Runner state machine enters RUNNING state for a node
- Responsibilities: Execute node.config.command with node.config.envOverrides, capture stdout/stderr, exit cleanly

## Error Handling

**Strategy:** Multi-layered with human-in-the-loop intervention for non-zero exits

**Patterns:**

- **HTTP Layer**: Express middleware catches errors, returns `ErrorResponse { error: "CODE", message: "Human readable", details?: {...} }`
- **Service Layer**: Business logic catches and wraps errors with context (e.g., `new ServiceError("TEAM_NOT_FOUND")`)
- **Runner Layer**: Node exit code ≠ 0 → pause and await human approval (socket event `run:paused`, node.state = PAUSED_FOR_REVIEW)
- **Database Layer**: Mongoose validation errors caught and formatted as HTTP 400
- **Socket.IO Layer**: Emit `error` event on connection failures; client reconnects with exponential backoff
- **PTY Layer**: Process timeout triggers SIGTERM; if still running after grace period, SIGKILL; captured as error exit code

**Validation:**

- Input validation on all REST endpoints using `express-validator`
- Mongoose schema validation for document structure
- Path traversal detection in FileService (reject `../` patterns)

## Cross-Cutting Concerns

**Logging:**

- Backend: Winston structured logging (JSON format for production, pretty-print for dev)
- Frontend: console API (no persistent logging)
- Execution logs: Node.js stdout/stderr captured to `.raw.log` and `.clean.log` files per node

**Authentication:**

- Initial version: Single-user, localhost-only (no auth required)
- Placeholder: `X-API-Key` header support (enabled when `API_KEY` env var set)
- Future: Session/JWT tokens for multi-user mode

**Error Tracking:**

- Local: Error stacks logged via Winston
- Cloud: Placeholder for Sentry integration (not yet implemented)

**File Access Control:**

- Read/Write permissions specified per node via `readPaths` and `writePaths` glob patterns
- Workspace root shared globally (all nodes can read/write)
- Team directory (DATA_ROOT/teams/{slug}/) read-only to CLI processes

---

_Architecture analysis: 2026-03-23_
