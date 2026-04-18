# Phase 1: Project Foundation - Research

**Researched:** 2026-03-23
**Domain:** Full-stack monorepo setup (npm workspaces + TypeScript + Express + React + MongoDB + dev tooling)
**Confidence:** HIGH

## Summary

Phase 1 is a greenfield project foundation. The project directory currently contains only documentation files (technical spec, CLAUDE.md, OpenSpec artifacts, and skills definitions) -- no package.json, no packages/ directory, no source code. Everything must be created from scratch.

The tech stack is fully locked by user decisions and OpenSpec specs: npm workspaces monorepo with three packages (shared/server/client), TypeScript 5.x with strict mode, Express 4.x + Socket.IO 4.x backend, React 18 + Vite 6.x + Zustand 5.x frontend, Mongoose 8.x for MongoDB 7.x, and ESLint 9.x + Prettier 3.x + Vitest 3.x dev tooling. All major versions and architecture patterns are decided. No alternative evaluation is needed.

Key technical risks are: (1) Vitest 3.2+ replaced `workspace` with `projects` configuration -- must use the new API, (2) ESLint 9 uses flat config exclusively -- must use `eslint.config.mjs` not `.eslintrc`, (3) Zustand 5 requires the double-parentheses pattern `create<T>()(...)` for TypeScript, (4) node-pty requires C++ build tools (node-gyp) and should be installed in Phase 1 to catch build issues early, (5) TypeScript path aliases need coordinated configuration across tsconfig, Vite, and Vitest.

**Primary recommendation:** Build bottom-up: root monorepo skeleton first, then shared types package, then server + client packages in parallel, then dev tooling configuration last. Each layer depends on the previous one compiling correctly.

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- npm workspaces (native), not Turborepo/Nx -- 3 packages do not need build cache
- packages/shared: TypeScript interfaces + constants (build first)
- packages/server: Express + Socket.IO + Mongoose + Runner
- packages/client: React + Vite
- Build order: shared -> server/client (parallel)
- tsconfig.base.json shared settings (strict: true, ES2022, NodeNext)
- Path aliases: @shared/\* -> packages/shared/src/
- shared package declaration: true to produce .d.ts
- Vite dev server natively supports tsconfig paths
- Shared Types: Team, Workflow, WorkflowNode, WorkflowEdge, Run, RunNode, NodeState, RunState, ErrorResponse, Socket.IO event interfaces (all precisely defined in CONTEXT.md)
- MongoDB 7.x, Mongoose 8.x, URI: mongodb://127.0.0.1:27017/oteam
- Team: slug unique index, timestamps: true
- Workflow: embedded WorkflowNode/Edge subdocuments, isTemplate sparse index
- Run: runId unique index, workflowId + state indexes, embedded RunNode, workflowSnapshot as complete Workflow subdocument
- Server connection failure -> exit(1)
- Express 4.x, middleware: CORS -> JSON parser -> routes -> error handler
- Socket.IO 4.x attached to Express HTTP server, join/leave room handlers
- GET /api/v1/health -> { status: 'ok', mongodb: 'connected'|'disconnected' }
- Global error handler -> ErrorResponse, no stack traces in production
- Winston 3.x structured logging, JSON(prod)/pretty-print(dev), LOG_LEVEL env
- dotenv 16.x, defaults: PORT=3000, BIND_HOST=127.0.0.1, DATA_ROOT=./data
- Production: serve packages/client/dist/ static files
- DATA_ROOT directory auto-creation: teams/, runs/, templates/
- React 18 + Vite 6.x, dev proxy /api -> localhost:3001
- react-router-dom 6.x routes: / -> /teams, /canvas, /canvas/:workflowId, /runs, /runs/:runId
- Sidebar: 64px fixed left, icon-only, active route highlight
- Zustand 5.x: 4 store shells (teamStore, workflowStore, runStore, uiStore) -- interface + create, no action implementations
- CSS custom properties: Graffiti design system colors + fonts
- Google Fonts: Bebas Neue, JetBrains Mono, Inter (font-display: swap)
- Placeholder pages: TeamsPage, CanvasPage, RunsPage
- ESLint 9.x flat config, @typescript-eslint/parser
- Prettier 3.x: printWidth 100, double quotes, trailing comma es5
- Vitest 3.x workspace config, server=node env, client=jsdom env
- concurrently for dev, nodemon + tsx for server hot-reload

### Claude's Discretion

