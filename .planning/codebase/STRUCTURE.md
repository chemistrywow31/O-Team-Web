# Codebase Structure

**Analysis Date:** 2026-03-23

## Directory Layout

```
O-Team/
├── .claude/                    # Agent configuration and rules (D-Team framework)
│   ├── agents/                 # Agent role definitions
│   │   ├── tech-lead.md
│   │   ├── spec/              # Requirements & design agents
│   │   │   ├── product-manager.md
│   │   │   └── architect.md
│   │   ├── core/              # Development agents
│   │   │   ├── backend-engineer.md
│   │   │   ├── frontend-engineer.md
│   │   │   └── devops-engineer.md
│   │   ├── quality/           # Review & QA agents
│   │   │   ├── code-reviewer.md
│   │   │   ├── security-reviewer.md
│   │   │   ├── qa-engineer.md
│   │   │   └── process-reviewer.md
│   │   └── tools/             # Utility agents
│   │       ├── build-resolver.md
│   │       ├── e2e-runner.md
│   │       ├── refactor-cleaner.md
│   │       └── doc-updater.md
│   ├── rules/                 # D-Team workflow rules
│   │   ├── context-management.md
│   │   ├── fix-first-review.md
│   │   ├── openspec-workflow.md
│   │   ├── tdd-enforcement.md
│   │   ├── worklog.md
│   │   └── wtf-likelihood.md
│   ├── skills/                # Agent capability modules (TBD)
│   └── commands/              # Custom CLI commands (TBD)
├── .planning/                 # Execution planning and analysis
│   ├── codebase/              # Codebase documentation (this directory)
│   │   ├── ARCHITECTURE.md    # System design
│   │   ├── STRUCTURE.md       # (this file) Directory layout
│   │   ├── STACK.md           # (tech focus)
│   │   ├── INTEGRATIONS.md    # (tech focus)
│   │   ├── CONVENTIONS.md     # (quality focus)
│   │   ├── TESTING.md         # (quality focus)
│   │   └── CONCERNS.md        # (concerns focus)
│   ├── phases/                # Phase execution plans (GSD output)
│   │   └── NN-LABEL-PLAN.md
│   └── STATE.md               # Execution state tracking
├── openspec/                  # OpenSpec specification framework
│   ├── config.yaml            # OpenSpec configuration
│   ├── specs/                 # Core capability specifications
│   ├── changes/               # Change tracking
│   │   ├── archive/           # Completed changes
│   │   └── {change-name}/     # In-progress change artifacts
│   │       ├── proposal.md
│   │       ├── specs/
│   │       ├── design.md
│   │       └── tasks.md
│   └── (TBD: specs from PM + architect)
├── packages/                  # npm workspaces monorepo
│   ├── shared/                # Shared types & constants (TypeScript)
│   │   ├── src/
│   │   │   ├── types/         # Interface definitions
│   │   │   │   ├── Team.ts
│   │   │   │   ├── Workflow.ts
│   │   │   │   ├── Run.ts
│   │   │   │   └── index.ts
│   │   │   └── constants/     # Shared constants
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── server/                # Express + Socket.IO backend
│   │   ├── src/
│   │   │   ├── index.ts       # Entry point: app initialization
│   │   │   ├── api/           # Route handlers
│   │   │   │   ├── teams.ts
│   │   │   │   ├── workflows.ts
│   │   │   │   ├── runs.ts
│   │   │   │   ├── config.ts
│   │   │   │   └── index.ts   # Router composition
│   │   │   ├── services/      # Business logic layer
│   │   │   │   ├── TeamService.ts
│   │   │   │   ├── WorkflowService.ts
│   │   │   │   ├── RunService.ts
│   │   │   │   ├── FileService.ts
│   │   │   │   └── ConfigService.ts
│   │   │   ├── models/        # Mongoose schemas
│   │   │   │   ├── Team.ts
│   │   │   │   ├── Workflow.ts
│   │   │   │   ├── Run.ts
│   │   │   │   └── index.ts
│   │   │   ├── runner/        # Workflow execution engine
│   │   │   │   ├── RunnerService.ts    # State machine orchestrator
│   │   │   │   ├── PTYManager.ts       # Process lifecycle
│   │   │   │   ├── WorkflowExecutor.ts # (TBD) Node execution logic
│   │   │   │   └── index.ts
│   │   │   ├── socket/        # Socket.IO event handlers
│   │   │   │   ├── handlers.ts
│   │   │   │   └── rooms.ts
│   │   │   ├── middleware/    # Express middleware
│   │   │   │   ├── auth.ts    # API key verification (placeholder)
│   │   │   │   ├── validation.ts
│   │   │   │   └── errorHandler.ts
│   │   │   ├── utils/         # Utilities
│   │   │   │   ├── logger.ts  # Winston logger
│   │   │   │   ├── errors.ts  # Error classes
│   │   │   │   └── paths.ts   # Path helpers (DATA_ROOT)
│   │   │   └── config/        # Configuration
│   │   │       └── index.ts   # Loads env vars, config.json
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── .env.example
│   └── client/                # React + Vite frontend
│       ├── src/
│       │   ├── main.tsx        # Vite entry point
│       │   ├── App.tsx         # Root component
│       │   ├── index.css       # Global styles
│       │   ├── pages/          # Route pages
│       │   │   ├── TeamsPage.tsx
│       │   │   ├── CanvasPage.tsx (Workflow editor)
│       │   │   ├── RunsPage.tsx
│       │   │   ├── RunDetailPage.tsx
│       │   │   └── ConfigPage.tsx (System settings)
│       │   ├── components/     # Reusable UI components
│       │   │   ├── TeamLibrary.tsx (React Flow panel)
│       │   │   ├── Canvas.tsx  (@xyflow/react editor)
│       │   │   ├── ExecutionPanel.tsx
│       │   │   ├── Terminal.tsx (xterm.js wrapper)
│       │   │   ├── FilePreview.tsx
│       │   │   ├── WorkspaceTree.tsx
│       │   │   └── common/     # Shared UI primitives
│       │   ├── stores/         # Zustand state management
│       │   │   ├── useCurrentRun.ts
│       │   │   ├── useWorkflowEditor.ts
│       │   │   ├── useFilePreview.ts
│       │   │   └── index.ts
│       │   ├── hooks/          # Custom React hooks
│       │   │   ├── useSocket.ts (Socket.IO connection)
│       │   │   ├── usePTYStream.ts (Terminal output streaming)
│       │   │   └── index.ts
│       │   ├── api/            # HTTP client
│       │   │   ├── client.ts   (axios/fetch instance)
│       │   │   ├── teams.ts
│       │   │   ├── workflows.ts
│       │   │   ├── runs.ts
│       │   │   └── index.ts
│       │   └── types/          # Frontend type extensions (optional)
│       ├── public/             # Static assets
│       ├── index.html
│       ├── package.json
│       ├── vite.config.ts
│       └── tsconfig.json
├── main.go                     # Placeholder: Go entry point (unused)
├── go.mod                      # Go module file (unused)
├── CLAUDE.md                   # D-Team framework definition
├── o-team-technical-spec.md    # Full technical specification
├── package.json                # Root workspace manifest
├── tsconfig.json               # Root TypeScript config
├── README.md                   # (TBD) Project overview
├── .gitignore                  # Git exclusions
├── .git/                       # Version control
└── data/                       # DATA_ROOT (runtime generated, gitignored)
    ├── teams/                  # Extracted team directories
    │   └── {team-slug}/        # One per uploaded team
    ├── runs/                   # Execution runs
    │   └── YYYY-MM-DD-NNN/     # One per run (date + sequence number)
    │       ├── workspace/      # Global context across nodes
    │       └── logs/           # Node execution logs
    │           ├── {nodeId}.raw.log
    │           └── {nodeId}.clean.log
    ├── templates/              # Workflow templates backup (optional)
    ├── config.json             # Runtime configuration
    └── mongodb/                # MongoDB data (if local dev)
```

