## 1. Monorepo Scaffolding

- [ ] 1.1 Create root package.json with npm workspaces (packages/shared, packages/server, packages/client) and shared scripts (dev, build, start, test, lint, format)
- [ ] 1.2 Create packages/shared/package.json with name, typescript, and declaration output config
- [ ] 1.3 Create packages/server/package.json with Express, Socket.IO, Mongoose, node-pty, and other backend dependencies
- [ ] 1.4 Create packages/client/package.json with React, Vite, react-router-dom, Zustand, @xyflow/react, xterm.js, and other frontend dependencies
- [ ] 1.5 Create .gitignore (node_modules, dist, data, .env, \*.log, .DS_Store, coverage)
- [ ] 1.6 Create .env.example with all environment variables and defaults

## 2. TypeScript Configuration

- [ ] 2.1 Create tsconfig.base.json with strict mode, ES2022 target, path aliases (@shared/\*)
- [ ] 2.2 Create packages/shared/tsconfig.json extending base, with declaration: true
- [ ] 2.3 Create packages/server/tsconfig.json extending base, with NodeNext module resolution
- [ ] 2.4 Create packages/client/tsconfig.json extending base, with jsx: react-jsx and Vite types

## 3. Shared Types

- [ ] 3.1 Create packages/shared/src/types/team.ts — Team interface with all fields
- [ ] 3.2 Create packages/shared/src/types/workflow.ts — Workflow, WorkflowNode, WorkflowEdge interfaces
- [ ] 3.3 Create packages/shared/src/types/run.ts — Run, RunNode, RunNodeLog interfaces, NodeState/RunState unions
- [ ] 3.4 Create packages/shared/src/types/api.ts — ErrorResponse interface
- [ ] 3.5 Create packages/shared/src/types/events.ts — Socket.IO event interfaces (RunStateEvent, PtyOutputEvent, etc.)
- [ ] 3.6 Create packages/shared/src/index.ts barrel export

## 4. Database Layer

- [ ] 4.1 Create packages/server/src/config/database.ts — MongoDB connection manager with connect/disconnect, error handling, exit on failure
- [ ] 4.2 Create packages/server/src/models/Team.ts — Mongoose schema with slug unique index, timestamps
- [ ] 4.3 Create packages/server/src/models/Workflow.ts — Mongoose schema with embedded WorkflowNode/Edge subdocuments, isTemplate sparse index
- [ ] 4.4 Create packages/server/src/models/Run.ts — Mongoose schema with embedded RunNode, workflowSnapshot, runId unique index, workflowId/state indexes
- [ ] 4.5 Create packages/server/src/models/index.ts barrel export

## 5. Server Foundation

- [ ] 5.1 Create packages/server/src/config/env.ts — dotenv loading, environment variable defaults, typed config export
- [ ] 5.2 Create packages/server/src/config/logger.ts — winston logger factory with JSON (prod) / pretty-print (dev) format
- [ ] 5.3 Create packages/server/src/middleware/error-handler.ts — global Express error handler returning ErrorResponse
- [ ] 5.4 Create packages/server/src/api/health.router.ts — GET /api/v1/health endpoint
- [ ] 5.5 Create packages/server/src/socket/index.ts — Socket.IO server initialization with join/leave room handlers
- [ ] 5.6 Create packages/server/src/index.ts — Express app init (CORS, JSON, routes, error handler), Socket.IO attach, MongoDB connect, listen, static file serving for production
- [ ] 5.7 Create packages/server/src/utils/data-root.ts — DATA_ROOT directory creation (teams/, runs/, templates/) at startup

## 6. Client Foundation

- [ ] 6.1 Create packages/client/vite.config.ts — Vite config with /api proxy to localhost:3001, path alias resolve
- [ ] 6.2 Create packages/client/index.html — HTML entry with Google Fonts link (Bebas Neue, JetBrains Mono, Inter)
- [ ] 6.3 Create packages/client/src/styles/global.css — CSS custom properties for Graffiti design system (colors, fonts), body/html reset
- [ ] 6.4 Create packages/client/src/main.tsx — React 18 createRoot, BrowserRouter wrap
- [ ] 6.5 Create packages/client/src/App.tsx — Layout with Sidebar + Routes (TeamsPage, CanvasPage, RunsPage placeholders)
- [ ] 6.6 Create packages/client/src/components/Sidebar.tsx — 64px fixed sidebar with nav icons and active route highlighting
- [ ] 6.7 Create packages/client/src/pages/TeamsPage.tsx — Placeholder component
- [ ] 6.8 Create packages/client/src/pages/CanvasPage.tsx — Placeholder component
- [ ] 6.9 Create packages/client/src/pages/RunsPage.tsx — Placeholder component
- [ ] 6.10 Create packages/client/src/stores/teamStore.ts — Zustand store shell with TeamStore interface
- [ ] 6.11 Create packages/client/src/stores/workflowStore.ts — Zustand store shell with WorkflowStore interface
- [ ] 6.12 Create packages/client/src/stores/runStore.ts — Zustand store shell with RunStore interface
- [ ] 6.13 Create packages/client/src/stores/uiStore.ts — Zustand store shell with UIStore interface

## 7. Dev Toolchain

- [ ] 7.1 Create eslint.config.js (ESLint 9.x flat config) with TypeScript parser and project rules
- [ ] 7.2 Create .prettierrc with project settings (printWidth 100, double quotes, trailing comma es5)
- [ ] 7.3 Create vitest.workspace.ts — Vitest workspace config for all 3 packages
- [ ] 7.4 Create packages/server/vitest.config.ts — node environment
- [ ] 7.5 Create packages/client/vitest.config.ts — jsdom environment

## 8. Verification

- [ ] 8.1 Run npm install and verify all dependencies install without errors
- [ ] 8.2 Run npm run build and verify all 3 packages compile without errors
- [ ] 8.3 Run npm run lint and verify no linting errors
- [ ] 8.4 Run npm run dev and verify both servers start (Express on 3000, Vite on 5174)
- [ ] 8.5 Write and run a smoke test: shared types importable, Mongoose schema creates document, health endpoint returns 200