- npm package exact version numbers (latest stable)
- tsconfig detail settings (moduleResolution, lib, skipLibCheck, etc.)
- Express middleware order details
- Vite plugin configuration
- CSS reset specific content
- Sidebar icon choice (SVG or icon library)

### Deferred Ideas (OUT OF SCOPE)

- Business API endpoints (Phase 2+)
- Canvas / xterm.js interaction (Phase 3+)
- Pipeline execution logic (Phase 4+)
- CI/CD pipeline
- Docker containerization
  </user_constraints>

<phase_requirements>

## Phase Requirements

| ID       | Description                                                                          | Research Support                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| FOUND-01 | npm workspaces monorepo skeleton (shared / server / client)                          | Standard Stack section: npm workspaces config, package.json structure, build order. Architecture Patterns: project structure.        |
| FOUND-02 | TypeScript full-stack shared type definitions (Team, Workflow, Run, Node interfaces) | Architecture Patterns: shared package setup, tsconfig paths, declaration files. Code Examples: type export pattern.                  |
| FOUND-03 | MongoDB connection + Mongoose schema creation (Team, Workflow, Run)                  | Standard Stack: Mongoose 8.23.0 with TypeScript inference. Code Examples: schema definition, connection pattern, index creation.     |
| FOUND-04 | Express server foundation (middleware, error handling, CORS, validation)             | Standard Stack: Express 4.22.1, cors, winston, dotenv. Architecture Patterns: middleware chain, health endpoint, error handler.      |
| FOUND-05 | Vite + React foundation (Router, Zustand stores, Sidebar layout)                     | Standard Stack: React 18.3.1, Vite 6.4.1, Zustand 5.0.12. Code Examples: Zustand v5 store creation, Vite proxy config, router setup. |
| FOUND-06 | ESLint + Prettier + Vitest base configuration                                        | Standard Stack: ESLint 9.39.4, Prettier 3.8.1, Vitest 3.2.4. Code Examples: flat config, projects config, vitest per-package setup.  |

</phase_requirements>

## Standard Stack

### Core

| Library          | Version | Purpose                               | Why Standard                     |
| ---------------- | ------- | ------------------------------------- | -------------------------------- |
| typescript       | 5.9.3   | Full-stack type safety                | Latest stable 5.x per spec       |
| express          | 4.22.1  | HTTP API server                       | Latest 4.x, spec-locked          |
| socket.io        | 4.8.3   | WebSocket bidirectional communication | Latest 4.x, spec-locked          |
| mongoose         | 8.23.0  | MongoDB ODM                           | Latest 8.x, spec-locked          |
| react            | 18.3.1  | UI framework                          | Spec-locked to React 18 (not 19) |
| react-dom        | 18.3.1  | React DOM renderer                    | Must match React version         |
| vite             | 6.4.1   | Frontend build + dev server           | Latest 6.x, spec-locked          |
| zustand          | 5.0.12  | Client state management               | Latest 5.x, spec-locked          |
| react-router-dom | 6.30.3  | Client routing                        | Latest 6.x, spec-locked          |

### Supporting

| Library              | Version | Purpose                     | When to Use                               |
| -------------------- | ------- | --------------------------- | ----------------------------------------- |
| cors                 | 2.8.6   | CORS middleware             | Express middleware chain                  |
| winston              | 3.19.0  | Structured logging          | Server-side logging                       |
| dotenv               | 16.6.1  | Environment variables       | Server config loading                     |
| socket.io-client     | 4.8.3   | Socket.IO client            | Client WebSocket connection               |
| concurrently         | 9.2.1   | Parallel dev processes      | `npm run dev` script                      |
| nodemon              | 3.1.14  | File watcher for server     | Server hot-reload in dev                  |
| tsx                  | 4.21.0  | TypeScript execution        | Run .ts files directly in dev             |
| node-pty             | 1.1.0   | Pseudo-terminal             | Install only in Phase 1, used in Phase 4+ |
| @vitejs/plugin-react | 4.7.0   | React Fast Refresh for Vite | Client dev build                          |

### Dev Dependencies