## Directory Purposes

**`.claude/`:**
- Purpose: D-Team (Dev Team) configuration—agent definitions, workflow rules, and capability modules
- Contains: Agent role descriptors (PM, Architect, Engineers, Reviewers), enforcement rules for TDD/code review/context management
- Key files: `agents/tech-lead.md` (coordinator), `rules/context-management.md` (isolation rules), `rules/tdd-enforcement.md` (test requirements)

**`.planning/`:**
- Purpose: GSD execution artifacts—codebase analysis, phase plans, and execution state
- Contains: ARCHITECTURE.md, STRUCTURE.md, phase execution plans, execution state tracker
- Key files: `.planning/STATE.md` (tracks ongoing work), `.planning/phases/` (per-phase detailed plans)

**`openspec/`:**
- Purpose: Specification and design artifacts—requirements, designs, and change history
- Contains: Core specs per capability, per-change proposals/specs/design, change archive
- Key files: `config.yaml` (OpenSpec settings), `specs/` (active specs), `changes/archive/` (completed changes)

**`packages/shared/`:**
- Purpose: Shared type definitions and constants used across server and client
- Contains: TypeScript interfaces for Team, Workflow, Run, error codes
- Key files: `src/types/index.ts` (type exports), `src/constants/` (shared constants)

**`packages/server/`:**
- Purpose: Express + Socket.IO backend—REST API, WebSocket events, workflow execution
- Contains: HTTP route handlers, business logic services, Mongoose models, PTY execution engine
- Key files: `src/index.ts` (entry point), `src/runner/RunnerService.ts` (orchestrator), `src/api/` (endpoint handlers)

