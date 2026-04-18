# O-Team (Agent Office) 技術規格文件

| 項目         | 內容                                   |
| ------------ | -------------------------------------- |
| **專案名稱** | O-Team (Agent Office)                  |
| **文件版本** | v1.0                                   |
| **日期**     | 2026-03-23                             |
| **狀態**     | Final Draft — Ready for Implementation |
| **語言**     | 繁體中文（技術術語保留英文）           |

---

## 1. Executive Summary

O-Team 是一個以街頭塗鴉（Street Graffiti Tagging / Urban Zine）為視覺主題的單頁網頁應用程式，允許用戶將 A-Team 生成的 AI 代理團隊資料夾上傳至系統，透過拖拽式 Canvas 介面將多個團隊串接成線性 Pipeline，並由後端事務官（Orchestrator）依序以獨立 CLI 行程執行各節點，實現全程即時串流監控、檔案預覽、以及人工介入（Human-in-the-Loop）的跨團隊 AI 工作流程調度平台。系統以 Node.js Monolith 架構部署，預設為單使用者本機工具，保留多用戶擴展點。

---

## 2. System Architecture

### 2.1 架構概覽（ASCII）

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (React 18)                      │
│  ┌──────────────┐  ┌───────────────────┐  ┌──────────────────┐ │
│  │  Team Library │  │  Canvas / Builder  │  │  Execution Panel │ │
│  │  (React Flow) │  │  (@xyflow/react)   │  │  (xterm.js 5.x)  │ │
│  └──────┬───────┘  └─────────┬─────────┘  └────────┬─────────┘ │
│         │         REST / HTTP │                      │ Socket.IO │
└─────────┼────────────────────┼──────────────────────┼───────────┘
          │                    │                       │
          ▼                    ▼                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Express 4.x + Socket.IO 4.x                  │