| Library                | Version   | Purpose               | When to Use                               |
| ---------------------- | --------- | --------------------- | ----------------------------------------- |
| eslint                 | 9.39.4    | Code linting          | Flat config with typescript-eslint        |
| typescript-eslint      | 8.57.1    | TS ESLint integration | ESLint flat config parser + rules         |
| @eslint/js             | (bundled) | ESLint core rules     | Flat config recommended base              |
| prettier               | 3.8.1     | Code formatting       | printWidth 100, double quotes             |
| vitest                 | 3.2.4     | Test runner           | Projects config, per-package environments |
| jsdom                  | 29.0.1    | DOM simulation        | Client test environment                   |
| supertest              | 7.2.2     | HTTP assertions       | Server integration tests                  |
| @types/express         | 5.0.6     | Express types         | Server TypeScript                         |
| @types/cors            | 2.8.19    | CORS types            | Server TypeScript                         |
| @types/react           | 18.3.28   | React types           | Must use 18.x types, not 19.x             |
| @types/react-dom       | 18.3.7    | React DOM types       | Must use 18.x types                       |
| @types/supertest       | 7.2.0     | Supertest types       | Server test TypeScript                    |
| @testing-library/react | 16.3.2    | React test utilities  | Component testing                         |

### Alternatives Considered

| Instead of       | Could Use         | Tradeoff                                                                              |
| ---------------- | ----------------- | ------------------------------------------------------------------------------------- |
| npm workspaces   | Turborepo/Nx      | Only 3 packages -- build cache overhead not justified                                 |
| CSS custom props | Tailwind CSS      | Graffiti design system has precise color palette that maps perfectly to CSS variables |
| CSS modules      | styled-components | Zero runtime overhead, simpler for static designs                                     |
| Winston          | Pino              | Winston is spec-locked; Pino is faster but less common with Express tutorials         |

**Installation (root):**

```bash
npm init -y
# Then configure workspaces in package.json
```

**Installation (packages/server):**

```bash
npm install express cors winston dotenv mongoose socket.io node-pty -w server
npm install -D typescript @types/express @types/cors @types/node vitest supertest @types/supertest tsx nodemon -w server
```

**Installation (packages/client):**

```bash
npm install react react-dom react-router-dom zustand socket.io-client -w client
npm install -D typescript @types/react @types/react-dom vite @vitejs/plugin-react vitest jsdom @testing-library/react -w client
```

**Installation (root devDeps):**

```bash
npm install -D typescript eslint typescript-eslint @eslint/js prettier concurrently vitest
```

## Architecture Patterns

### Recommended Project Structure

```
o-team/
├── package.json                    # npm workspaces root
├── tsconfig.base.json              # Shared TS config (strict, ES2022, NodeNext)
├── eslint.config.mjs               # ESLint 9 flat config
├── .prettierrc                     # Prettier config
├── vitest.config.ts                # Vitest root with projects
├── .env.example                    # Environment variable template
├── .gitignore                      # Ignore node_modules, dist, data/
├── packages/
│   ├── shared/
│   │   ├── package.json            # name: @o-team/shared
│   │   ├── tsconfig.json           # extends base, declaration: true
│   │   └── src/
│   │       ├── index.ts            # Re-export all types
│   │       └── types/
│   │           ├── team.ts         # Team interface
│   │           ├── workflow.ts     # Workflow, WorkflowNode, WorkflowEdge
│   │           ├── run.ts          # Run, RunNode, NodeState, RunState
│   │           ├── api.ts          # ErrorResponse
│   │           └── events.ts       # Socket.IO event interfaces
│   ├── server/
│   │   ├── package.json            # name: @o-team/server
│   │   ├── tsconfig.json           # extends base, NodeNext
│   │   ├── vitest.config.ts        # defineProject, environment: 'node'
│   │   └── src/
│   │       ├── index.ts            # Entry: connect DB -> init Express -> listen
│   │       ├── app.ts              # Express app factory (testable)
│   │       ├── db.ts               # Mongoose connection
│   │       ├── logger.ts           # Winston logger instance
│   │       ├── config.ts           # Environment config with defaults
│   │       ├── api/
│   │       │   ├── health.router.ts  # GET /api/v1/health
│   │       │   └── index.ts          # Mount all routers
│   │       ├── middleware/
│   │       │   └── error-handler.ts  # Global error handler -> ErrorResponse
│   │       ├── models/
│   │       │   ├── team.model.ts
│   │       │   ├── workflow.model.ts
│   │       │   └── run.model.ts
│   │       ├── services/           # Empty, ready for Phase 2+
│   │       └── socket/
│   │           └── index.ts        # Socket.IO setup, join/leave rooms
│   └── client/
│       ├── package.json            # name: @o-team/client
│       ├── tsconfig.json           # extends base, JSX
│       ├── vite.config.ts          # Proxy + React plugin
│       ├── vitest.config.ts        # defineProject, environment: 'jsdom'
│       ├── index.html              # Vite entry HTML
│       └── src/
│           ├── main.tsx            # ReactDOM.createRoot
│           ├── App.tsx             # Router + Layout
│           ├── App.css             # Global CSS variables + reset
│           ├── pages/
│           │   ├── TeamsPage.tsx
│           │   ├── CanvasPage.tsx
│           │   └── RunsPage.tsx
│           ├── components/
│           │   └── Sidebar.tsx     # 64px fixed left, icon-only
│           └── stores/
│               ├── teamStore.ts
│               ├── workflowStore.ts
│               ├── runStore.ts
│               └── uiStore.ts
└── data/                           # DATA_ROOT (gitignored)
    ├── teams/
    ├── runs/
    └── templates/
```

