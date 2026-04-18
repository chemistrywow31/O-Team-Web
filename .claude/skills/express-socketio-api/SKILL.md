---
name: express-socketio-api
description: Express 4.x REST API + Socket.IO 4.x real-time event patterns for O-Team backend
metadata:
  author: o-team
  version: "1.0"
  stack: "Express 4.x, Socket.IO 4.x, express-validator 7.x, cors 2.x, winston 3.x"
---

# Express + Socket.IO API Skill

Backend API and real-time communication patterns for O-Team.

## Stack Versions

- Express 4.x — HTTP API server
- Socket.IO 4.x — WebSocket bidirectional communication
- express-validator 7.x — Request validation
- cors 2.x — Cross-origin configuration
- winston 3.x — Structured logging
- dotenv 16.x — Environment variable loading

## API Architecture

### Base URL & Versioning

```
Base URL: http://127.0.0.1:3001/api/v1
Content-Type: application/json
```

URL path versioning (`/api/v1/`). Parallel run on v2 upgrade — no forced client migration.

### Unified Error Response

```typescript
interface ErrorResponse {
  error: string; // Machine-readable code: "TEAM_NOT_FOUND"
  message: string; // Human-readable description
  details?: unknown; // express-validator errors etc.
}
```

### Router Structure

```
packages/server/src/api/
├── teams.router.ts        // /api/v1/teams
├── workflows.router.ts    // /api/v1/workflows
├── runs.router.ts         // /api/v1/runs
└── config.router.ts       // /api/v1/config
```

## REST Endpoints Reference

### Teams API

| Method | Path           | Purpose                          |
| ------ | -------------- | -------------------------------- |
| GET    | /teams         | List all teams                   |
| POST   | /teams         | Upload team (ZIP/Git/Local)      |
| GET    | /teams/:teamId | Team details + full CLAUDE.md    |
| DELETE | /teams/:teamId | Delete team + filesystem cleanup |

POST /teams supports multipart/form-data (ZIP) and application/json (git/local).

### Workflows API

| Method | Path                   | Purpose                           |
| ------ | ---------------------- | --------------------------------- |
| GET    | /workflows             | List workflows (?isTemplate=true) |
| POST   | /workflows             | Create workflow                   |
| GET    | /workflows/:workflowId | Get workflow                      |
| PUT    | /workflows/:workflowId | Full replace update               |
| DELETE | /workflows/:workflowId | Delete workflow                   |

409 `WORKFLOW_HAS_ACTIVE_RUN` when modifying/deleting with active runs.

### Runs API

`:runId` = `Run.runId` field (`YYYY-MM-DD-NNN` format), NOT MongoDB `_id`.

| Method | Path                               | Purpose                                          |
| ------ | ---------------------------------- | ------------------------------------------------ |
| GET    | /runs                              | List runs (?workflowId, ?state, ?limit, ?offset) |
| POST   | /runs                              | Create and start new run                         |
| GET    | /runs/:runId                       | Run details with all node states                 |
| POST   | /runs/:runId/nodes/:nodeId/approve | Approve PAUSED_FOR_REVIEW node                   |
| POST   | /runs/:runId/nodes/:nodeId/rerun   | Rerun ERROR/COMPLETE node                        |
| POST   | /runs/:runId/cancel                | Cancel running pipeline                          |
| GET    | /runs/:runId/nodes/:nodeId/log     | Get node log (?type=clean\|raw, ?offset, ?limit) |
| GET    | /runs/:runId/workspace             | Workspace directory tree                         |
| GET    | /runs/:runId/workspace/file        | File content (?path=relative/path)               |
| POST   | /runs/:runId/nodes/:nodeId/chat    | Send message to chat PTY                         |

## Input Validation Patterns

```typescript
import { body, param, query } from "express-validator";

// Common rules
const rules = {
  name: body("name").isString().notEmpty().isLength({ max: 200 }),
  gitUrl: body("gitUrl").isURL({ protocols: ["https"] }),
  localPath: body("localPath").custom((v) => path.isAbsolute(v)),
  timeoutSeconds: body("timeoutSeconds").isInt({ min: 60, max: 86400 }),
  chatMessage: body("message").isString().notEmpty().isLength({ max: 10000 }),
};
```

## Socket.IO Patterns

### Room Design

```
namespace: / (default)
rooms:
  run:{runId}                    — subscribe to full run events
  run:{runId}:node:{nodeId}      — subscribe to specific node PTY output (high frequency)
```

### Client → Server Events

```typescript
socket.emit("join", { room: "run:YYYY-MM-DD-001" });
socket.emit("leave", { room: "run:YYYY-MM-DD-001" });
```

### Server → Client Events

```typescript
// Run-level (room: run:{runId})
'run:state'          — RunState change
'run:node:state'     — NodeState change
'run:complete'       — Run finished
'workspace:change'   — File add/change/unlink

// Node PTY output (room: run:{runId}:node:{nodeId}, 80ms batch)
'pty:output'         — { nodeId, source: 'pty'|'chat', data: string }

// Reconnection
'catchup:required'   — { nodeId, logOffset }
```

### Reconnect Strategy

1. Socket.IO built-in exponential backoff
2. On reconnect: client calls `GET /runs/:runId/nodes/:nodeId/log?offset={lastOffset}` to catch up
3. Server emits `catchup:required` after reconnect
4. Disconnection gap covered by `.clean.log` on disk

## Security Patterns

### Network Binding

Default bind `127.0.0.1:3001`. Override with `BIND_HOST` env var.

```typescript
if (process.env.BIND_HOST === "0.0.0.0") {
  logger.warn("Server is binding to 0.0.0.0. Ensure firewall rules are properly configured.");
}
```

### Path Traversal Prevention

```typescript
function safeWorkspacePath(workspaceRoot: string, relPath: string): string {
  const resolved = path.resolve(workspaceRoot, relPath);
  if (!resolved.startsWith(workspaceRoot + path.sep)) {
    throw new AppError("PATH_TRAVERSAL_DETECTED", 400);
  }
  return resolved;
}
```

### Authentication

Initial: no auth (single-user local tool). Reserved `X-API-Key` header for future use. When `API_KEY` env var is set, enable validation.

## Anti-Patterns

- Never return API key in any response, log, or WebSocket event
- Never allow path traversal in workspace file endpoints
- Never skip express-validator on any endpoint accepting user input
- Never use `0.0.0.0` binding without logging a warning