│                        (Node.js 22 LTS)                         │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │  REST Router  │  │  Socket.IO Rooms  │  │  Workflow Runner  │  │
│  │  /api/v1/*    │  │  run:{id}         │  │  (事務官 Engine)  │  │
│  └──────┬───────┘  └────────┬─────────┘  └────────┬─────────┘  │
│         │                   │                      │             │
│  ┌──────▼───────────────────▼──────────────────────▼─────────┐  │
│  │                     Service Layer                          │  │
│  │  TeamService │ WorkflowService │ RunService │ FileService  │  │
│  └──────┬───────────────────────────────────────────┬────────┘  │
│         │                                           │            │
│  ┌──────▼──────┐                         ┌─────────▼─────────┐  │
│  │  MongoDB 7.x │                         │  node-pty 1.x     │  │
│  │  (Mongoose)  │                         │  CLI Processes    │  │
│  └─────────────┘                         └─────────────────── ┘  │
└─────────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                     DATA_ROOT (File System)                      │
│  teams/{id}/          runs/YYYY-MM-DD-NNN/     templates/        │
│  workspace/{run-id}/  logs/{node-id}.*          config.json      │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Component 職責表

| Component        | 職責                                | 技術                       | 通訊方式         |
| ---------------- | ----------------------------------- | -------------------------- | ---------------- |
| React Client     | UI 渲染、Canvas 編輯、Terminal 顯示 | React 18 + Vite 6          | REST + Socket.IO |
| Express Server   | HTTP API、靜態檔案服務              | Express 4.x                | HTTP             |
| Socket.IO Server | 即時事件推送、PTY 串流              | Socket.IO 4.x              | WebSocket        |
| Workflow Runner  | Pipeline 狀態機、節點調度           | Node.js TypeScript         | 內部呼叫         |
| PTY Manager      | CLI 行程生命週期、輸出緩衝          | node-pty 1.x               | PTY              |
| MongoDB          | 持久化 teams/workflows/runs         | MongoDB 7.x + Mongoose 8.x | TCP              |
| File System      | workspace、logs、team 資料夾        | Node.js fs                 | 本機 I/O         |

### 2.3 Data Flow — 執行一個 Pipeline Run

```
User clicks "Run"
  → POST /api/v1/runs  (建立 Run document, state: PENDING)
  → Socket.IO: join room run:{id}
  → Runner.start(runId)
    → 依序執行節點：
      → 更新 node.state = RUNNING
      → emit run:node:state
      → node-pty spawn CLI (claude / codex / custom)
        → PTY stdout → 80ms buffer → Socket.IO run:{id}:node:{id} → xterm.js
        → PTY stdout → strip-ansi → .clean.log append
        → PTY raw → .raw.log append
      → CLI exits (0 = success, non-0 = error)
      → node.state = CHECKING
      → emit run:node:state
      → IF exit ≠ 0 → ERROR (等待人工決策: retry / skip / abort)
      → IF exit = 0 AND node.autoProceed == true → COMPLETE → 啟動下一節點
      → IF exit = 0 AND node.autoProceed == false → PAUSED_FOR_REVIEW
        → run.state = PAUSED (等待 /api/v1/runs/:runId/nodes/:nodeId/approve)
      → IF approved → COMPLETE → run.state = RUNNING → 啟動下一節點
  → 最後節點 COMPLETE → run.state = COMPLETE
  → emit run:complete
```

---

## 3. Technical Stack

| 類別                   | 套件                       | 版本   | 用途                               |
| ---------------------- | -------------------------- | ------ | ---------------------------------- |
| **Runtime**            | Node.js                    | 22 LTS | 後端執行環境                       |
| **Language**           | TypeScript                 | 5.x    | 全端型別安全                       |
| **Backend Framework**  | Express                    | 4.x    | HTTP API 伺服器                    |
| **WebSocket**          | Socket.IO                  | 4.x    | 即時雙向通訊                       |
| **ODM**                | Mongoose                   | 8.x    | MongoDB schema 與查詢              |
| **Database**           | MongoDB                    | 7.x    | 持久化儲存                         |
| **PTY**                | node-pty                   | 1.x    | 偽終端機行程管理                   |
| **Frontend Framework** | React                      | 18.x   | UI 元件架構                        |
| **Canvas**             | @xyflow/react              | 12.x   | 拖拽式節點圖                       |
| **Terminal**           | xterm.js                   | 5.x    | 瀏覽器端終端模擬器                 |
| **Routing**            | react-router-dom           | 6.x    | 前端路由（/teams, /canvas, /runs） |
| **State Management**   | Zustand                    | 5.x    | 客戶端狀態                         |
| **Markdown Preview**   | react-markdown             | 9.x    | MD 檔案渲染                        |
| **PDF Preview**        | react-pdf                  | 9.x    | PDF 檔案渲染                       |
| **Code Preview**       | react-syntax-highlighter   | 15.x   | 程式碼語法高亮                     |
| **Build Tool**         | Vite                       | 6.x    | 前端打包與 dev server              |
| **Test**               | Vitest                     | 3.x    | 單元與整合測試                     |
| **Linter**             | ESLint                     | 9.x    | 程式碼規範                         |
| **Formatter**          | Prettier                   | 3.x    | 程式碼格式化                       |
| **Monorepo**           | npm workspaces             | —      | packages/shared, server, client    |
| **ANSI Strip**         | strip-ansi                 | 7.x    | 清除 ANSI escape codes             |
| **Process Kill**       | tree-kill                  | 1.x    | 遞迴終止 process tree              |
| **Logging**            | winston                    | 3.x    | 結構化後端日誌                     |
| **Env**                | dotenv                     | 16.x   | 環境變數載入                       |
| **Validation**         | express-validator          | 7.x    | REST 請求驗證                      |
| **CORS**               | cors                       | 2.x    | 跨域請求設定                       |
| **Dev Tools**          | concurrently, nodemon, tsx | latest | 開發期並行啟動                     |

**Project Structure:**

```
o-team/
├── package.json                 ← npm workspaces root
├── packages/
│   ├── shared/                  ← TypeScript interfaces & constants
│   │   └── src/types/
│   ├── server/                  ← Express + Socket.IO + Runner
│   │   └── src/
│   │       ├── api/
│   │       ├── services/
│   │       ├── models/
│   │       └── runner/
│   └── client/                  ← React + Vite
│       └── src/
│           ├── pages/
│           ├── components/
│           └── stores/
└── data/                        ← DATA_ROOT (gitignored)
```

---

## 4. Data Model

### 4.1 TypeScript Interface Definitions（packages/shared）

```typescript
// ─── Team ───────────────────────────────────────────────────────
export interface Team {
  _id: string; // MongoDB ObjectId as string
  name: string; // 顯示名稱，取自 CLAUDE.md 第一行 H1
  slug: string; // kebab-case，唯一
  source: "zip" | "git" | "local";
  sourceMeta: {
    originalName?: string; // ZIP 原始檔名
    gitUrl?: string; // Git repo URL
    localPath?: string; // 本機路徑（symlink 目標）
  };
  fsPath: string; // DATA_ROOT/teams/{slug}/ 絕對路徑
  claudeMdPreview: string; // CLAUDE.md 前 500 字元
  agentCount: number; // .claude/agents/ 下 .md 檔案數量
  createdAt: Date;
  updatedAt: Date;
}

// ─── Workflow ────────────────────────────────────────────────────
export interface WorkflowNode {
  id: string; // nanoid，Canvas 節點 ID
  teamId: string; // 參照 Team._id
  teamSlug: string; // denormalized，減少 join
  label: string; // 節點顯示名稱（可自訂）
  position: { x: number; y: number };
  config: {
    command: string; // 執行指令，e.g. "claude --dangerously-skip-permissions"
    workingDir: string; // 相對於 workspace root 的路徑
    readPaths: string[]; // 節點可讀取的路徑 glob
    writePaths: string[]; // 節點可寫入的路徑 glob
    autoProceed: boolean; // true = COMPLETE 後自動執行下一節點
    timeoutSeconds: number; // 預設 1800 (30 min)
    envOverrides: Record<string, string>; // 節點專屬 env vars
  };
}

export interface WorkflowEdge {
  id: string;
  source: string; // WorkflowNode.id
  target: string; // WorkflowNode.id
}

export interface Workflow {
  _id: string;
  name: string;
  description: string;
  isTemplate: boolean; // true = 出現在 templates 清單
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── Run ─────────────────────────────────────────────────────────
export type NodeState =
  | "PENDING"
  | "RUNNING"
  | "CHECKING"
  | "PAUSED_FOR_REVIEW"
  | "COMPLETE"
  | "ERROR"
  | "SKIPPED";

export type RunState = "PENDING" | "RUNNING" | "PAUSED" | "COMPLETE" | "ERROR" | "CANCELLED";

export interface RunNodeLog {
  rawLogPath: string; // 絕對路徑，{runDir}/logs/{nodeId}.raw.log
  cleanLogPath: string; // 絕對路徑，{runDir}/logs/{nodeId}.clean.log
  exitCode: number | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface RunNode {
  nodeId: string; // 對應 WorkflowNode.id
  teamId: string;
  teamSlug: string;
  label: string;
  state: NodeState;
  autoProceed: boolean;
  timeoutSeconds: number;
  command: string;
  workingDir: string;
  log: RunNodeLog;
  errorMessage: string | null;
  approvedBy: string | null; // 預留多用戶欄位，目前固定 'local'
  approvedAt: Date | null;
}

export interface Run {
  _id: string;
  runId: string; // YYYY-MM-DD-NNN，人類可讀
  workflowId: string;
  workflowSnapshot: Workflow; // 執行時快照，防止 workflow 被修改後歷史失真
  state: RunState;
  workspaceRoot: string; // DATA_ROOT/runs/{runId}/workspace/
  nodes: RunNode[]; // embedded array，順序即執行順序
  currentNodeIndex: number; // 當前或最後執行節點的 index
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
}
```

### 4.2 Mongoose Schema 設定重點

| Collection  | Index                                   | 說明                |
| ----------- | --------------------------------------- | ------------------- |
| `teams`     | `slug` (unique)                         | 快速查找 + 防重複   |
| `workflows` | `isTemplate` (sparse)                   | 過濾 template 清單  |
| `runs`      | `runId` (unique), `workflowId`, `state` | 歷史查詢 + 狀態過濾 |
| `runs`      | `createdAt` (TTL 可選)                  | 預留自動清理欄位    |

### 4.3 Workspace Directory Structure

```
DATA_ROOT/
├── teams/
│   └── {team-slug}/             ← 解壓縮 / clone / symlink 後的資料夾
│       ├── CLAUDE.md
│       └── .claude/
├── runs/
│   └── YYYY-MM-DD-NNN/
│       ├── workspace/           ← 跨節點共享工作區（global context）
│       │   └── {任意輸出檔案}
│       └── logs/
│           ├── {nodeId}.raw.log  ← 含 ANSI escape codes
│           └── {nodeId}.clean.log ← strip-ansi 純文字
└── templates/                   ← isTemplate=true workflow 的 JSON 備份（備用）
```

---

## 5. API Design

### 5.1 Base URL & 版本策略

```
Base URL: http://127.0.0.1:3001/api/v1
Content-Type: application/json
```

版本策略：URL path versioning（`/api/v1/`）。v2 升版時並行運行，不強制 client 立即遷移。

### 5.2 認證

初始版本無認證（單用戶本機工具，預設 bind 127.0.0.1）。API key 欄位預留在 HTTP header `X-API-Key`，當 `API_KEY` 環境變數設定時啟用驗證。

### 5.3 錯誤回應格式（統一）

```typescript
interface ErrorResponse {
  error: string; // 機器可讀錯誤碼，e.g. "TEAM_NOT_FOUND"
  message: string; // 人類可讀說明
  details?: unknown; // express-validator 驗證錯誤等額外資訊
}
```

---

### 5.4 Teams API

#### GET /teams

列出所有已上傳的團隊。

Response 200:

```typescript
interface GetTeamsResponse {
  teams: Team[];
}
```

#### POST /teams

上傳新團隊（ZIP 上傳 / Git clone / Local path）。

Request（multipart/form-data for ZIP，application/json for git/local）:

```typescript
// ZIP 上傳：multipart field "file" + JSON body
interface CreateTeamByZipBody {
  source: "zip";
  name?: string; // 若省略則從 CLAUDE.md H1 解析
}

// Git clone
interface CreateTeamByGitBody {
  source: "git";
  gitUrl: string; // e.g. "https://github.com/org/team-repo"
  name?: string;
}

// Local path（self-hosted only）
interface CreateTeamByLocalBody {
  source: "local";
  localPath: string; // 絕對路徑
  name?: string;
}
```

Response 201:

```typescript
interface CreateTeamResponse {
  team: Team;
}
```

Error Responses:
| Code | Error Code | 說明 |
|------|------------|------|
| 400 | `INVALID_ZIP` | ZIP 解壓縮失敗、無 CLAUDE.md、含非法路徑 |
| 400 | `ZIP_TOO_LARGE` | 超過 `UPLOAD_MAX_MB` 限制 |
| 400 | `GIT_CLONE_FAILED` | Git clone 失敗 |
| 400 | `LOCAL_PATH_INVALID` | 路徑不存在或無 CLAUDE.md |
| 409 | `TEAM_SLUG_EXISTS` | 相同 slug 已存在 |

#### GET /teams/:teamId

取得單一團隊詳情（含 CLAUDE.md 完整內容）。

Response 200: `{ team: Team & { claudeMdFull: string } }`

#### DELETE /teams/:teamId

刪除團隊（從 MongoDB 移除 + DATA_ROOT/teams/{slug}/ 刪除）。

Response 204: 無 body

Error: 404 `TEAM_NOT_FOUND`

---

### 5.5 Workflows API

#### GET /workflows

列出所有 workflows。Query params: `?isTemplate=true`

Response 200: `{ workflows: Workflow[] }`

#### POST /workflows

建立 workflow。

Request:

```typescript
interface CreateWorkflowBody {
  name: string;
  description?: string;
  isTemplate?: boolean;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}
```

Response 201: `{ workflow: Workflow }`

#### GET /workflows/:workflowId

Response 200: `{ workflow: Workflow }`

#### PUT /workflows/:workflowId

更新 workflow（全量替換）。Request body 同 CreateWorkflowBody。

Response 200: `{ workflow: Workflow }`

Error: 409 `WORKFLOW_HAS_ACTIVE_RUN` — 有進行中的 run 時禁止修改。

#### DELETE /workflows/:workflowId

Response 204

Error: 409 `WORKFLOW_HAS_ACTIVE_RUN`

---

### 5.6 Runs API

> **URL 參數說明**：本節所有路由的 `:runId` 參數對應 `Run.runId` 欄位（`YYYY-MM-DD-NNN` 格式），非 MongoDB `_id`。前端路由（`/runs/:runId`）使用相同識別符。後端以 `Run.runId` 的 unique index 查詢。

#### GET /runs

列出執行歷史。Query params: `?workflowId=&state=&limit=20&offset=0`

Response 200:

```typescript
interface GetRunsResponse {
  runs: Run[];
  total: number;
}
```

#### POST /runs

建立並啟動新 Run。

Request:

```typescript
interface CreateRunBody {
  workflowId: string;
}
```

Response 201: `{ run: Run }`

Error: 400 `WORKFLOW_NOT_FOUND`, 409 `WORKFLOW_ALREADY_RUNNING`

#### GET /runs/:runId

取得 Run 詳情（含所有 RunNode 狀態）。

Response 200: `{ run: Run }`

#### POST /runs/:runId/nodes/:nodeId/approve

審核通過當前 PAUSED_FOR_REVIEW 節點，繼續執行下一節點。

Request: `{}` (空 body)

Response 200: `{ run: Run }`

Error: 400 `NODE_NOT_PAUSED`, 404 `RUN_NOT_FOUND`

#### POST /runs/:runId/nodes/:nodeId/rerun

重新執行 ERROR 或 COMPLETE 狀態的節點（從該節點重跑，後續節點重設為 PENDING）。

Request: `{}` (空 body)

Response 200: `{ run: Run }`

Error: 400 `INVALID_NODE_STATE`

#### POST /runs/:runId/cancel

取消進行中的 Run（SIGTERM 當前節點，所有 PENDING 節點標記 SKIPPED）。

Response 200: `{ run: Run }`

#### GET /runs/:runId/nodes/:nodeId/log

取得節點 log（用於斷線後追補）。Query: `?type=clean|raw&offset=0&limit=10000`（字元數）

Response 200:

```typescript
interface GetLogResponse {
  content: string;
  totalBytes: number;
  offset: number;
}
```

#### GET /runs/:runId/workspace

列出 workspace 目錄樹。

Response 200:

```typescript
interface WorkspaceTreeResponse {
  tree: FileNode[];
}
interface FileNode {
  name: string;
  path: string; // 相對於 workspace root
  type: "file" | "directory";
  size?: number; // bytes，僅 file
  mtime?: string; // ISO 8601
  children?: FileNode[];
}
```

#### GET /runs/:runId/workspace/file

取得 workspace 內特定檔案內容。Query: `?path=relative/path/to/file`

Response 200:

```typescript
interface GetFileResponse {
  path: string;
  mimeType: string;
  encoding: "utf8" | "base64";
  content: string; // base64 for binary files
  size: number;
}
```

Error: 400 `PATH_TRAVERSAL_DETECTED`, 404 `FILE_NOT_FOUND`

#### POST /runs/:runId/nodes/:nodeId/chat

向當前 PAUSED_FOR_REVIEW 節點的 Chat CLI 送出訊息。

Request: `{ message: string }`

Response 200: `{ sent: true }`

特殊訊息：`message: "/approve"` 等同呼叫 `/approve` endpoint。

---

### 5.7 Config API

#### GET /config

取得目前系統設定（隱藏敏感值）。

Response 200:

```typescript
interface ConfigResponse {
  dataRoot: string;
  uploadMaxMb: number;
  defaultTimeoutSeconds: number;
  apiKeyConfigured: boolean; // boolean，不回傳實際 key
  autoCleanupDays: number | null;
}
```

#### PUT /config

更新設定（持久化至 config.json）。

Request: Partial\<ConfigResponse\>（不含 apiKeyConfigured）

Response 200: `{ config: ConfigResponse }`

---

## 6. WebSocket Events

### 6.1 連線與 Room 設計

```
namespace: /  (預設 namespace)
rooms:
  run:{runId}              ← 訂閱整個 run 的事件
  run:{runId}:node:{nodeId} ← 訂閱特定節點的 PTY 輸出（高頻）
```

Client 連線後必須 emit `join` 加入所需 room：

```typescript
// Client → Server
socket.emit("join", { room: "run:YYYY-MM-DD-001" });
socket.emit("join", { room: "run:YYYY-MM-DD-001:node:abc123" });
```

### 6.2 Server → Client Events

```typescript
// run 層級事件（room: run:{runId}）
interface RunStateEvent {
  event: "run:state";
  runId: string;
  state: RunState;
  updatedAt: string; // ISO 8601
}

interface RunNodeStateEvent {
  event: "run:node:state";
  runId: string;
  nodeId: string;
  state: NodeState;
  errorMessage?: string;
  startedAt?: string;
  finishedAt?: string;
}

interface RunCompleteEvent {
  event: "run:complete";
  runId: string;
  state: "COMPLETE" | "ERROR" | "CANCELLED";
  finishedAt: string;
}

// 節點 PTY 輸出（room: run:{runId}:node:{nodeId}，80ms batch）
interface PtyOutputEvent {
  event: "pty:output";
  nodeId: string;
  source: "pty" | "chat"; // 區分主執行輸出與 chat mode 輸出，前端依此分流至 TerminalTab / ChatTab
  data: string; // ANSI 保留，直接寫入 xterm.js
}

// workspace 變更通知（room: run:{runId}）
interface WorkspaceChangeEvent {
  event: "workspace:change";
  runId: string;
  path: string; // 相對路徑
  changeType: "add" | "change" | "unlink";
}

// 連線狀態
interface ReconnectCatchupEvent {
  event: "catchup:required";
  nodeId: string;
  logOffset: number; // 建議從此 offset 呼叫 REST log API 補齊
}
```

### 6.3 Client → Server Events

```typescript
// 僅有 join/leave，業務操作皆透過 REST API
socket.emit("join", { room: string });
socket.emit("leave", { room: string });
```

### 6.4 Reconnect 策略

1. Socket.IO 內建 exponential backoff 重連（預設設定即可）。
2. 重連成功後，Client 對需要監控的節點呼叫 `GET /runs/:runId/nodes/:nodeId/log?offset={lastReceivedOffset}` 補齊遺失輸出。
3. Server 在重連後重新 emit `catchup:required`，告知 client 應補齊的 offset。
4. 斷線時段的 PTY 輸出已寫入 `.clean.log`，REST 端點保證完整性。

---

## 7. Execution Engine

### 7.1 State Machine

```
PENDING
  │
  └─ Runner.startNode() ──────────────────► RUNNING
                                               │
                                    ┌──────────┴──────────┐
                                 (CLI exits)          (timeout)
                                    │                     │
                                    ▼                     ▼
                                 CHECKING             ERROR (timeout)
                                    │
                        ┌───────────┴───────────┐
                     exit=0                  exit≠0
                        │                       │
                        ▼                       ▼
              autoProceed=true?              ERROR
              ┌────┴────┐
             YES        NO
              │          │
              ▼          ▼
           COMPLETE  PAUSED_FOR_REVIEW
              │
              ▼
         (啟動下一節點)
```

**PAUSED_FOR_REVIEW** 轉換：

- `/approve` → COMPLETE → 啟動下一節點
- `/rerun` → RUNNING（重新 spawn）

**ERROR** 轉換：

- `/rerun` → RUNNING
- `/cancel` → run 整體 CANCELLED

### 7.2 WorkflowRunner Service

```typescript
class WorkflowRunner {
  // 啟動整個 run
  async start(runId: string): Promise<void>;

  // 啟動指定節點（Runner 內部使用 + rerun endpoint 呼叫）
  async startNode(runId: string, nodeIndex: number): Promise<void>;

  // 暫停（等待 approve/rerun）
  async pauseForReview(runId: string, nodeId: string): Promise<void>;

  // 批准當前節點
  async approveNode(runId: string, nodeId: string): Promise<void>;

  // 重新執行節點
  async rerunNode(runId: string, nodeId: string): Promise<void>;

  // 取消整個 run
  async cancel(runId: string): Promise<void>;

  // 送出 chat 訊息至 chat PTY
  async sendChat(runId: string, nodeId: string, message: string): Promise<void>;
}
```

### 7.3 PTY Manager

每個執行中的節點維護一個 `NodePtySession`：

```typescript
interface NodePtySession {
  pty: IPty; // node-pty instance
  nodeId: string;
  runId: string;
  rawLogStream: fs.WriteStream;
  cleanLogStream: fs.WriteStream;
  buffer: string; // 80ms batch buffer
  flushInterval: NodeJS.Timeout;
  timeoutHandle: NodeJS.Timeout;
  chatPty?: IPty; // Chat mode 用的第二個 PTY
}
```

**PTY spawn 設定：**

```typescript
const pty = nodePty.spawn(shell, ["-c", node.config.command], {
  name: "xterm-256color",
  cols: 220,
  rows: 50,
  cwd: path.join(run.workspaceRoot, node.config.workingDir),
  env: {
    ...process.env,
    ...node.config.envOverrides,
    ANTHROPIC_API_KEY: resolvedApiKey(),
    FORCE_COLOR: "1",
  },
});
```

**80ms Batch Flush：**

```typescript
setInterval(() => {
  if (session.buffer.length > 0) {
    io.to(`run:${runId}:node:${nodeId}`).emit("pty:output", {
      event: "pty:output",
      nodeId,
      data: session.buffer,
    });
    session.buffer = "";
  }
}, 80);
```

**Timeout 處理：**

```typescript
session.timeoutHandle = setTimeout(async () => {
  await treeKill(session.pty.pid, "SIGTERM");
  setTimeout(async () => {
    await treeKill(session.pty.pid, "SIGKILL"); // 5 秒後強殺
  }, 5000);
  await updateNodeState(runId, nodeId, "ERROR", "Execution timeout");
}, node.config.timeoutSeconds * 1000);
```

### 7.4 Chat Mode

Chat mode 在節點進入 `PAUSED_FOR_REVIEW` 時啟用：

1. 在 office team 目錄下 spawn 第二個 CLI PTY（`chatPty`），使用與主節點相同的 `node.config.command`（繼承節點 CLI 設定），`cwd` 設為 workspace 目錄。
2. Spawn 前自動生成 `{workspace}/.chat-context-{nodeId}.md`，作為 prompt 的前置 context 注入。
3. `chatPty` 輸出串流至相同的 Socket.IO room（`run:{id}:node:{nodeId}`），event data 附加 `source: 'chat'` 識別。
4. `POST /runs/:runId/nodes/:nodeId/chat` 將 message 寫入 `chatPty.write()`。
5. 當 message 為 `/approve` 時，Runner 呼叫 `approveNode()`，同時 `chatPty` 終止。

#### context.md 生成規格

自動生成的 `.chat-context-{nodeId}.md` 結構如下：

```markdown
# Chat Context

## Current Node

- Label: {node.label}
- Team: {node.teamSlug}
- Status: PAUSED_FOR_REVIEW

## Previous Execution Summary

{clean.log 最後 5000 字元，若 log 小於 5000 字元則全文}

## Workspace Contents

{workspace 目錄樹，最深 3 層，使用 tree 格式}

## Instructions

You are resuming work in this office. The user wants to review, modify, or discuss
the outputs produced in the workspace above. Read the workspace files as needed.
```

- **摘要長度上限**：clean.log 最後 5000 字元（約 100-150 行 CLI output）
- **目錄樹深度**：最深 3 層，超過的以 `...` 省略
- **檔案在 chat 結束後刪除**（`.chat-context-*` 為暫存檔）

### 7.5 Crash Recovery

**Recovery 條件：** Server 重啟時，查詢 MongoDB 中 state 為 `RUNNING` 或 `PAUSED` 的 runs。

**Recovery 流程：**

```typescript
async function recoverRuns(): Promise<void> {
  const activeRuns = await Run.find({
    state: { $in: ["RUNNING", "PAUSED"] },
  });

  for (const run of activeRuns) {
    const runningNode = run.nodes.find((n) => n.state === "RUNNING");
    if (runningNode) {
      // CLI 已死亡（server crash），標記為 ERROR
      await updateNodeState(
        run._id,
        runningNode.nodeId,
        "ERROR",
        "Server restarted during execution"
      );
      await updateRunState(run._id, "PAUSED");
      // 通知 client（若已重連）
      emitNodeState(run.runId, runningNode.nodeId, "ERROR");
    }
    // PAUSED_FOR_REVIEW 節點：保持狀態不變，不啟動任何 PTY。
    // chatPty 無法恢復（PTY session 已隨 server crash 消失）。
    // 用戶重連後可正常呼叫 /approve 或 /rerun，或重新開啟 chat（spawn 新 chatPty）。
    const pausedNode = run.nodes.find((n) => n.state === "PAUSED_FOR_REVIEW");
    if (pausedNode && !runningNode) {
      // Run 狀態已是 PAUSED，無需更新。通知 client 恢復 review UI。
      emitNodeState(run.runId, pausedNode.nodeId, "PAUSED_FOR_REVIEW");
    }
  }
}
```

### 7.6 Inter-node Handoff

節點間透過 `workspace/` 共享檔案系統傳遞上下文。事務官在每個節點 spawn 時注入：

```
READ_PATHS="{node.config.readPaths.join(':')}"
WRITE_PATHS="{node.config.writePaths.join(':')}"
WORKSPACE_ROOT="{run.workspaceRoot}"
```

各節點的 `workingDir` 設定決定 CLI 的 cwd，Node config panel 提供 glob pattern 輸入欄位讓用戶設定讀寫路徑範圍。

---

## 8. Frontend Architecture

### 8.1 Routing

```typescript
// React Router v6
<Routes>
  <Route path="/"        element={<Navigate to="/teams" />} />
  <Route path="/teams"   element={<TeamsPage />} />
  <Route path="/canvas"  element={<CanvasPage />} />
  <Route path="/canvas/:workflowId" element={<CanvasPage />} />
  <Route path="/runs"    element={<RunsPage />} />
  <Route path="/runs/:runId" element={<RunsPage />} />
</Routes>
```

### 8.2 Component Tree

```
App
├── Sidebar (64px icon-only, 固定左側)
│   ├── NavItem: /teams    (icon: 方形群組)
│   ├── NavItem: /canvas   (icon: 節點圖)
│   └── NavItem: /runs     (icon: 歷史時鐘)
│
├── TeamsPage
│   ├── TeamUploadButton   (ZIP / Git / Local)
│   ├── TeamGrid           (卡片列表)
│   └── TeamDetailPanel    (右側 slide-in, 360px)
│       ├── TeamMeta
│       └── ClaudeMdViewer
│
├── CanvasPage
│   ├── BuilderMode (無 activeRun)
│   │   ├── TeamLibraryPanel (左側, 220px, resizable)
│   │   │   ├── TeamSearch
│   │   │   └── TeamCard[] (可拖拽)
│   │   ├── FlowCanvas (@xyflow/react)
│   │   │   ├── AgentNode[] (自訂節點)
│   │   │   └── AgentEdge[] (自訂連線)
│   │   ├── NodeConfigPanel (右側 float overlay, 320px, slide-in)
│   │   │   ├── CommandInput
│   │   │   ├── PathConfig (readPaths, writePaths)
│   │   │   ├── TimeoutInput
│   │   │   └── AutoProceedToggle
│   │   └── ToolBar (儲存, 另存為 template, 執行按鈕)
│   │
│   └── ExecutionMode (有 activeRun)
│       ├── CanvasHeader (run state, 取消按鈕)
│       ├── FlowCanvas (唯讀，節點顯示執行狀態)
│       └── ExecutionPanel (底部, 40vh, resizable)
│           ├── TabBar: Terminal | Preview | Chat
│           ├── TerminalTab (xterm.js, 永遠顯示)
│           ├── PreviewTab (FileTree + FilePreview, 有輸出才顯示)
│           └── ChatTab (ChatInput + ChatOutput, PAUSED 才顯示)
│
└── RunsPage
    ├── RunList (左側, 依日期分組)
    └── RunDetailPanel (右側)
        ├── RunMeta
        ├── NodeStateList
        └── WorkspaceViewer (FileTree + FilePreview)
```

### 8.3 Zustand Store 設計

```typescript
// stores/teamStore.ts
interface TeamStore {
  teams: Team[];
  selectedTeamId: string | null;
  fetchTeams: () => Promise<void>;
  uploadTeam: (form: FormData) => Promise<Team>;
  deleteTeam: (id: string) => Promise<void>;
  selectTeam: (id: string | null) => void;
}

// stores/workflowStore.ts
interface WorkflowStore {
  currentWorkflow: Workflow | null;
  isDirty: boolean;
  loadWorkflow: (id: string) => Promise<void>;
  saveWorkflow: () => Promise<void>;
  updateNodes: (nodes: WorkflowNode[]) => void;
  updateEdges: (edges: WorkflowEdge[]) => void;
}

// stores/runStore.ts
interface RunStore {
  activeRun: Run | null;
  runs: Run[];
  startRun: (workflowId: string) => Promise<Run>;
  approveNode: (runId: string, nodeId: string) => Promise<void>;
  rerunNode: (runId: string, nodeId: string) => Promise<void>;
  cancelRun: (runId: string) => Promise<void>;
  // Socket.IO event handlers（由 useRunSocket hook 呼叫）
  handleNodeStateUpdate: (event: RunNodeStateEvent) => void;
  handleRunComplete: (event: RunCompleteEvent) => void;
}

// stores/uiStore.ts
interface UIStore {
  selectedNodeId: string | null;
  executionPanelHeight: number; // vh, 預設 40
  libraryPanelWidth: number; // px, 預設 220
  activeTab: "terminal" | "preview" | "chat";
  toasts: Toast[];
  addToast: (toast: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
}
```

### 8.4 React Flow 整合

```typescript
// 自訂節點類型
const nodeTypes = {
  agentNode: AgentNode,
};

// AgentNode Props
interface AgentNodeProps {
  data: {
    teamSlug: string;
    label: string;
    state?: NodeState; // 執行模式下才有
    autoProceed: boolean;
  };
  selected: boolean;
}

// AgentNode 視覺狀態映射
const stateStyles: Record<NodeState, CSSProperties> = {
  PENDING: { borderColor: "#444" },
  RUNNING: { borderColor: "#C8FF00", animation: "jitter 150ms infinite" },
  CHECKING: { borderColor: "#FF6B00" },
  PAUSED_FOR_REVIEW: { borderColor: "#FF2D78", animation: "pulse 1s infinite" },
  COMPLETE: { borderColor: "#00E5FF" },
  ERROR: { borderColor: "#FF2D78", opacity: 0.8 },
  SKIPPED: { borderColor: "#444", opacity: 0.4 },
};
```

### 8.5 xterm.js 整合

```typescript
// 初始化設定
const terminal = new Terminal({
  theme: {
    background: "#0D0D0D",
    foreground: "#E0E0E0",
    cursor: "#C8FF00",
  },
  fontFamily: "JetBrains Mono, monospace",
  fontSize: 13,
  convertEol: true,
  disableStdin: true, // 終端為唯讀；Chat 輸入用獨立 Input 元件
  scrollback: 10000,
});

// Socket.IO handler — 依 source 欄位分流
socket.on("pty:output", ({ data, source }: PtyOutputEvent) => {
  if (source === "chat") {
    chatTerminal.write(data); // ChatTab 的 xterm.js instance
  } else {
    terminal.write(data); // TerminalTab 的 xterm.js instance
  }
});

// 斷線補齊
async function catchUpLog(nodeId: string, offset: number) {
  const { content } = await api.getNodeLog(runId, nodeId, {
    type: "raw",
    offset,
  });
  terminal.write(content);
}
```

---

## 9. UX Specification

### 9.1 Pages 與 Layout

#### /teams — Team Library

```
┌─────────────────────────────────────────────────────┐
│ [sidebar] │  Team Library                   [+上傳]  │
│           │  ┌─────┐ ┌─────┐ ┌─────┐               │
│           │  │Team │ │Team │ │Team │                │
│           │  │Card │ │Card │ │Card │                │
│           │  └─────┘ └─────┘ └─────┘               │
│           │                                          │
│           │              [← 點擊卡片]                │
│           │                          ┌────────────┐  │
│           │                          │Team Detail │  │
│           │                          │Panel 360px │  │
│           │                          └────────────┘  │
└─────────────────────────────────────────────────────┘
```

#### /canvas — Builder Mode

```
┌─────────────────────────────────────────────────────────────────┐
│ [SB] │ [Library 220px resizable] │     Canvas      │ [Config ▶] │
│      │ Search: [_______]         │                 │  320px     │
│      │ ─────────────────────     │  ○──────○        │  float     │
│      │ [Team A Card]             │  TeamA  TeamB    │  overlay   │
│      │ [Team B Card]             │                 │            │
│      │ [Team C Card]             │  (拖拽 + 連線)  │            │
│      │                           │                 │            │
│      │                           │         [▶ Run] │            │
└─────────────────────────────────────────────────────────────────┘
```

#### /canvas — Execution Mode

```
┌─────────────────────────────────────────────────────────────────┐
│ [SB] │ Run: YYYY-MM-DD-001  ●RUNNING          [✕ Cancel]        │
│      │────────────────────────────────────────────────────────  │
│      │        ○────────────○────────────○                       │
│      │      COMPLETE     RUNNING      PENDING  (Canvas 60vh)    │
│      │────────────────────────────────────────────────────────  │
│      │ [Terminal] [Preview] [Chat]              (Execution 40vh) │
│      │ $ claude --dangerously-skip...                           │
│      │ > Analyzing requirements...                              │
│      │ > Writing spec document...                               │
└─────────────────────────────────────────────────────────────────┘
```

#### /runs — Execution History

```
┌──────────────────────────────────────────────────────┐
│ [SB] │ Runs          │  Run Detail                   │
│      │ 2026-03-23    │  YYYY-MM-DD-001  COMPLETE      │
│      │  ● 001 ✓      │  ─────────────────────         │
│      │  ● 002 ✗      │  Nodes: A✓ B✓ C✗               │
│      │ 2026-03-22    │  ─────────────────────         │
│      │  ● 001 ✓      │  Workspace Files:              │
│      │               │  📄 report.md                  │
│      │               │  📄 output.json                │
└──────────────────────────────────────────────────────┘
```

### 9.2 Interaction Patterns

| 互動            | 觸發                                                   | 行為                                       |
| --------------- | ------------------------------------------------------ | ------------------------------------------ |
| 新增節點        | 從 Library 拖拽 Team Card 至 Canvas                    | 建立 AgentNode，自動帶入 teamId            |
| 連接節點        | 拖拽節點 handle                                        | 建立 Edge（React Flow 預設行為）           |
| 開啟 Config     | 點擊節點                                               | Config Panel 從右側 slide in               |
| 關閉 Config     | 點擊 Canvas 空白處                                     | Config Panel slide out                     |
| 刪除節點        | 選取後按 Delete 鍵                                     | 節點消失 + 顯示 toast「已刪除（3s 復原）」 |
| 復原刪除        | Toast 內點擊「復原」                                   | 節點還原                                   |
| 執行 Pipeline   | 點擊 Run 按鈕                                          | Canvas 切換為 Execution Mode               |
| 審核通過        | Terminal Tab 底部 Approve 按鈕 或 Chat 輸入 `/approve` | POST /approve，下一節點開始                |
| 重新執行        | Error 節點上的 Rerun 按鈕                              | POST /rerun                                |
| 調整 Panel 高度 | 拖拽 Execution Panel 上緣                              | 即時調整，最小 20vh，最大 70vh             |

### 9.3 Graffiti Visual System

#### 色票

| 角色   | 名稱              | Hex       | 用途                          |
| ------ | ----------------- | --------- | ----------------------------- |
| 背景   | Asphalt           | `#0D0D0D` | 全局背景                      |
| 表面   | Dark Concrete     | `#1A1A1A` | 卡片、Panel 背景              |
| 邊框   | Rust              | `#2E2E2E` | 預設邊框                      |
| 主色   | Acid Yellow-Green | `#C8FF00` | RUNNING 狀態、CTA 按鈕、游標  |
| 強調 1 | Neon Magenta      | `#FF2D78` | ERROR 狀態、PAUSED 狀態、刪除 |
| 強調 2 | Electric Cyan     | `#00E5FF` | COMPLETE 狀態、連結、hover    |
| 強調 3 | Spray Orange      | `#FF6B00` | CHECKING 狀態、警告           |
| 文字主 | Off-White         | `#E0E0E0` | 主要文字                      |
| 文字次 | Gravel            | `#888888` | 次要文字、label               |

#### 字型

| 用途             | 字型           | Weight  | Size    |
| ---------------- | -------------- | ------- | ------- |
| 大標題、節點名稱 | Bebas Neue     | 400     | 20–32px |
| 程式碼、Terminal | JetBrains Mono | 400/500 | 13–14px |
| 一般文字、UI     | Inter          | 400/500 | 13–15px |

字型載入：Google Fonts CDN（Bebas Neue, JetBrains Mono, Inter）。

#### 節點 CSS 動畫

```css
/* RUNNING 狀態：輕微抖動 */
@keyframes jitter {
  0% {
    transform: translate(0, 0) rotate(0deg);
  }
  25% {
    transform: translate(1px, -1px) rotate(0.3deg);
  }
  50% {
    transform: translate(-1px, 1px) rotate(-0.3deg);
  }
  75% {
    transform: translate(1px, 1px) rotate(0.2deg);
  }
  100% {
    transform: translate(0, 0) rotate(0deg);
  }
}

