# External Integrations

**Analysis Date:** 2026-03-23

## APIs & External Services

**Claude/Anthropic:**

- Anthropic Claude API - AI agent execution via spawned CLI processes
  - SDK/Client: CLI invocation (e.g., `claude --dangerously-skip-permissions`)
  - Auth: `ANTHROPIC_API_KEY` environment variable (injected into node-pty shell)
  - Usage: Each workflow node executes a CLI command that may invoke Claude; API key is made available to the spawned process

**Git Operations:**

- Git - Team repository cloning (source: 'git' in Team.sourceMeta)
  - Implementation: Child process execution via `child_process.spawn('git', ['clone', gitUrl])`
  - Auth: SSH or HTTPS (SSH key support is TODO-5, currently HTTPS only)
  - Usage: Teams can be created from Git repositories (`POST /teams` with `source: 'git'`)

## Data Storage

**Databases:**

- MongoDB 7.x
  - Connection: `MONGODB_URI` env var (default: `mongodb://127.0.0.1:27017/oteam`)
  - Client: Mongoose 8.x ODM
  - Collections: `teams`, `workflows`, `runs`
  - Indexes: slug (unique on teams), isTemplate (sparse on workflows), runId (unique on runs), createdAt (TTL optional on runs)

**File Storage:**

- Local filesystem only (DATA_ROOT)
  - Teams directory: `DATA_ROOT/teams/{team-slug}/` (contains extracted team files or symlink target)
  - Runs directory: `DATA_ROOT/runs/{YYYY-MM-DD-NNN}/workspace/` (shared inter-node context)
  - Logs directory: `DATA_ROOT/runs/{YYYY-MM-DD-NNN}/logs/` (raw and clean PTY output per node)
  - Config: `DATA_ROOT/config.json` (persistent app settings)
  - Implementation: Node.js `fs` module with path traversal protection

**Caching:**

- None - System is designed for single-user local execution with minimal latency

## Authentication & Identity

**Auth Provider:**

- Custom/Optional - Single-user mode by default (no auth)
  - Implementation: Optional API key validation via `X-API-Key` header when `ANTHROPIC_API_KEY` env var is set
  - Header: `X-API-Key` (must match configured key if enabled)
  - Middleware location: `packages/server/src/middleware/auth.ts`
  - Multi-user extension: Reserved in codebase (approvedBy field in RunNode), TODO-3 for full auth system integration

**CLI Execution Context:**

- Environment-based - Claude API key injected into spawned processes
  - ANTHROPIC_API_KEY: Made available to each node's CLI process
  - Per-node overrides: `WorkflowNode.config.envOverrides` allows additional env vars per node

## Monitoring & Observability

**Error Tracking:**

- None - Local development tool; errors logged to stdout/stderr

**Logs:**

- Winston 3.x structured logging on server side
  - Log level: `LOG_LEVEL` env var (default: `info`)
  - Output: stdout/stderr (suitable for local execution; production would add file transports)
  - Per-node execution: Raw PTY output to `.raw.log`, ANSI-stripped to `.clean.log`
  - Files: `packages/server/src/logger.ts` (to be created)
  - Workspace change detection: `fs.watch` events emitted via Socket.IO

## CI/CD & Deployment

**Hosting:**

- Single machine deployment (no clustering or load balancing)
- Served from Express 4.x + Node.js 22 LTS
- Static assets: `packages/client/dist/` served via Express static middleware
- Entry point: `npm start` (runs `node packages/server/dist/index.js`)

**CI Pipeline:**

- None configured yet (reserved for Phase B - integration testing)
- Anticipated: GitHub Actions or similar for linting, testing, building before merge

**Build Pipeline:**

- npm workspaces root scripts
- `npm run build`: Compiles TypeScript in shared → server → client (order-dependent)
- `npm run dev`: Concurrently runs `npm run dev -w server` and `npm run dev -w client`
- Client build output: `packages/client/dist/` (Vite bundles React + assets)
- Server build output: `packages/server/dist/` (tsc compiles TypeScript)

## Environment Configuration

**Required env vars:**