### Pattern 1: Express App Factory (Testable Server)

**What:** Separate Express app creation from server listening so the app can be imported for integration testing without starting the server.

**When to use:** Always for Express servers that need integration testing.

**Example:**

```typescript
// packages/server/src/app.ts
import express from "express";
import cors from "cors";
import { healthRouter } from "./api/health.router";
import { errorHandler } from "./middleware/error-handler";

export function createApp() {
  const app = express();

  // Middleware chain (order matters)
  app.use(cors());
  app.use(express.json());

  // Routes
  app.use("/api/v1", healthRouter);

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
}
```

```typescript
// packages/server/src/index.ts
import { config } from "./config";
import { connectDb } from "./db";
import { createApp } from "./app";
import { setupSocketIO } from "./socket";
import { createServer } from "http";
import { logger } from "./logger";

async function main() {
  await connectDb(config.mongodbUri);

  const app = createApp();
  const httpServer = createServer(app);
  setupSocketIO(httpServer);

  httpServer.listen(config.port, config.bindHost, () => {
    logger.info(`Server listening on ${config.bindHost}:${config.port}`);
  });
}

main().catch((err) => {
  logger.error("Failed to start server", err);
  process.exit(1);
});
```

### Pattern 2: Zustand v5 Store Shell (TypeScript)

**What:** Zustand 5 requires the double-parentheses curried pattern for TypeScript type inference.

**When to use:** All four Zustand stores in Phase 1.

**Example:**

```typescript
// packages/client/src/stores/teamStore.ts
import { create } from "zustand";
import type { Team } from "@o-team/shared";

interface TeamStore {
  teams: Team[];
  selectedTeamId: string | null;
  // Action placeholders -- implementations in Phase 2
  fetchTeams: () => Promise<void>;
  uploadTeam: (form: FormData) => Promise<Team>;
  deleteTeam: (id: string) => Promise<void>;
  selectTeam: (id: string | null) => void;
}

export const useTeamStore = create<TeamStore>()((set) => ({
  teams: [],
  selectedTeamId: null,
  fetchTeams: async () => {
    /* Phase 2 */
  },
  uploadTeam: async () => {
    throw new Error("Not implemented");
  },
  deleteTeam: async () => {
    /* Phase 2 */
  },
  selectTeam: (id) => set({ selectedTeamId: id }),
}));
```

### Pattern 3: Mongoose Schema with TypeScript Inference

**What:** Mongoose 8 supports automatic TypeScript inference from schema definitions. Use `as const` for type preservation when defining schema fields separately.

**When to use:** All three Mongoose models.

**Example:**

```typescript
// packages/server/src/models/team.model.ts
import { Schema, model } from "mongoose";
import type { Team } from "@o-team/shared";

const teamSchema = new Schema<Team>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    source: { type: String, required: true, enum: ["zip", "git", "local"] },
    sourceMeta: {
      originalName: String,
      gitUrl: String,
      localPath: String,
    },
    fsPath: { type: String, required: true },
    claudeMdPreview: { type: String, default: "" },
    agentCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

teamSchema.index({ slug: 1 }, { unique: true });

export const TeamModel = model<Team>("Team", teamSchema);
```

### Pattern 4: Vitest Projects Configuration (v3.2+)

**What:** Vitest 3.2+ replaced the `workspace` API with `projects`. The root config defines project globs; each package has its own `vitest.config.ts` using `defineProject`.

**When to use:** Monorepo test setup.

**Example:**

```typescript
// vitest.config.ts (root)
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: ["packages/*"],
  },
});
```

```typescript
// packages/server/vitest.config.ts
import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "server",
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
```

```typescript
// packages/client/vitest.config.ts
import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "client",
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
```

### Pattern 5: ESLint 9 Flat Config