/* PAUSED_FOR_REVIEW 狀態：Magenta pulse */
@keyframes pulse {
  0%,
  100% {
    box-shadow: 0 0 6px #ff2d78;
  }
  50% {
    box-shadow:
      0 0 18px #ff2d78,
      0 0 32px #ff2d7844;
  }
}

/* prefers-reduced-motion 覆寫 */
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition: none !important;
  }
}
```

#### Asset Slot 系統（Phase D 後啟用）

每個 AgentNode 包含 3 個裝飾 overlay slot：

```typescript
interface NodeAssetSlots {
  background?: string; // 節點背景紋理 SVG/PNG URL
  badge?: string; // 左上角 stamp/sticker URL
  accent?: string; // 右下角 spray texture URL
}
```

初始版本（Phase A–C）：所有 slot 為空，純 CSS 視覺。
Phase D 起：引入預製 assets（目標約 11 個），包含：

- 噴漆紋理背景 × 3
- 標語 stamp × 3
- 角落裝飾 sticker × 3
- 撕裂邊框 SVG × 1
- 膠帶條 overlay × 1

### 9.4 Toast / Notification

```typescript
interface Toast {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  action?: { label: string; onClick: () => void }; // 用於「復原刪除」
  autoDismiss: number | false; // ms，false = 不自動關閉
}
```

規則：

- 位置：右下角，max 3 個同時顯示。
- `success`：autoDismiss 3000ms。
- `error`：autoDismiss: false，需手動關閉。
- `info`/`warning`：autoDismiss 5000ms。
- Socket 斷線：頂部全寬 banner（非 toast），文字「連線中斷，重新連線中…」，重連成功後自動消失。

---

## 10. File Preview System

### 10.1 MIME Type → Renderer 映射

| 副檔名 / MIME                                                                               | Renderer                         | 說明                                               |
| ------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------- |
| `.md`                                                                                       | react-markdown 9.x               | GFM 支援，程式碼 block 用 react-syntax-highlighter |
| `.html`                                                                                     | `<iframe sandbox>`               | 隔離執行，禁止 scripts                             |
| `.pdf`                                                                                      | react-pdf 9.x                    | 逐頁渲染，支援捲動                                 |
| `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`                                            | `<img>`                          | 直接顯示                                           |
| `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.go`, `.rs`, `.sh`, `.yaml`, `.json`, `.xml`, `.toml` | react-syntax-highlighter (Prism) | 語法高亮，dark theme                               |
| `.txt`, `.log`, `.env`                                                                      | `<pre>` + JetBrains Mono         | 純文字                                             |
| `.csv`                                                                                      | 自製 CsvTable 元件               | 轉換為 HTML table，最多顯示 1000 行                |
| 其他二進位                                                                                  | 下載按鈕                         | 顯示檔案名稱、大小，提供下載連結                   |

### 10.2 Fallback 策略

1. MIME 偵測失敗 → 依副檔名對映。
2. 副檔名無法對映 → 嘗試以 UTF-8 讀取，成功則用純文字 renderer，失敗則 fallback 下載按鈕。
3. 檔案超過 5MB → 顯示警告「檔案過大，僅顯示前 50KB」，截斷後繼續渲染。
4. PDF 渲染失敗 → fallback 下載按鈕。

### 10.3 FilePreview Component

```typescript
interface FilePreviewProps {
  runId: string;
  filePath: string; // 相對於 workspace root
  fileName: string;
  mimeType: string;
  size: number;
}
```

Content 取得：呼叫 `GET /runs/:runId/workspace/file?path={filePath}`，binary 檔案 base64 解碼後建立 Blob URL。

---

## 11. Security

### 11.1 API Key 管理

| 優先順序  | 來源                                  | 說明                  |
| --------- | ------------------------------------- | --------------------- |
| 1（最高） | 環境變數 `ANTHROPIC_API_KEY`          | Server 啟動時載入     |
| 2         | `DATA_ROOT/config.json` `apiKey` 欄位 | 透過 PUT /config 設定 |

Key 解析函式：

```typescript
function resolvedApiKey(): string {
  return (
    process.env.ANTHROPIC_API_KEY ??
    loadConfig().apiKey ??
    (() => {
      throw new Error("API key not configured");
    })()
  );
}
```

API key 不得出現在任何 API response、log 檔案或 WebSocket 事件中。

### 11.2 Network Binding

預設 bind `127.0.0.1:3001`。

透過環境變數 `BIND_HOST` 可覆寫（self-hosted 場景，e.g. `0.0.0.0`）。設定 `BIND_HOST=0.0.0.0` 時，Server 啟動日誌必須輸出警告：

```
[WARN] Server is binding to 0.0.0.0. Ensure firewall rules are properly configured.
```

### 11.3 ZIP Upload 驗證

```typescript
const ZIP_VALIDATION_RULES = {
  maxSizeMb: Number(process.env.UPLOAD_MAX_MB ?? 100),
  forbidSymlinks: true,
  forbidPathTraversal: true, // 路徑中不得包含 ".."
  requiredFile: "CLAUDE.md", // 必須存在於根目錄
  maxEntries: 5000, // 防止 ZIP bomb（檔案數量上限）
  maxUncompressedMb: 500, // 防止 ZIP bomb（解壓大小上限）
};
```

### 11.4 Workspace Path Traversal 防護

`GET /runs/:runId/workspace/file` 必須驗證請求路徑：

```typescript
function safeWorkspacePath(workspaceRoot: string, relPath: string): string {
  const resolved = path.resolve(workspaceRoot, relPath);
  if (!resolved.startsWith(workspaceRoot + path.sep)) {
    throw new AppError("PATH_TRAVERSAL_DETECTED", 400);
  }
  return resolved;
}
```

### 11.5 Process Resource Limits

| 限制類型     | 設定                      | 說明                             |
| ------------ | ------------------------- | -------------------------------- |
| 執行時間     | 每節點 30 min（可設定）   | timeout → SIGTERM → 5s → SIGKILL |
| 並發執行     | 同一時間最多 1 個節點執行 | Pipeline 為線性串行              |
| ZIP 上傳大小 | 100MB（可設定）           | `UPLOAD_MAX_MB`                  |

### 11.6 Input Validation

所有 REST request body 使用 express-validator 驗證。常見規則：

- `name`：非空字串，最長 200 字元。
- `gitUrl`：有效 URL，協定限 `https://`（初始版本禁止 SSH）。
- `localPath`：非空，`path.isAbsolute()` 為 true。
- `timeoutSeconds`：整數，60–86400（1 min 到 24 hr）。
- `message`（Chat）：非空，最長 10000 字元。