**`packages/client/`:**
- Purpose: React + Vite frontend—UI for team management, workflow design, execution monitoring
- Contains: React pages/components, Zustand stores, Socket.IO hooks, HTTP API client
- Key files: `src/main.tsx` (entry point), `src/pages/CanvasPage.tsx` (workflow editor), `src/hooks/useSocket.ts` (real-time connection)

**`data/` (gitignored runtime directory):**
- Purpose: File system storage for teams, runs, logs, and configuration
- Contains: Team directories (unzipped), run workspaces, execution logs, config.json
- Key pattern: `teams/{team-slug}/` (one per uploaded team), `runs/YYYY-MM-DD-NNN/` (one per execution)

## Key File Locations

**Entry Points:**
- `packages/server/src/index.ts`: Backend startup (Express + Socket.IO initialization, MongoDB connection)
- `packages/client/src/main.tsx`: Frontend bootstrap (React mount, Zustand initialization)
- `package.json` (root): npm workspaces configuration, dev/build scripts

**Configuration:**
- `.env` or `.env.local` (gitignored): Environment variables (MONGODB_URI, API_KEY, DATA_ROOT, PORT)
- `openspec/config.yaml`: OpenSpec schema and artifact rules
- `data/config.json`: Runtime configuration (uploadMaxMb, dataRoot, timeouts)

**Core Logic:**
- `packages/server/src/runner/RunnerService.ts`: Workflow state machine and orchestration
- `packages/server/src/runner/PTYManager.ts`: node-pty process lifecycle management
- `packages/server/src/services/`: Business logic (Team, Workflow, Run, File management)
- `packages/client/src/pages/CanvasPage.tsx`: Workflow editor (@xyflow/react canvas)

**Testing:**
- `packages/server/__tests__/` or `packages/server/src/**/*.test.ts` (TBD)
- `packages/client/__tests__/` or `packages/client/src/**/*.test.tsx` (TBD)
- Configuration: `vitest.config.ts` (test runner), `.env.test` (test env vars)

## Naming Conventions

**Files:**
- Services: `{Entity}Service.ts` (e.g., `TeamService.ts`, `RunnerService.ts`)
- Mongoose Models: `{Entity}.ts` (e.g., `Team.ts`, `Run.ts`)
- API Routes: `{resource}.ts` (e.g., `teams.ts`, `runs.ts`)
- React Components: PascalCase, `.tsx` extension (e.g., `Canvas.tsx`, `Terminal.tsx`)
- Hooks: `use{Feature}.ts` (e.g., `useSocket.ts`, `usePTYStream.ts`)
- Zustand Stores: `use{Store}.ts` (e.g., `useCurrentRun.ts`)
- Utilities: lowercase, `{name}.ts` (e.g., `logger.ts`, `errors.ts`)
- Tests: `{file}.test.ts` or `{file}.spec.ts`

