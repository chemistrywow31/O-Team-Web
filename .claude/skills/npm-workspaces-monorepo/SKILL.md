---
name: npm-workspaces-monorepo
description: npm workspaces monorepo structure with shared/server/client packages for O-Team
metadata:
  author: o-team
  version: "1.0"
  stack: "npm workspaces, TypeScript 5.x, Vite 6.x, tsx, nodemon, concurrently"
---

# npm Workspaces Monorepo Skill

Monorepo structure and development patterns for O-Team.

## Stack Versions

- npm workspaces — Monorepo package management
- TypeScript 5.x — Full-stack type safety
- Vite 6.x — Frontend build tool + dev server
- concurrently — Parallel dev processes
- nodemon + tsx — Backend dev server

## Project Structure

```
o-team/
├── package.json                 ← npm workspaces root
├── packages/
│   ├── shared/                  ← TypeScript interfaces & constants
│   │   └── src/types/
│   ├── server/                  ← Express + Socket.IO + Runner
│   │   └── src/
│   │       ├── api/             ← REST route handlers
│   │       ├── services/        ← Business logic layer
│   │       ├── models/          ← Mongoose schemas
│   │       └── runner/          ← WorkflowRunner + PTY manager
│   └── client/                  ← React + Vite
│       └── src/
│           ├── pages/           ← Route-level components
│           ├── components/      ← Shared UI components
│           └── stores/          ← Zustand stores
└── data/                        ← DATA_ROOT (gitignored)
```

## npm Scripts

```json
{
  "dev":       "concurrently \"npm run dev -w server\" \"npm run dev -w client\"",
  "build":     "npm run build -w shared && npm run build -w server && npm run build -w client",
  "start":     "node packages/server/dist/index.js",
  "test":      "vitest run --workspace",
  "test:watch":"vitest --workspace",
  "lint":      "eslint packages/*/src --ext .ts,.tsx",
  "format":    "prettier --write packages/*/src"
}
```

### Build Order

`shared` MUST build first — both `server` and `client` depend on shared types.

```
shared → server
shared → client
```

### Production Mode

`npm start` launches Express server which serves `packages/client/dist/` static files. Single port for API + frontend.

## Shared Package

Contains TypeScript interfaces and constants used by both server and client:

- `Team`, `Workflow`, `WorkflowNode`, `WorkflowEdge`
- `Run`, `RunNode`, `RunNodeLog`
- `NodeState`, `RunState` type unions
- `ErrorResponse` interface
- Socket.IO event interfaces

All types exported from `packages/shared/src/types/`.

## Data Directory

```
data/                            ← DATA_ROOT, gitignored
├── teams/{team-slug}/           ← Uploaded/cloned team folders
├── runs/YYYY-MM-DD-NNN/
│   ├── workspace/               ← Cross-node shared workspace
│   └── logs/                    ← PTY log files
├── templates/                   ← Template workflow JSON backups
└── config.json                  ← App config (persistent)
```

`DATA_ROOT` defaults to `./data`, overridable via `DATA_ROOT` env var.

## Environment Variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `3000` | HTTP server port |
| `BIND_HOST` | `127.0.0.1` | HTTP bind address |
| `DATA_ROOT` | `./data` | Data root directory |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/oteam` | MongoDB connection |
| `ANTHROPIC_API_KEY` | — | Anthropic API key |
| `UPLOAD_MAX_MB` | `100` | ZIP upload size limit |
| `NODE_DEFAULT_TIMEOUT_SEC` | `1800` | Default node timeout |
| `LOG_LEVEL` | `info` | Winston log level |

## Anti-Patterns

- Never import from `../server/` or `../client/` directly — use shared package
- Never skip building shared before server/client
- Never commit the `data/` directory — it's gitignored
- Never put runtime dependencies in the root package.json — scope to the correct workspace
