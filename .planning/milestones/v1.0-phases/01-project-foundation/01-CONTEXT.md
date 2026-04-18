# Phase 1: Project Foundation - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning
**Source:** OpenSpec specs (phase-1-project-foundation)

<domain>
## Phase Boundary

Phase 1 建立 O-Team 的完整專案骨架：npm workspaces monorepo（shared/server/client）、TypeScript 全端共用型別、MongoDB Mongoose schemas、Express server 基礎架構、React + Vite client 基礎架構、以及開發工具鏈（ESLint/Prettier/Vitest）。

Phase 1 完成後，`npm run dev` 可同時啟動 server + client，所有後續 phase 都能在穩定的基礎上開發。

</domain>

<decisions>
## Implementation Decisions

### Monorepo Structure

- npm workspaces（原生），不使用 Turborepo/Nx — 3 packages 不需要 build cache
- packages/shared → TypeScript interfaces + constants（build first）
- packages/server → Express + Socket.IO + Mongoose + Runner
- packages/client → React + Vite
- Build order: shared → server/client（並行）

### TypeScript Configuration

- tsconfig.base.json 共用設定（strict: true, ES2022, NodeNext）
- Path aliases: @shared/\* → packages/shared/src/
- shared 包 declaration: true 產生 .d.ts
- Vite dev server 原生支援 tsconfig paths

### Shared Types（精確定義）

- Team: \_id, name, slug(unique), source('zip'|'git'|'local'), sourceMeta, fsPath, claudeMdPreview(500 chars), agentCount, timestamps
- Workflow: \_id, name, description, isTemplate, nodes(WorkflowNode[]), edges(WorkflowEdge[])
- WorkflowNode: id(nanoid), teamId, teamSlug, label, position({x,y}), config(command, workingDir, readPaths[], writePaths[], autoProceed, timeoutSeconds, envOverrides)
- Run: \_id, runId(YYYY-MM-DD-NNN), workflowId, workflowSnapshot(Workflow), state(RunState), workspaceRoot, nodes(RunNode[]), currentNodeIndex, timestamps
- NodeState: 'PENDING'|'RUNNING'|'CHECKING'|'PAUSED_FOR_REVIEW'|'COMPLETE'|'ERROR'|'SKIPPED'
- RunState: 'PENDING'|'RUNNING'|'PAUSED'|'COMPLETE'|'ERROR'|'CANCELLED'
- ErrorResponse: { error: string, message: string, details?: unknown }
- Socket.IO events: RunStateEvent, RunNodeStateEvent, RunCompleteEvent, PtyOutputEvent(source:'pty'|'chat'), WorkspaceChangeEvent, ReconnectCatchupEvent

### Database Schemas

- MongoDB 7.x, Mongoose 8.x, URI: mongodb://127.0.0.1:27017/oteam
- Team: slug unique index, timestamps: true
- Workflow: embedded WorkflowNode/Edge subdocuments, isTemplate sparse index
- Run: runId unique index, workflowId + state indexes, embedded RunNode, workflowSnapshot as complete Workflow subdocument
- Server 連線失敗 → exit(1)

### Server Foundation

- Express 4.x, middleware: CORS → JSON parser → routes → error handler
- Socket.IO 4.x 附加在 Express HTTP server, join/leave room handlers
- GET /api/v1/health → { status: 'ok', mongodb: 'connected'|'disconnected' }
- Global error handler → ErrorResponse, 不暴露 stack traces in production
- Winston 3.x structured logging, JSON(prod)/pretty-print(dev), LOG_LEVEL env
- dotenv 16.x, 預設: PORT=3000, BIND_HOST=127.0.0.1, DATA_ROOT=./data
- Production: serve packages/client/dist/ 靜態檔案
- DATA_ROOT 目錄自動建立: teams/, runs/, templates/

### Client Foundation

- React 18 + Vite 6.x, dev proxy /api → localhost:3001
- react-router-dom 6.x: / → /teams, /canvas, /canvas/:workflowId, /runs, /runs/:runId
- Sidebar: 64px fixed left, icon-only, active route highlight
- Zustand 5.x: 4 store shells (teamStore, workflowStore, runStore, uiStore) — interface + create, no action implementations
- CSS custom properties: Graffiti design system colors + fonts
- Google Fonts: Bebas Neue, JetBrains Mono, Inter (font-display: swap)
- Placeholder pages: TeamsPage, CanvasPage, RunsPage

### Dev Toolchain

- ESLint 9.x flat config, @typescript-eslint/parser
- Prettier 3.x: printWidth 100, double quotes, trailing comma es5
- Vitest 3.x workspace config, server=node env, client=jsdom env
- concurrently for dev, nodemon + tsx for server hot-reload

### Claude's Discretion

- npm 套件精確版本號（最新穩定版）
- tsconfig 細部設定（moduleResolution, lib, skipLibCheck 等）
- Express middleware 順序細節
- Vite plugin 配置
- CSS reset 具體內容
- Sidebar icon 選擇（SVG or icon library）

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Technical Specification

- `o-team-technical-spec.md` — Complete technical spec (data model, API design, frontend architecture, visual system)

### OpenSpec Artifacts

- `openspec/changes/phase-1-project-foundation/proposal.md` — Phase 1 proposal (why + what changes)
- `openspec/changes/phase-1-project-foundation/design.md` — Architecture decisions (7 key decisions)
- `openspec/changes/phase-1-project-foundation/specs/monorepo-structure/spec.md` — Monorepo requirements
- `openspec/changes/phase-1-project-foundation/specs/shared-types/spec.md` — Shared types requirements
- `openspec/changes/phase-1-project-foundation/specs/database-schemas/spec.md` — Database requirements
- `openspec/changes/phase-1-project-foundation/specs/server-foundation/spec.md` — Server requirements
- `openspec/changes/phase-1-project-foundation/specs/client-foundation/spec.md` — Client requirements
- `openspec/changes/phase-1-project-foundation/specs/dev-toolchain/spec.md` — Dev toolchain requirements
- `openspec/changes/phase-1-project-foundation/tasks.md` — Implementation task breakdown

### Project Skills

- `.claude/skills/npm-workspaces-monorepo/SKILL.md` — Monorepo patterns
- `.claude/skills/express-socketio-api/SKILL.md` — Express + Socket.IO patterns
- `.claude/skills/mongoose-mongodb/SKILL.md` — Mongoose schema patterns
- `.claude/skills/zustand-state-management/SKILL.md` — Zustand store patterns
- `.claude/skills/graffiti-design-system/SKILL.md` — Visual design system
- `.claude/skills/vitest-testing/SKILL.md` — Test patterns

</canonical_refs>

<specifics>
## Specific Ideas

- node-pty 在 Phase 1 只安裝不使用，確保 C++ build tools（node-gyp）環境正確
- 使用 `font-display: swap` 確保無網路時仍可使用 fallback 字型
- Vite dev proxy 避免開發期 CORS 問題
- Server 啟動順序: MongoDB connect → Express init → listen
- Sidebar 使用 NavLink from react-router-dom 自動 active 狀態

</specifics>

<deferred>
## Deferred Ideas

- 業務 API endpoints（Phase 2+）
- Canvas / xterm.js 互動（Phase 3+）
- Pipeline 執行邏輯（Phase 4+）
- CI/CD pipeline
- Docker 容器化

</deferred>

---

_Phase: 01-project-foundation_
_Context gathered: 2026-03-23 via OpenSpec specs_