---

## 12. Development Phases

### Phase A — Foundation（預計 2–3 週）

**目標：** 可執行單節點 Pipeline 並在 Terminal 看到輸出。

**Deliverables：**

1. npm workspaces 骨架（shared / server / client）
2. MongoDB 連線 + 三個 Mongoose schema（Team, Workflow, Run）
3. Teams API（CRUD + ZIP 上傳）
4. Workflows API（CRUD）
5. Runs API（建立 + 狀態查詢）
6. WorkflowRunner（單節點執行，無 pause/resume）
7. node-pty 整合 + 80ms batch flush + Socket.IO 推送
8. React 基礎架構（Router + Zustand + Sidebar）
9. /teams 頁面（上傳、列表）
10. /canvas 頁面（React Flow canvas + drag-drop + 單節點執行）
11. xterm.js terminal tab

**Success Criteria：**

- 上傳一個 A-Team 生成的 ZIP，canvas 拖拽建立節點，點擊 Run，terminal 顯示 CLI 輸出直到完成。
- 所有 API endpoint 有對應 Vitest 整合測試，覆蓋率 ≥ 60%。

---

### Phase B — Execution Flow（預計 2 週）

**目標：** 完整 Pipeline 執行流程，含 pause/resume、timeout、crash recovery。

**Deliverables：**

