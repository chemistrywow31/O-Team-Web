# Technology Stack

**Analysis Date:** 2026-03-23

## Languages

**Primary:**
- TypeScript 5.x - Full-stack type safety across server and client
- JavaScript (ES2020+) - Build scripts and Node.js runtime code

**Runtime Code:**
- Shell script (bash/zsh) - Spawned CLI processes via node-pty

## Runtime

**Environment:**
- Node.js 22 LTS - Server execution environment (Express, Socket.IO, MongoDB driver)

**Package Manager:**
- npm (workspaces) - Monorepo coordination across packages/shared, packages/server, packages/client
- Lockfile: `package-lock.json` (to be generated during project setup)

## Frameworks

**Backend:**
- Express 4.x - HTTP API server (REST endpoints under `/api/v1`)
- Socket.IO 4.x - Real-time bidirectional communication (WebSocket for PTY streaming and state events)

**Frontend:**
- React 18.x - UI component framework
- React Router 6.x - Client-side routing (`/teams`, `/canvas`, `/runs`)
- Vite 6.x - Build tool and dev server (frontend bundling)

**Testing:**
- Vitest 3.x - Unit and integration test runner (browser and server environments)

**Build/Dev:**
- concurrently - Run server and client dev servers in parallel
- nodemon - Auto-restart Node.js server on file changes
- tsx - TypeScript execution for Node.js without explicit compilation step

## Key Dependencies

**Critical:**
- Mongoose 8.x - MongoDB ODM with schema validation and query helpers
- node-pty 1.x - Pseudo-terminal management for spawning CLI processes (required for Workflow execution engine)
- tree-kill 1.x - Recursive process tree termination (used for timeout handling and cancellation)

**Frontend UI:**
- @xyflow/react 12.x - Draggable node graph canvas (Workflow builder visualization)
- xterm.js 5.x - Browser-based terminal emulator (execution output display)
- react-markdown 9.x - Markdown rendering in file preview
- react-pdf 9.x - PDF document preview
- react-syntax-highlighter 15.x - Code syntax highlighting in file preview
- Zustand 5.x - Client-side state management (team, workflow, run, UI stores)

**Backend Utilities:**
- strip-ansi 7.x - Remove ANSI escape codes from PTY output (for clean log generation)
- winston 3.x - Structured logging with configurable transports
- dotenv 16.x - Environment variable loading from .env file
- express-validator 7.x - Request body validation and sanitization
- cors 2.x - CORS middleware configuration

**Build & Code Quality:**
- ESLint 9.x - Linting and code style enforcement
- Prettier 3.x - Code formatting (consistent with team conventions)

## Configuration

**Environment:**
- `.env` file (DATA_ROOT, MONGODB_URI, ANTHROPIC_API_KEY, PORT, etc.)
- `config.json` (persisted at DATA_ROOT/config.json for runtime settings like uploadMaxMb, defaultTimeoutSeconds)
- See `o-team-technical-spec.md` Section 13.B for complete reference

**Key configs required:**
- `MONGODB_URI`: Connection string (default: `mongodb://127.0.0.1:27017/oteam`)
- `DATA_ROOT`: File system root for teams/, runs/, logs, workspace/ storage (default: `./data`)
- `ANTHROPIC_API_KEY`: API key for Claude execution (injected into node-pty processes)
- `PORT`: HTTP server port (default: `3000`)
- `BIND_HOST`: Bind address (default: `127.0.0.1` - single-user local tool)

**Build:**
- `packages/shared/tsconfig.json` - Shared TypeScript configuration
- `packages/server/tsconfig.json` - Server-specific TypeScript settings
- `packages/client/vite.config.ts` - Vite bundler configuration
- Root `package.json` - npm workspaces root with shared scripts

## Project Structure

```
o-team/
├── package.json                 ← npm workspaces root
├── .env                         ← Environment variables (gitignored)
├── packages/
│   ├── shared/                  ← TypeScript interfaces & type definitions
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/types/
│   │       ├── team.ts
│   │       ├── workflow.ts
│   │       ├── run.ts
│   │       └── api.ts
│   ├── server/                  ← Express + Socket.IO + Workflow Engine
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── nodemon.json
│   │   └── src/
│   │       ├── index.ts         ← Server entry point
│   │       ├── api/
│   │       │   ├── teams.ts
│   │       │   ├── workflows.ts
│   │       │   ├── runs.ts
│   │       │   └── config.ts
│   │       ├── services/
│   │       │   ├── TeamService.ts
│   │       │   ├── WorkflowService.ts
│   │       │   ├── RunService.ts
│   │       │   └── FileService.ts
│   │       ├── models/
│   │       │   ├── Team.ts      ← Mongoose schema
│   │       │   ├── Workflow.ts  ← Mongoose schema
│   │       │   └── Run.ts       ← Mongoose schema
│   │       ├── runner/
│   │       │   ├── WorkflowRunner.ts
│   │       │   ├── PtyManager.ts
│   │       │   └── StateManager.ts
│   │       ├── socket/
│   │       │   └── io.ts        ← Socket.IO event handlers
│   │       └── middleware/
│   │           ├── auth.ts      ← API key validation (optional)
│   │           └── errorHandler.ts
│   └── client/                  ← React + Vite frontend
│       ├── package.json
│       ├── vite.config.ts
│       ├── tsconfig.json
│       └── src/
│           ├── main.tsx         ← Client entry point
│           ├── App.tsx          ← Root component
│           ├── pages/
│           │   ├── TeamsPage.tsx
│           │   ├── CanvasPage.tsx
│           │   └── RunsPage.tsx
│           ├── components/
│           │   ├── Sidebar.tsx
│           │   ├── TeamLibrary.tsx
│           │   ├── FlowCanvas.tsx
│           │   ├── AgentNode.tsx
│           │   ├── ExecutionPanel.tsx
│           │   ├── TerminalTab.tsx
│           │   ├── PreviewTab.tsx
│           │   ├── ChatTab.tsx
│           │   └── ...
│           ├── stores/
│           │   ├── teamStore.ts    ← Zustand store
│           │   ├── workflowStore.ts
│           │   ├── runStore.ts
│           │   └── uiStore.ts
│           ├── hooks/
│           │   ├── useRunSocket.ts ← Socket.IO connection hook
│           │   └── ...
│           ├── api/
│           │   └── client.ts      ← REST API wrapper (fetch)
│           └── styles/
│               └── globals.css    ← Graffiti color system (CSS variables)
└── data/                        ← DATA_ROOT (gitignored)
    ├── teams/
    │   └── {team-slug}/         ← Extracted team folder (ZIP/git/symlink)
    ├── runs/
    │   └── YYYY-MM-DD-NNN/      ← Run workspace and logs
    │       ├── workspace/       ← Shared inter-node context
    │       └── logs/
    │           ├── {nodeId}.raw.log
    │           └── {nodeId}.clean.log
    ├── templates/               ← Backup of isTemplate=true workflows
    └── config.json              ← Persistent application config
```

## Platform Requirements

**Development:**
- Node.js 22 LTS or higher
- MongoDB 7.x running locally or remotely (connection via MONGODB_URI)
- npm 10.x or higher (workspaces support)

**Production:**
- Single machine with Node.js 22 LTS
- MongoDB 7.x instance (local or managed service)
- 2GB RAM minimum (for parallel node-pty processes)
- Writable filesystem at DATA_ROOT for teams/, runs/, logs storage

---

*Stack analysis: 2026-03-23*
