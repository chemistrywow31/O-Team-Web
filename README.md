# O-Team (Agent Office)

### Complex Tasks. Independent Contexts. Human Oversight.

> **A-Team builds the offices. O-Team makes them run like a company.**

**[English](#english)** | **[繁體中文](#繁體中文)**

---

<a id="english"></a>

## English

O-Team is a visual orchestration platform that chains multiple AI agent teams into sequential pipelines. Each team runs in its own Claude session with a clean context window, passing only structured handoff summaries to the next. Human review gates at every node ensure output quality across the entire workflow.

### The Problem

Running a single AI agent on a focused task works well. But real-world projects need **multiple specialized teams** working in sequence — frontend, backend, QA, documentation. When you try to do this in a single AI session:

- **Context degrades** — the AI loses focus as the conversation grows longer
- **Mistakes compound** — one bad output pollutes everything downstream
- **No checkpoints** — you can't review, adjust, or intervene mid-process

### The Solution

O-Team treats each AI agent team as an independent office. Like departments in a company, each office:

- **Works in isolation** — every node spawns a fresh `claude -p --output-format stream-json` session with its own full context window
- **Hands off results deliberately** — nodes exchange only structured `output.md → input.md` summaries, not raw conversation history
- **Reports to management** — human review gates let you inspect output, chat with the agent, request changes, or approve and continue

The result: multi-team AI pipelines where quality doesn't degrade as complexity grows.

### How It Connects to A-Team

[A-Team](https://github.com/anthropics/a-team) generates specialized AI agent team folders — each containing a `CLAUDE.md` definition and `.claude/agents/` with role-specific agents (backend engineer, frontend engineer, QA, etc.).

O-Team **consumes** these team folders and lets you:

1. **Upload** teams (ZIP, Git clone, or local path)
2. **Arrange** them on a visual canvas into a pipeline
3. **Execute** the pipeline with real-time chat monitoring
4. **Review** outputs at each step before proceeding

On import, O-Team scans `.claude/skills/*/SKILL.md` for A-Team-style entry-point skills (those with `disable-model-invocation: true`). If one is found, pipeline nodes invoke that team via the slash command — `/boss`, `/levi`, or whatever the team author chose — which fires the team's full coordinator workflow. The canonical `boss` skill wins when a team ships more than one candidate; ties without `boss` fall back to alphabetical order and log a warning. Teams with no entry skill run as "plain prompt" and behave exactly as before.

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  A-Team #1  │───▶│  A-Team #2  │───▶│  A-Team #3  │───▶│  A-Team #4  │
│  Research   │    │  Frontend   │    │  Backend    │    │  QA Review  │
│             │    │             │    │             │    │             │
│ output.md ──│───▶│── input.md  │    │ output.md ──│───▶│── input.md  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
      ▲                                                        │
      │            Each node = independent Claude session       │
      └──────────── Human review gate at every step ───────────┘
```

### Features

#### Team Management

- **Upload** agent teams via ZIP file, Git HTTPS clone, or local filesystem path
- **Browse** team cards with auto-parsed name, agent count, and CLAUDE.md preview
- **Inspect** full team details including agent definitions
- **Delete** teams with filesystem cleanup

#### Visual Pipeline Builder

- **Drag-and-drop** teams from the library onto a React Flow canvas
- **Connect** nodes to form sequential pipelines
- **Configure** each node: custom prompt, per-node model + effort, working directory, timeout, auto-proceed toggle
- **Auto-generate prompts** — AI suggests prompts for each node based on upstream pipeline context
- **Save/Load** workflows with unsaved-changes guard
- **Templates** — save reusable workflow templates
- **YAML Import/Export** — portable workflow definitions, CLI-compatible
- **Empty state** onboarding guide for new users

#### Prompt Chains

A lightweight alternative to the canvas for linear prompt-only pipelines.

- **Linear prompt sequences** — chain multiple prompt steps with per-step model + effort overrides
- **Reference prior outputs** — use `{{node:<id>}}` tokens to inject earlier step results into any prompt
- **Downloadable as .md** — pure Markdown format compatible with the O-Team CLI
- **YAML import** — paste a CLI pipeline YAML to pre-fill the chain editor
- **Run directly** — execute chains from the editor without touching the canvas

#### Chat-First Execution

- **Two execution modes**: Full-Auto (runs end-to-end) or Step-by-Step (pauses at each node)
- **Real-time chat UI** — watch Claude think, use tools, and produce results as structured chat bubbles
- **Activity monitor** — see which tool/agent is currently active per node
- **Follow-up prompts** — send additional instructions to the agent before approving
- **Multi-round review** — iterate on any node (including the last) until satisfied
- **Resume from any node** — reuse prior outputs up to a point, re-execute the rest
- **Skip node** — pass a node's input straight through to the next without re-running it
- **Edit output** — manually rewrite a node's output before approving
- **View assembled prompt** — audit exactly what was sent to Claude for each node
- **Run cost display** — per-node and total cost tracking
- **Task naming** — label each run for easy identification

#### Context Relay

- **Automatic handoff**: each node's `output.md` copies to the next node's `input.md`
- **Structured summaries only** — downstream nodes receive a clean handoff, not the full upstream conversation
- **Run-scoped directories** — parallel runs don't interfere with each other
- **Last-node awareness** — final node skips the output.md suffix (no downstream to hand off to)

#### Workspace & File Preview

- **File tree** with real-time updates (fs.watch + Socket.IO)
- **Multi-format preview**: Markdown, PDF, source code (syntax highlighted), images, HTML (sandboxed), CSV (tabular), plain text, binary (download)
- **Per-run workspace isolation**

#### Run History

- **Browse** all runs with date grouping, status filtering, and pagination
- **Run detail** panel with per-node state, timing, and logs
- **Workspace viewer** for inspecting run outputs after completion
- **Delete** runs with workspace cleanup
- **Concurrent runs** — multiple pipelines can run simultaneously

#### Reliability

- **Crash recovery** — server restart marks interrupted nodes as ERROR, sets run to PAUSED for manual recovery
- **Socket.IO reconnection** with automatic log catch-up via REST pagination
- **Disconnection banner** — visual indicator when WebSocket connection drops
- **Error boundary** — React error boundary prevents white-screen crashes
- **Process tree cleanup** — `tree-kill` ensures no orphan processes on cancel/timeout

#### UX Polish

- **Street Graffiti design system** — distinctive urban aesthetic with acid yellow-green, magenta, cyan accents
- **Node state animations** — pulse/jitter effects mapped to execution states
- **Keyboard shortcuts** — `Cmd+S` save, `Cmd+Enter` run, `Cmd+.` help
- **Resizable panels** — drag to resize execution panel height and team library width
- **Custom confirm dialogs** — no more browser `window.confirm`
- **Skeleton loading** — smooth loading states for runs, dashboard, workspace
- **Toast notifications** — success auto-dismiss, error persistent, with undo support
- **i18n** — English and Traditional Chinese with language switcher
- **Guided onboarding** — first-time welcome flow with one-click demo teams + sample pipeline

### Use Cases

#### Multi-Team Software Development

Chain specialized teams for end-to-end feature delivery:

```
Architecture Team → Frontend Team → Backend Team → QA Team → Docs Team
```

Each team receives the previous team's deliverables as context, works independently, and produces artifacts for the next.

#### Content Production Pipeline

Automate multi-stage content workflows:

```
Research Team → Drafting Team → Review Team → Localization Team
```

Human review gates ensure editorial quality at every stage.

#### Code Review & Refactoring

Set up quality-focused pipelines:

```
Analysis Team → Refactor Team → Test Team → Security Audit Team
```

Each stage focuses on one concern with full context isolation.

#### Data Processing & Validation

Chain analysis stages with human checkpoints:

```
Data Extraction → Transformation → Validation → Report Generation
```

### Tech Stack

| Layer     | Technology                                           |
| --------- | ---------------------------------------------------- |
| Runtime   | Node.js 22 LTS                                       |
| Language  | TypeScript 5.x                                       |
| Backend   | Express 4.x + Socket.IO 4.x                          |
| Execution | `claude -p --output-format stream-json` via node-pty |
| Database  | MongoDB 7.x + Mongoose 8.x                           |
| Frontend  | React 18 + Vite 6.x                                  |
| Canvas    | @xyflow/react 12.x                                   |
| State     | Zustand 5.x                                          |
| i18n      | i18next                                              |
| Testing   | Vitest 3.x                                           |
| Monorepo  | npm workspaces                                       |

### Getting Started

#### Prerequisites

- Node.js 22 LTS
- MongoDB 7.x (running locally or via connection string)
- [Claude CLI](https://docs.anthropic.com/en/docs/claude-code) installed and authenticated

#### Installation

```bash
git clone https://github.com/chemistrywow31/O-Team-Web.git
cd O-Team-Web
npm install
```

#### Development

```bash
# Start MongoDB (if not already running)
mongod

# Start dev servers (server + client concurrently)
npm run dev
```

The app will be available at `http://localhost:5174` (Vite dev server), with the API at `http://localhost:3001`.

#### Production

```bash
npm run build
npm start
```

Serves both API and static frontend on a single port.

#### Environment Variables

| Variable      | Default                            | Description                              |
| ------------- | ---------------------------------- | ---------------------------------------- |
| `MONGODB_URI` | `mongodb://localhost:27017/o-team` | MongoDB connection string                |
| `PORT`        | `3001`                             | Server port                              |
| `BIND_HOST`   | `127.0.0.1`                        | Bind address                             |
| `DATA_ROOT`   | `./data`                           | Storage root for teams, runs, workspaces |
| `API_KEY`     | _(none)_                           | Optional API key for system protection   |

### Architecture

```
o-team/
├── packages/
│   ├── shared/          # TypeScript types (Team, Workflow, Run, Events)
│   ├── server/          # Express API + Workflow Runner + Socket.IO
│   │   ├── api/         # REST routers (teams, workflows, runs, chat, workspace, fs, config)
│   │   ├── runner/      # Execution engine (state machine, command assembler, context relay, JSON stream parser)
│   │   ├── services/    # Business logic (team, workflow, run, file preview, chat context)
│   │   └── models/      # Mongoose schemas
│   └── client/          # React SPA
│       ├── pages/       # Dashboard, Teams, Canvas, Runs
│       ├── components/  # 50+ components (canvas, chat, execution, workspace, runs, teams, ui)
│       ├── hooks/       # useRunSocket, useChat, useActivity, useKeyboardShortcuts
│       ├── stores/      # Zustand (teamStore, workflowStore, runStore, uiStore)
│       ├── lib/         # API clients + Socket.IO client
│       └── i18n/        # EN + zh-TW translations
├── data/                # Runtime storage (gitignored)
│   ├── teams/           # Extracted/cloned team folders
│   └── runs/            # Per-run workspaces, logs, outputs
└── openspec/            # Feature specs & change history
```

#### Execution Flow

```
User clicks "Run"
  │
  ▼
Server creates Run document (workflow snapshot + run-scoped workspace)
  │
  ▼
WorkflowRunner iterates nodes sequentially
  │
  ├─▶ Node N: Assemble command (prompt + context + flags)
  │     │
  │     ▼
  │   Spawn `claude -p` via node-pty
  │     │
  │     ▼
  │   Parse stream-json output → Socket.IO → Chat UI
  │     │
  │     ▼
  │   On completion: write output.md → copy to next node's input.md
  │     │
  │     ▼
  │   autoProceed=true? ──▶ Next node
  │   autoProceed=false? ─▶ PAUSED_FOR_REVIEW
  │                           │
  │                           ▼
  │                        Human reviews:
  │                         ├─ Approve → Next node
  │                         ├─ Follow-up prompt → Continue chat
  │                         └─ Rerun → Reset & re-execute
  │
  ▼
All nodes complete → Run state = COMPLETE
```

### Project Status

O-Team is in active development. 25 phases completed covering the full feature set from foundation through onboarding.

| Area                         | Status |
| ---------------------------- | ------ |
| Team Management              | Done   |
| Canvas Builder               | Done   |
| Pipeline Execution           | Done   |
| Chat-First UI                | Done   |
| Context Relay                | Done   |
| File Preview                 | Done   |
| Run History                  | Done   |
| Crash Recovery               | Done   |
| i18n (EN/zh-TW)              | Done   |
| Visual Design                | Done   |
| UX Optimization              | Done   |
| Workflow Template Browser    | Done   |
| Workflow YAML Import/Export  | Done   |
| Prompt Chains                | Done   |
| Per-node Model & Effort      | Done   |
| Resume from Node             | Done   |
| Gate Edit + Skip             | Done   |
| Run Cost Display             | Done   |
| Prompt Auto-Generate         | Done   |
| Prompt Audit Trail           | Done   |
| Guided Onboarding            | Done   |
| Non-linear Pipelines (DAG)   | Future |
| Multi-user Auth              | Future |
| Parallel Node Execution      | Future |

### License

MIT

---

<a id="繁體中文"></a>

## 繁體中文

**[English](#english)** | **繁體中文**

### O-Team (Agent Office)

### 複雜任務。獨立上下文。人工把關。

> **A-Team 打造專業辦公室，O-Team 讓它們組成一間公司。**

O-Team 是一個視覺化編排平台，將多個 AI Agent 團隊串接成線性流水線。每個團隊在自己的 Claude session 中執行，擁有乾淨的完整上下文空間。團隊之間只透過結構化摘要交接成果——不共享對話歷史，不互相污染。每個節點都設有人工審核閘門，確保整條流水線的產出品質。

### 痛點

單一 AI Agent 處理專注任務表現很好。但真實專案需要**多個專業團隊**依序協作——前端、後端、QA、文件。當你試圖在一個 AI session 中完成所有事：

- **上下文退化** — 對話越長，AI 越容易失焦
- **錯誤累積** — 一個節點的錯誤產出污染所有下游
- **沒有檢查點** — 無法在過程中審查、調整或介入

### 解決方案

O-Team 把每個 AI Agent 團隊當作一間獨立辦公室。就像公司裡的各個部門：

- **獨立運作** — 每個節點啟動一個全新的 `claude -p --output-format stream-json` session，擁有自己完整的上下文空間
- **刻意交接** — 節點之間只傳遞結構化的 `output.md → input.md` 摘要，而非原始對話歷史
- **向管理層回報** — 人工審核閘門讓你可以檢視產出、與 Agent 對話追問、要求修改，或批准繼續

最終效果：多團隊 AI 流水線，品質不會隨複雜度增加而衰退。

### 與 A-Team 的關係

[A-Team](https://github.com/anthropics/a-team) 生成專業的 AI Agent 團隊資料夾——每個包含 `CLAUDE.md` 定義和 `.claude/agents/` 目錄中的角色化 Agent（後端工程師、前端工程師、QA 等）。

O-Team **消費**這些團隊資料夾，讓你可以：

1. **上傳** 團隊（ZIP、Git clone 或本機路徑）
2. **排列** 到視覺化畫布上組成流水線
3. **執行** 流水線，透過即時 Chat 介面監控
4. **審查** 每一步的產出，確認後再繼續

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  A-Team #1  │───▶│  A-Team #2  │───▶│  A-Team #3  │───▶│  A-Team #4  │
│  調研團隊    │    │  前端團隊    │    │  後端團隊    │    │  QA 審查    │
│             │    │             │    │             │    │             │
│ output.md ──│───▶│── input.md  │    │ output.md ──│───▶│── input.md  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
      ▲                                                        │
      │            每個節點 = 獨立的 Claude session              │
      └──────────── 每一步都有人工審核閘門 ─────────────────────┘
```

### 功能特色

#### 團隊管理

- **上傳** Agent 團隊：支援 ZIP 檔案、Git HTTPS clone、本機檔案系統路徑
- **瀏覽** 團隊卡片：自動解析團隊名稱、Agent 數量、CLAUDE.md 預覽
- **檢視** 完整團隊詳情，包含 Agent 定義
- **刪除** 團隊，連同檔案系統一併清理

#### 視覺化流水線建構器

- **拖拽** 團隊從資料庫到 React Flow 畫布上
- **連線** 節點形成線性流水線
- **配置** 每個節點：自訂提示詞、每節點模型與思考強度、工作目錄、逾時時間、自動繼續開關
- **自動產生提示** — AI 根據上游 pipeline 上下文為每個節點建議提示詞
- **儲存/載入** 工作流，含未儲存變更防護
- **範本** — 儲存可重複使用的工作流範本
- **YAML 匯入/匯出** — 可攜式工作流定義，與 CLI 相容
- **空畫布引導** — 新手使用引導

#### 提示鏈（Prompt Chains）

相對於畫布的輕量替代方案，適用於純提示詞的線性流水線。

- **線性提示序列** — 串接多個提示步驟，每步可覆寫 model 與 effort
- **引用前步輸出** — 用 `{{node:<id>}}` 把前面步驟的結果注入到任意提示裡
- **下載為 .md** — 純 Markdown 格式，與 O-Team CLI 相容
- **YAML 匯入** — 貼上 CLI pipeline YAML 即可預填編輯器
- **直接執行** — 在編輯器按下執行就跑，不用切到畫布

#### Chat 優先執行模式

- **兩種執行模式**：全自動（一路跑到底）或逐步執行（每個節點暫停審查）
- **即時 Chat 介面** — 觀看 Claude 思考、使用工具、產出結果，以結構化聊天氣泡呈現
- **活動監視器** — 查看每個節點當前活躍的工具/Agent
- **追問提示** — 在批准前對 Agent 發送額外指示
- **多輪審查** — 任何節點（包括最後一個）都可反覆迭代至滿意
- **從指定節點續跑** — 保留前面節點的輸出，只重跑後面
- **跳過節點** — 不執行某節點，直接把輸入傳給下一個
- **編輯輸出** — 批准前手動改寫節點輸出
- **檢視組裝完成的 Prompt** — 稽核每個節點實際送給 Claude 的內容
- **執行費用顯示** — 逐節點與總費用追蹤
- **任務命名** — 為每次執行標記名稱，方便辨識

#### 上下文接力

- **自動交接**：每個節點的 `output.md` 自動複製為下一個節點的 `input.md`
- **只傳結構化摘要** — 下游節點收到的是乾淨的交接文件，不是上游的完整對話
- **執行區隔目錄** — 平行執行的流水線互不干擾
- **末節點感知** — 最後一個節點不附加 output.md 後綴（沒有下游需要交接）

#### 工作區與檔案預覽

- **檔案樹** 即時更新（fs.watch + Socket.IO）
- **多格式預覽**：Markdown、PDF、程式碼（語法高亮）、圖片、HTML（沙盒隔離）、CSV（表格）、純文字、二進位（下載）
- **每次執行獨立工作區**

#### 執行歷史

- **瀏覽** 所有執行記錄，支援日期分組、狀態篩選、分頁
- **執行詳情** 面板：逐節點狀態、耗時、日誌
- **工作區檢視器**：完成後查看執行產出
- **刪除** 執行記錄，連同工作區清理
- **並行執行** — 多條流水線可同時運行

#### 可靠性

- **當機恢復** — 伺服器重啟時，中斷的節點標記為 ERROR，執行設為 PAUSED 待人工處理
- **Socket.IO 斷線重連** — 自動透過 REST 分頁補回遺漏的日誌
- **斷線提示條** — WebSocket 斷線時的視覺提示
- **錯誤邊界** — React Error Boundary 防止白畫面崩潰
- **行程樹清理** — `tree-kill` 確保取消/逾時不留孤兒行程

#### 使用者體驗

- **街頭塗鴉設計系統** — 鮮明的城市美學，搭配酸黃綠、洋紅、青色強調色
- **節點狀態動畫** — 脈衝/抖動效果對應執行狀態
- **鍵盤快捷鍵** — `Cmd+S` 儲存、`Cmd+Enter` 執行、`Cmd+.` 說明
- **可調整面板** — 拖拽調整執行面板高度與團隊庫寬度
- **自訂確認對話框** — 不再使用瀏覽器原生 `window.confirm`
- **骨架載入畫面** — 執行列表、儀表板、工作區的平滑載入狀態
- **Toast 通知** — 成功自動消失、錯誤持續顯示、支援復原操作
- **國際化** — 英文與繁體中文，側邊欄語言切換
- **新手引導** — 首次造訪的歡迎流程，一鍵載入示範團隊與範例流水線

### 使用場景

#### 多團隊軟體開發

串接專業團隊進行端到端功能交付：

```
架構團隊 → 前端團隊 → 後端團隊 → QA 團隊 → 文件團隊
```

每個團隊接收前一個團隊的交付成果作為上下文，獨立作業，產出交給下一個。

#### 內容生產流水線

自動化多階段內容工作流：

```
調研團隊 → 撰稿團隊 → 審稿團隊 → 本地化團隊
```

人工審核閘門確保每個階段的編輯品質。

#### 程式碼審查與重構

建立品質導向的流水線：

```
分析團隊 → 重構團隊 → 測試團隊 → 安全稽核團隊
```

每個階段專注一個關注點，上下文完全隔離。

#### 資料處理與驗證

串接分析階段，配合人工檢查點：

```
資料擷取 → 轉換處理 → 驗證確認 → 報告生成
```

### 技術架構

| 層級     | 技術                                                 |
| -------- | ---------------------------------------------------- |
| 執行環境 | Node.js 22 LTS                                       |
| 語言     | TypeScript 5.x                                       |
| 後端     | Express 4.x + Socket.IO 4.x                          |
| 執行引擎 | `claude -p --output-format stream-json` via node-pty |
| 資料庫   | MongoDB 7.x + Mongoose 8.x                           |
| 前端     | React 18 + Vite 6.x                                  |
| 畫布     | @xyflow/react 12.x                                   |
| 狀態管理 | Zustand 5.x                                          |
| 國際化   | i18next                                              |
| 測試     | Vitest 3.x                                           |
| 單體倉庫 | npm workspaces                                       |

### 快速開始

#### 前置需求

- Node.js 22 LTS
- MongoDB 7.x（本機運行或遠端連線）
- [Claude CLI](https://docs.anthropic.com/en/docs/claude-code) 已安裝並完成認證

#### 安裝

```bash
git clone https://github.com/chemistrywow31/O-Team-Web.git
cd O-Team-Web
npm install
```

#### 開發模式

```bash
# 啟動 MongoDB（若尚未運行）
mongod

# 啟動開發伺服器（server + client 同時啟動）
npm run dev
```

應用程式將在 `http://localhost:5174`（Vite 開發伺服器）提供服務，API 在 `http://localhost:3001`。

#### 正式環境

```bash
npm run build
npm start
```

單一 port 同時服務 API 與前端靜態檔案。

#### 環境變數

| 變數          | 預設值                             | 說明                               |
| ------------- | ---------------------------------- | ---------------------------------- |
| `MONGODB_URI` | `mongodb://localhost:27017/o-team` | MongoDB 連線字串                   |
| `PORT`        | `3001`                             | 伺服器 port                        |
| `BIND_HOST`   | `127.0.0.1`                        | 綁定位址                           |
| `DATA_ROOT`   | `./data`                           | 團隊、執行記錄、工作區的儲存根目錄 |
| `API_KEY`     | _(無)_                             | 選用的 API key 系統保護            |

### 專案目錄結構

```
o-team/
├── packages/
│   ├── shared/          # TypeScript 共用型別（Team, Workflow, Run, Events）
│   ├── server/          # Express API + 工作流執行引擎 + Socket.IO
│   │   ├── api/         # REST 路由（teams, workflows, runs, chat, workspace, fs, config）
│   │   ├── runner/      # 執行引擎（狀態機、命令組裝、上下文接力、JSON 串流解析）
│   │   ├── services/    # 商業邏輯（team, workflow, run, 檔案預覽, chat 上下文）
│   │   └── models/      # Mongoose schemas
│   └── client/          # React SPA
│       ├── pages/       # 儀表板、團隊、畫布、執行歷史
│       ├── components/  # 50+ 元件（canvas, chat, execution, workspace, runs, teams, ui）
│       ├── hooks/       # useRunSocket, useChat, useActivity, useKeyboardShortcuts
│       ├── stores/      # Zustand（teamStore, workflowStore, runStore, uiStore）
│       ├── lib/         # API 客戶端 + Socket.IO 客戶端
│       └── i18n/        # EN + zh-TW 翻譯
├── data/                # 執行期儲存（gitignored）
│   ├── teams/           # 解壓/clone 的團隊資料夾
│   └── runs/            # 每次執行的工作區、日誌、產出
└── openspec/            # 功能規格與變更歷史
```

### 專案狀態

O-Team 正在積極開發中。已完成 25 個階段，涵蓋從基礎建設到新手引導的完整功能。

| 領域                    | 狀態 |
| ----------------------- | ---- |
| 團隊管理                | 完成 |
| 畫布建構器              | 完成 |
| 流水線執行              | 完成 |
| Chat 優先介面           | 完成 |
| 上下文接力              | 完成 |
| 檔案預覽                | 完成 |
| 執行歷史                | 完成 |
| 當機恢復                | 完成 |
| 國際化（EN/zh-TW）      | 完成 |
| 視覺設計                | 完成 |
| 使用者體驗優化          | 完成 |
| 工作流範本瀏覽器        | 完成 |
| 工作流 YAML 匯入/匯出   | 完成 |
| 提示鏈（Prompt Chains） | 完成 |
| 每節點 Model 與 Effort  | 完成 |
| 從節點續跑              | 完成 |
| 閘門編輯 + 跳過         | 完成 |
| 執行費用顯示            | 完成 |
| 提示自動產生            | 完成 |
| 提示稽核軌跡            | 完成 |
| 新手引導                | 完成 |
| 非線性流水線（DAG）     | 未來 |
| 多用戶認證              | 未來 |
| 平行節點執行            | 未來 |

### 授權

MIT