1. 多節點線性 Pipeline 執行（Runner 狀態機完整實作）
2. PAUSED_FOR_REVIEW 狀態 + /approve + /rerun endpoints
3. 每節點 timeout（SIGTERM → SIGKILL 兩段終止）
4. tree-kill 遞迴終止 process tree
5. 雙軌 log（.raw.log + .clean.log）
6. Server 重啟 crash recovery（recoverRuns()）
7. /cancel endpoint
8. Run History 頁面（/runs）+ Run Detail panel
9. Canvas Execution Mode（節點狀態視覺回饋）
10. Socket.IO 斷線重連 + REST log tail catch-up

**Success Criteria：**

- 3 節點 Pipeline 完整執行，每節點 PAUSED_FOR_REVIEW 後需 approve 才繼續。
- 模擬 server crash（kill + restart），重連後 Run 狀態正確恢復，ERROR 節點可 rerun。
- Timeout 測試：設定 5 秒 timeout，節點在時限內被終止並標記 ERROR。

---

### Phase C — File Preview + Chat（預計 1–2 週）

**目標：** workspace 檔案可視化 + chat mode 互動。

**Deliverables：**

1. `GET /runs/:runId/workspace` + `GET /runs/:runId/workspace/file` endpoints
2. WorkspaceViewer 元件（目錄樹 + 檔案選擇）
3. FilePreview 元件（全部 renderer：MD, HTML, PDF, image, code, CSV, plain text, fallback）
4. Preview tab（有輸出才顯示）
5. workspace:change Socket.IO 事件（fs.watch 實作）
6. Chat mode（spawn chatPty + context injection）
7. Chat tab UI（輸入框 + 輸出顯示 + /approve 快捷鍵）
8. POST /runs/:runId/nodes/:nodeId/chat endpoint