**What:** ESLint 9 uses `eslint.config.mjs` with flat config format. The `typescript-eslint` package provides a unified integration.

**When to use:** Root-level linting config for monorepo.

**Example:**

```javascript
// eslint.config.mjs
import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    ignores: ["**/dist/", "**/node_modules/", "data/"],
  },
  {
    files: ["packages/*/src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  }
);
```

### Anti-Patterns to Avoid

- **Importing across packages directly:** Never use `../../server/src/...` -- always go through @o-team/shared published types.
- **Skipping shared build:** Server and client depend on shared being compiled first. Build scripts must enforce order.
- **Using .eslintrc:** ESLint 9 only supports flat config (`eslint.config.mjs`). Do not create `.eslintrc.*` files.
- **Using Vitest `workspace` property:** Deprecated in 3.2+. Use `projects` instead.
- **React 19 types:** Spec locks React 18. Using `@types/react@19` will cause type errors with React 18 APIs.
- **Zustand v4 create pattern:** v5 requires `create<T>()(...)` double parentheses, not `create<T>(...)`.

## Don't Hand-Roll

| Problem              | Don't Build               | Use Instead                    | Why                                             |
| -------------------- | ------------------------- | ------------------------------ | ----------------------------------------------- |
| CORS handling        | Custom headers middleware | `cors` package                 | Edge cases with preflight, credentials, headers |
| Environment config   | Manual process.env reads  | `dotenv` + typed config object | Type safety, defaults, validation               |
| Structured logging   | console.log wrappers      | `winston`                      | Log levels, formatters, transports              |
| TypeScript execution | Custom ts-node setup      | `tsx`                          | Zero-config, fast, supports ESM + CJS           |
| File watching        | fs.watch wrappers         | `nodemon`                      | Debouncing, ignore patterns, cross-platform     |
| Parallel processes   | bash scripts with `&`     | `concurrently`                 | Color-coded output, proper cleanup              |
| HTTP testing         | Manual fetch in tests     | `supertest`                    | Chainable assertions, no port needed            |
| DOM testing          | Direct DOM manipulation   | `@testing-library/react`       | Accessibility-focused queries, best practices   |

**Key insight:** Phase 1 is configuration-heavy. Every tool has established patterns. Hand-rolling configuration leads to subtle incompatibilities that surface in later phases.

## Common Pitfalls

### Pitfall 1: TypeScript Path Alias Resolution Mismatch

**What goes wrong:** `@shared/*` works in VS Code intellisense but fails at runtime or in tests.
**Why it happens:** TypeScript paths only affect type checking, not runtime resolution. Vite, tsx, and Vitest each have different module resolution mechanisms.
**How to avoid:** Configure aliases in three places: (1) `tsconfig.base.json` paths for type checking, (2) `vite.config.ts` resolve.alias for client build, (3) Vitest resolve.alias in project configs. Alternatively, use npm workspace package references (`@o-team/shared`) which resolve through node_modules automatically.
**Warning signs:** "Cannot find module" errors that only appear in certain environments (build vs dev vs test).

### Pitfall 2: Vitest Projects vs Workspace API

**What goes wrong:** Using `workspace` property in vitest.config.ts causes deprecation warnings or errors in Vitest 3.2+.
**Why it happens:** Vitest 3.2 renamed `workspace` to `projects`. Old documentation and examples still reference `workspace`.
**How to avoid:** Use `projects` array in root vitest.config.ts. Use `defineProject` (not `defineConfig`) in per-package configs. Verify with `npx vitest --version` that installed version is 3.2+.
**Warning signs:** Deprecation warnings on test run, or "workspace" property being ignored.

### Pitfall 3: Mongoose Connection Before Express Listen

**What goes wrong:** Express server starts accepting requests before MongoDB connection is established, causing request failures.
**Why it happens:** Missing `await` on mongoose.connect(), or calling app.listen() outside the async initialization chain.
**How to avoid:** Strict startup sequence: `await connectDb()` -> `createApp()` -> `httpServer.listen()`. On connection failure, call `process.exit(1)`.
**Warning signs:** Health endpoint returns `mongodb: 'disconnected'` on first request, or intermittent "MongoNotConnectedError" in logs.

### Pitfall 4: React 18 vs React 19 Type Conflicts