- `MONGODB_URI` - MongoDB connection string (default: `mongodb://127.0.0.1:27017/oteam`)
- `DATA_ROOT` - File system root for teams/, runs/, logs (default: `./data`)
- `ANTHROPIC_API_KEY` - Injected into spawned CLI processes (no default; may be optional for testing)

**Optional env vars:**

- `PORT` - HTTP server port (default: `3000`)
- `BIND_HOST` - HTTP bind address (default: `127.0.0.1`)
- `UPLOAD_MAX_MB` - ZIP file size limit (default: `100` MB)
- `NODE_DEFAULT_TIMEOUT_SEC` - Node execution timeout (default: `1800` sec = 30 min)
- `LOG_LEVEL` - Winston log level: error/warn/info/debug (default: `info`)

**Secrets location:**

- `.env` file (Node root directory, loaded via dotenv 16.x)
- `config.json` at DATA_ROOT (apiKey field, weak XOR encryption - TODO-2 for production hardening)
- Never commit `.env` or `config.json` to git

## Webhooks & Callbacks

**Incoming:**

- None - This is a local tool without external event sources

**Outgoing:**

- None currently planned
- Future extension: Could emit webhooks on run completion for external CI/CD integration (not in Phase A-D scope)

## File Format Support

**Input (Team Upload):**

- ZIP archives (multipart/form-data upload) - Extracted to `DATA_ROOT/teams/{slug}/`
- Git repositories (source: 'git') - Cloned to `DATA_ROOT/teams/{slug}/`
- Local paths (source: 'local') - Symlinked or referenced from `DATA_ROOT/teams/{slug}/`
- Requirement: Each source must contain `CLAUDE.md` file (parsed for team name and metadata)

**Output (File Preview in Workspace):**

- Markdown (.md) - Rendered via react-markdown
- PDF (.pdf) - Rendered via react-pdf
- HTML (.html) - Previewed in sandboxed iframe (scripts disabled for security)
- Images (.png, .jpg, .gif, .webp, .svg) - Direct img tag rendering
- Code (.ts, .tsx, .js, .py, .go, .rs, .sql, etc.) - Syntax highlighted via react-syntax-highlighter
- CSV (.csv) - Parsed and displayed as table
- Plain text (.txt, .log) - Monospace rendering
- Fallback: Download link for unsupported types

## Port & Network Configuration

**HTTP Server:**

- Port: `PORT` env var (default: `3000`)
- Bind: `BIND_HOST` env var (default: `127.0.0.1` - localhost only)
- Endpoints: `http://127.0.0.1:3001/api/v1/*` (REST API)
- Static files: `http://127.0.0.1:3001/*` (React app)
- Socket.IO: WebSocket upgrade on same port

**Database:**

- MongoDB: `MONGODB_URI` env var (default: `mongodb://127.0.0.1:27017/oteam`)
- Mongoose auto-connects on server startup

**PTY Processes:**

- Each node spawns a local shell process (no network)
- Inherits parent Node process environment
- Communicates via file descriptor pipes (internal)

## Process Management

**Workflow Execution:**

- Single node-pty process per active node (one at a time in linear pipeline)
- Multiple concurrent runs allowed (each run has independent PTY processes)
- Process lifecycle:
  1. Spawn: `nodePty.spawn(shell, ['-c', command], options)`
  2. Run: Capture PTY output, 80ms batch to Socket.IO
  3. Monitor: Timeout handler (SIGTERM after timeout_sec, SIGKILL after 5 sec)
  4. Exit: Capture exit code, write final log, emit node:state event
- tree-kill: Recursively terminates process tree on cancel/timeout

## Data Synchronization

**Real-time Updates:**

- Socket.IO events (80ms batched PTY output)
- Event types: `run:state`, `run:node:state`, `pty:output`, `workspace:change`, `run:complete`
- Room structure: `run:{runId}` for workflow-level events, `run:{runId}:node:{nodeId}` for PTY output
- Reconnection: Client re-subscribes to rooms and calls REST API to catch up logs (offset-based tail)

**Persistence:**

- MongoDB documents immediately updated for state changes (async writes)
- File system writes (logs, workspace) are synchronous to ensure data durability
- Config changes persisted to `config.json` (disk sync)

---

_Integration audit: 2026-03-23_