**Success Criteria：**

- Pipeline 執行後，workspace 目錄樹即時更新，點擊 .md 檔案顯示渲染結果。
- PAUSED_FOR_REVIEW 時，Chat tab 啟用，輸入 `/approve` 繼續執行。
- HTML 預覽在 sandboxed iframe 中顯示，無 script 執行。

---

### Phase D — Visual Polish（預計 1–2 週）

**目標：** Graffiti 視覺系統完整實作 + UX 細節打磨。

**Deliverables：**

1. 全局 CSS 變數（色票、字型）
2. 自訂 AgentNode 元件（含狀態動畫：jitter, pulse）
3. 自訂 AgentEdge（深色線條 + Acid Yellow-Green highlight）
4. prefers-reduced-motion 支援
5. Toast 系統（右下角，error persistent，success 3s auto-dismiss）
6. Socket 斷線頂部 banner
7. NodeConfigPanel slide-in 動畫
8. 鍵盤 Delete + 3s undo toast
9. ExecutionPanel 高度拖拽調整
10. TeamLibraryPanel 寬度拖拽調整

**[TODO: Phase D 結束後評估是否加入第一批 SVG/PNG graffiti assets（~11 個），依用戶回饋決定]**

**Success Criteria：**

- Lighthouse 可訪問性評分 ≥ 85（含 prefers-reduced-motion）。
- 所有動畫在 prefers-reduced-motion: reduce 時停止。
- Desktop 1280px, 1440px, 1920px 三種寬度下 Layout 無破版。