**What goes wrong:** Installing latest `@types/react` pulls v19 types which are incompatible with React 18 APIs.
**Why it happens:** npm resolves to latest version by default. React 19 changed several type definitions (e.g., no implicit children prop, different ref handling).
**How to avoid:** Pin `@types/react@^18.3.0` and `@types/react-dom@^18.3.0` explicitly in packages/client/package.json. Check with `npm ls @types/react` after install.
**Warning signs:** Type errors about children prop, ref types, or missing properties in React component definitions.

### Pitfall 5: ESLint 9 Flat Config Scoping in Monorepo

**What goes wrong:** ESLint applies wrong rules or ignores files in workspace packages.
**Why it happens:** Flat config file discovery is different from legacy .eslintrc. ESLint 9 only looks for config in the current working directory (or uses `--config` flag), not in parent/child directories.
**How to avoid:** Single root `eslint.config.mjs` with `files` patterns scoped to `packages/*/src/**`. Do not create per-package ESLint configs. Run lint from root.
**Warning signs:** "No files matching the pattern" errors, or lint passing when it should fail.

### Pitfall 6: node-pty Build Failure on macOS/Linux

**What goes wrong:** `npm install` fails because node-pty requires C++ compilation and node-gyp toolchain.
**Why it happens:** node-pty is a native addon that compiles C++ code. Missing Xcode Command Line Tools (macOS) or build-essential (Linux) causes compilation failure.
**How to avoid:** Ensure `xcode-select --install` (macOS) or `apt install build-essential` (Linux) before npm install. Consider adding a postinstall script that checks for node-pty compilation success.
**Warning signs:** Errors mentioning "gyp", "make", "cl.exe", or "node-pre-gyp" during npm install.

### Pitfall 7: Shared Package Not Built Before Dependents

**What goes wrong:** Server or client imports from @o-team/shared fail because the shared package has no compiled output.
**Why it happens:** npm workspaces resolves packages via symlinks, but TypeScript declaration files (.d.ts) must be compiled first.
**How to avoid:** Root build script must compile shared first: `npm run build -w shared && npm run build -w server && npm run build -w client`. For dev, configure shared package to export .ts source directly (using `exports` field pointing to `src/index.ts`) so no build step is needed during development.
**Warning signs:** "Cannot find module '@o-team/shared'" or missing type declarations.

## Code Examples

### MongoDB Connection with Error Handling

```typescript
// packages/server/src/db.ts
import mongoose from "mongoose";
import { logger } from "./logger";

export async function connectDb(uri: string): Promise<void> {
  try {
    await mongoose.connect(uri);
    logger.info("MongoDB connected", { uri: uri.replace(/\/\/.*@/, "//***@") });
  } catch (error) {
    logger.error("MongoDB connection failed", { error });
    process.exit(1);
  }

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });
}
```

### Global Error Handler

```typescript
// packages/server/src/middleware/error-handler.ts
import type { Request, Response, NextFunction } from "express";
import type { ErrorResponse } from "@o-team/shared";
import { logger } from "../logger";

export function errorHandler(
  err: Error & { statusCode?: number; code?: string },
  _req: Request,
  res: Response<ErrorResponse>,
  _next: NextFunction
): void {
  const statusCode = err.statusCode || 500;
  const code = err.code || "INTERNAL_ERROR";

  logger.error(err.message, {
    code,
    statusCode,
    stack: process.env.NODE_ENV !== "production" ? err.stack : undefined,
  });

  res.status(statusCode).json({
    error: code,
    message:
      process.env.NODE_ENV === "production" && statusCode === 500
        ? "Internal server error"
        : err.message,
  });
}
```

### Health Check Router

```typescript
// packages/server/src/api/health.router.ts
import { Router } from "express";
import mongoose from "mongoose";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const mongoState = mongoose.connection.readyState;
  res.json({
    status: "ok",
    mongodb: mongoState === 1 ? "connected" : "disconnected",
  });
});
```

### Winston Logger Configuration

```typescript
// packages/server/src/logger.ts
import winston from "winston";

const isProduction = process.env.NODE_ENV === "production";

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: isProduction
    ? winston.format.combine(winston.format.timestamp(), winston.format.json())
    : winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp({ format: "HH:mm:ss" }),
        winston.format.printf(
          ({ timestamp, level, message, ...meta }) =>
            `${timestamp} ${level}: ${message}${
              Object.keys(meta).length ? " " + JSON.stringify(meta) : ""
            }`
        )
      ),
  transports: [new winston.transports.Console()],
});
```

### Socket.IO Basic Setup