**Directories:**
- Feature-based grouping: `api/`, `services/`, `models/`, `runner/`
- Function-based grouping for UI: `pages/`, `components/`, `stores/`, `hooks/`
- Utility grouping: `utils/`, `middleware/`, `config/`

**Database Collections:**
- Plural names: `teams`, `workflows`, `runs` (Mongoose auto-pluralizes)
- No underscores in collection names (use camelCase)

**Identifiers:**
- Team: `slug` (kebab-case, unique) as primary user-facing ID; `_id` (MongoDB ObjectId) as internal reference
- Workflow: `workflowId` or `_id` (MongoDB ObjectId)
- Run: `runId` (YYYY-MM-DD-NNN format, human-readable, unique) as primary user-facing ID; `_id` as internal reference
- Node: `nodeId` or `id` (nanoid, Canvas-compatible)

## Where to Add New Code

**New REST Endpoint:**
1. Create route handler in `packages/server/src/api/{resource}.ts`
   - Example: `GET /api/v1/teams/:teamId/agents` → add to `packages/server/src/api/teams.ts`
2. Create or extend service in `packages/server/src/services/{Entity}Service.ts` (business logic)
3. Register route in `packages/server/src/api/index.ts` (router composition)
4. Add corresponding HTTP client method in `packages/client/src/api/{resource}.ts`
5. Write tests: `packages/server/src/api/__tests__/{resource}.test.ts`

**New Workflow Feature (Canvas, State, Execution):**
1. Define interface in `packages/shared/src/types/` if needed
2. Extend `WorkflowNode.config` or add new field to `Workflow` type
3. Update Mongoose schema in `packages/server/src/models/Workflow.ts`
4. Update React components in `packages/client/src/pages/CanvasPage.tsx` or `packages/client/src/components/Canvas.tsx`
5. Update Zustand store: `packages/client/src/stores/useWorkflowEditor.ts`
6. Add validation in `packages/server/src/middleware/validation.ts` if new input

**New Execution Behavior (Node state, Runner logic):**
1. Extend `NodeState` or `RunState` union in `packages/shared/src/types/Run.ts`
2. Update state machine in `packages/server/src/runner/RunnerService.ts`
3. Add Socket.IO event handler in `packages/server/src/socket/handlers.ts` if user action required
4. Update UI in `packages/client/src/components/ExecutionPanel.tsx` to handle new state
5. Emit new event from runner: `io.to(room).emit('run:state', {...})`

**New UI Component:**
1. Create component in `packages/client/src/components/{Feature}/` with props interface
2. Add Zustand store slice in `packages/client/src/stores/` if component needs persistent state
3. Import and compose in parent page/component
4. Add tests: `packages/client/src/components/__tests__/{Feature}.test.tsx`

**Utilities:**
1. Shared utilities (types, constants): `packages/shared/src/`
2. Server-side utilities (logger, error handling): `packages/server/src/utils/`
3. Client-side utilities (API client, hooks): `packages/client/src/api/` or `packages/client/src/hooks/`

**Shared Types:**
1. Core domain types: `packages/shared/src/types/`
2. API request/response types: define in same file as service or route handler
3. Error codes: `packages/shared/src/types/errors.ts` (shared enum)

## Special Directories

**`data/` (Runtime, Gitignored):**
- Purpose: File system storage for teams, runs, logs
- Generated: Yes (created at runtime by API endpoints)
- Committed: No (in `.gitignore`)
- Structure: `teams/{slug}/`, `runs/YYYY-MM-DD-NNN/`, `templates/`, `config.json`

**`.claude/` (Team Configuration, Committed):**
- Purpose: D-Team framework—agent roles, workflow rules
- Generated: No (checked in as project configuration)
- Committed: Yes (part of project source)
- Modified by: Tech Lead (human) when updating agent definitions or rules

**`openspec/` (Specifications, Committed):**
- Purpose: OpenSpec artifacts—requirements, designs, change tracking
- Generated: Partially (proposals and specs generated by PM/Architect)
- Committed: Yes (history preserved for audit)
- Structure: `specs/` (active), `changes/` (in-progress), `changes/archive/` (completed)

---

*Structure analysis: 2026-03-23*