---

## 13. Appendix

### A. Node State Diagram（文字版）

```
PENDING ──────────────────────────────► RUNNING
                                           │
                              ┌────────────┼────────────┐
                         (exit=0)      (exit≠0)     (timeout)
                              │             │             │
                              ▼             ▼             │
                           CHECKING       ERROR ◄─────────┘
                              │             │
                    ┌─────────┤             └── /rerun ──► RUNNING
               autoProceed   autoProceed
               = false       = true
                    │             │
                    ▼             ▼
           PAUSED_FOR_REVIEW   COMPLETE
                    │
          ┌─────────┤
        /approve  /rerun
          │         │
          ▼         ▼
       COMPLETE   RUNNING

PENDING/RUNNING/CHECKING/PAUSED_FOR_REVIEW
   └──── /cancel ──► SKIPPED (未啟動節點)
RUNNING └──── /cancel ──► ERROR + run state: CANCELLED
```

### B. Configuration Reference

| 環境變數                   | 預設值                            | 說明                                       |
| -------------------------- | --------------------------------- | ------------------------------------------ |
| `PORT`                     | `3000`                            | HTTP server port                           |
| `BIND_HOST`                | `127.0.0.1`                       | HTTP bind address                          |
| `DATA_ROOT`                | `./data`                          | 資料根目錄絕對路徑                         |
| `MONGODB_URI`              | `mongodb://127.0.0.1:27017/oteam` | MongoDB 連線字串                           |
| `ANTHROPIC_API_KEY`        | —                                 | Anthropic API key（優先於 config.json）    |
| `UPLOAD_MAX_MB`            | `100`                             | ZIP 上傳大小上限（MB）                     |
| `NODE_DEFAULT_TIMEOUT_SEC` | `1800`                            | 節點執行預設 timeout（秒）                 |
| `LOG_LEVEL`                | `info`                            | winston log level（error/warn/info/debug） |