```typescript
// packages/server/src/socket/index.ts
import { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { logger } from "../logger";

export function setupSocketIO(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
  });

  io.on("connection", (socket) => {
    logger.debug("Socket connected", { id: socket.id });

    socket.on("join", ({ room }: { room: string }) => {
      socket.join(room);
      logger.debug("Socket joined room", { id: socket.id, room });
    });

    socket.on("leave", ({ room }: { room: string }) => {
      socket.leave(room);
      logger.debug("Socket left room", { id: socket.id, room });
    });

    socket.on("disconnect", () => {
      logger.debug("Socket disconnected", { id: socket.id });
    });
  });

  return io;
}
```

### Vite Config with Proxy

```typescript
// packages/client/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
      },
      "/socket.io": {
        target: "http://127.0.0.1:3001",
        ws: true,
      },
    },
  },
});
```

### Root package.json Workspace Config

```json
{
  "name": "o-team",
  "private": true,
  "workspaces": ["packages/*"],
  "scripts": {
    "dev": "concurrently \"npm run dev -w @o-team/server\" \"npm run dev -w @o-team/client\"",
    "build": "npm run build -w @o-team/shared && npm run build -w @o-team/server && npm run build -w @o-team/client",
    "start": "node packages/server/dist/index.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint packages/*/src",
    "format": "prettier --write \"packages/*/src/**/*.{ts,tsx}\""
  }
}
```

### Shared Package Exports Configuration

```json
{
  "name": "@o-team/shared",
  "version": "0.0.1",
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsc -p tsconfig.json --watch"
  }
}
```

### CSS Global Variables (Graffiti Design System)

```css
/* packages/client/src/App.css */
@import url("https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap");

:root {
  /* Colors */
  --color-asphalt: #0d0d0d;
  --color-concrete: #1a1a1a;
  --color-rust: #2e2e2e;
  --color-acid: #c8ff00;
  --color-magenta: #ff2d78;
  --color-cyan: #00e5ff;
  --color-orange: #ff6b00;
  --color-text: #e0e0e0;
  --color-text-secondary: #888888;

  /* Typography */
  --font-heading: "Bebas Neue", sans-serif;
  --font-mono: "JetBrains Mono", monospace;
  --font-body: "Inter", sans-serif;
}

/* CSS Reset */
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html,
body,
#root {
  height: 100%;
  width: 100%;
  background-color: var(--color-asphalt);
  color: var(--color-text);
  font-family: var(--font-body);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

a {
  color: var(--color-cyan);
  text-decoration: none;
}
```

## State of the Art

| Old Approach                        | Current Approach                       | When Changed        | Impact                                                                                        |
| ----------------------------------- | -------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------- |
| Vitest `workspace` config           | Vitest `projects` config               | Vitest 3.2 (2025)   | Must use `projects` array, `defineProject` helper                                             |
| ESLint .eslintrc + parser           | ESLint flat config + typescript-eslint | ESLint 9.0 (2024)   | Single `eslint.config.mjs`, no cascading                                                      |
| Zustand `create<T>(...)`            | Zustand `create<T>()(...)`             | Zustand 5.0 (2024)  | Double parentheses required for TS inference                                                  |
| Express 4 (current)                 | Express 5 (available)                  | Express 5.0 (2024)  | Spec locks Express 4.x. Express 5 changes error handling                                      |
| React 18 (current for this project) | React 19 (latest)                      | React 19.0 (2024)   | Spec locks React 18. React 19 has breaking type changes                                       |
| mongoose schema + interface         | mongoose schema with TS inference      | Mongoose 8.0 (2024) | Can define schema and infer types, but explicit interfaces still recommended for shared types |

**Deprecated/outdated:**

- Vitest `workspace` field: deprecated in v3.2, replaced by `projects`. Still works but emits warnings.
- ESLint legacy config (.eslintrc): removed in ESLint 10, deprecated in 9. Must use flat config.
- `@typescript-eslint/parser` standalone: still works but `typescript-eslint` unified package is preferred.

## Validation Architecture

### Test Framework

| Property           | Value                                                                  |
| ------------------ | ---------------------------------------------------------------------- |
| Framework          | Vitest 3.2.4                                                           |
| Config file        | `vitest.config.ts` (root) + per-package `vitest.config.ts`             |
| Quick run command  | `npx vitest run --project server` or `npx vitest run --project client` |
| Full suite command | `npx vitest run`                                                       |

### Phase Requirements -> Test Map