`config.json`（DATA_ROOT/config.json）持久化欄位：

```typescript
interface AppConfig {
  apiKey?: string; // 加密儲存（XOR with machine-id，非生產強度，備用）
  uploadMaxMb: number;
  defaultTimeoutSeconds: number;
  autoCleanupDays: number | null; // null = 不自動清理
  bindHost: string;
}
```

### C. Run ID 生成邏輯

```typescript
async function generateRunId(): Promise<string> {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const count = await Run.countDocuments({
    runId: new RegExp(`^${date}-`),
  });
  const seq = String(count + 1).padStart(3, "0");
  return `${date}-${seq}`; // e.g. 2026-03-23-001
}
```

### D. npm Scripts

```json
{
  "scripts": {
    "dev": "concurrently \"npm run dev -w server\" \"npm run dev -w client\"",
    "build": "npm run build -w shared && npm run build -w server && npm run build -w client",
    "start": "node packages/server/dist/index.js",
    "test": "vitest run --workspace",
    "test:watch": "vitest --workspace",
    "lint": "eslint packages/*/src --ext .ts,.tsx",
    "format": "prettier --write packages/*/src"
  }
}
```

`npm start` 啟動 Express server，同時 serve `packages/client/dist/` 靜態檔案，單一 port 對外。

### E. TODO 清單匯總

| ID     | 說明                                                                                                               | 影響         |
| ------ | ------------------------------------------------------------------------------------------------------------------ | ------------ |
| TODO-1 | Phase D 結束後評估首批 SVG/PNG graffiti assets（約 11 個）是否納入                                                 | UX Polish    |
| TODO-2 | `config.json` apiKey 加密強度：目前 XOR with machine-id 為弱加密，生產場景應改用 OS keychain 或外部 secret manager | Security     |
| TODO-3 | 多用戶擴展：目前 `approvedBy` 固定為 `'local'`，多用戶時需接入認證系統                                             | Architecture |
| TODO-4 | `autoCleanupDays` 欄位已預留，Phase B 或 C 後實作定時清理 cron job                                                 | Maintenance  |
| TODO-5 | Git clone 目前限 `https://`，SSH key 支援待後續需求確認                                                            | Features     |

---

_文件結束_