| Req ID   | Behavior                                   | Test Type   | Automated Command                                                       | File Exists? |
| -------- | ------------------------------------------ | ----------- | ----------------------------------------------------------------------- | ------------ |
| FOUND-01 | npm workspaces resolves packages correctly | smoke       | `node -e "require('@o-team/shared')"` from server/client dirs           | Wave 0       |
| FOUND-02 | Shared types compile and export correctly  | unit        | `npx vitest run --project shared` (compile check)                       | Wave 0       |
| FOUND-03 | Mongoose schemas create and validate       | unit        | `npx vitest run --project server -- models`                             | Wave 0       |
| FOUND-04 | Express health endpoint responds correctly | integration | `npx vitest run --project server -- health`                             | Wave 0       |
| FOUND-05 | React app renders with router and sidebar  | component   | `npx vitest run --project client -- App`                                | Wave 0       |
| FOUND-06 | ESLint + Prettier run without errors       | smoke       | `npx eslint packages/*/src && npx prettier --check "packages/*/src/**"` | Wave 0       |

### Sampling Rate

- **Per task commit:** `npx vitest run` (all packages)
- **Per wave merge:** `npx vitest run && npx eslint packages/*/src`
- **Phase gate:** Full suite green + lint clean + `npm run build` succeeds

### Wave 0 Gaps

- [ ] `packages/server/src/models/__tests__/team.model.test.ts` -- covers FOUND-03
- [ ] `packages/server/src/api/__tests__/health.router.test.ts` -- covers FOUND-04
- [ ] `packages/client/src/__tests__/App.test.tsx` -- covers FOUND-05
- [ ] `packages/server/vitest.config.ts` -- server test project config
- [ ] `packages/client/vitest.config.ts` -- client test project config
- [ ] `vitest.config.ts` -- root projects config

## Open Questions

1. **Shared package dev experience: source vs compiled imports?**
   - What we know: In dev mode, importing from compiled `dist/` requires rebuilding shared after every type change. Importing from `src/` directly avoids this but requires all consumers to handle .ts resolution.
   - What's unclear: Whether Vite and tsx both handle workspace symlinks to .ts source transparently without extra config.
   - Recommendation: Use package.json `exports` to point to `src/index.ts` for development and `dist/index.js` for production. Vite resolves source via tsconfig paths; tsx resolves via Node module resolution. Test both paths early in Wave 1.

2. **Sidebar icons: SVG inline or icon library?**
   - What we know: User left this to Claude's discretion. Three icons needed: teams (group/users), canvas (node graph), runs (clock/play).
   - What's unclear: Whether a library like lucide-react or heroicons is preferred, or hand-drawn SVGs matching graffiti aesthetic.
   - Recommendation: Use `lucide-react` for clean, consistent icons (Users, GitBranch, Clock). Lightweight (tree-shakeable), no font download. Can be replaced with custom SVGs later.

## Sources

### Primary (HIGH confidence)

- npm registry (`npm view <pkg> version`) -- verified all package versions 2026-03-23
- [Vitest Projects Documentation](https://vitest.dev/guide/projects) -- projects config replacing workspace
- [typescript-eslint Getting Started](https://typescript-eslint.io/getting-started/) -- ESLint 9 flat config setup
- [Vite Server Options](https://vite.dev/config/server-options) -- proxy configuration
- [Zustand v5 Migration Guide](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5) -- breaking changes
- [Mongoose TypeScript Schemas](https://mongoosejs.com/docs/typescript/schemas.html) -- schema definition patterns

### Secondary (MEDIUM confidence)

- [Vitest 3 Monorepo Setup](https://www.thecandidstartup.org/2025/09/08/vitest-3-monorepo-setup.html) -- practical monorepo patterns
- [ESLint Flat Config tutorial](https://dev.to/aolyang/eslint-9-flat-config-tutorial-2bm5) -- community guide
- [ESLint 9 + Prettier + TypeScript setup (2026)](https://medium.com/@madhan.gannarapu/how-to-set-up-eslint-9-with-prettier-in-node-js-flat-config-typescript-0eb1755f83cd) -- recent setup guide

### Tertiary (LOW confidence)

- None -- all critical claims verified with official sources.

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH -- all versions verified against npm registry on 2026-03-23
- Architecture: HIGH -- patterns derived from project skills + OpenSpec specs + official docs
- Pitfalls: HIGH -- well-documented issues with verified mitigations
- Tooling config: MEDIUM -- Vitest `projects` API is relatively new (3.2+), verified with official docs

**Research date:** 2026-03-23
**Valid until:** 2026-04-22 (30 days -- stable stack, no fast-moving dependencies)
