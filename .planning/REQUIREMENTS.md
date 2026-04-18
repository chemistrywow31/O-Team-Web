# Requirements: O-Team (Agent Office)

**Defined:** 2026-03-23
**Core Value:** 用戶可以將多個 AI Agent 團隊串接成 Pipeline，一鍵執行並即時監控，在關鍵節點進行人工審核與互動

## v1 Requirements

### Project Foundation

- [x] **FOUND-01**: npm workspaces monorepo 骨架建立（shared / server / client）
- [x] **FOUND-02**: TypeScript 全端共用型別定義（Team, Workflow, Run, Node interfaces）
- [x] **FOUND-03**: MongoDB 連線 + Mongoose schema 建立（Team, Workflow, Run）
- [x] **FOUND-04**: Express server 基礎架構（middleware, error handling, CORS, validation）
- [x] **FOUND-05**: Vite + React 基礎架構（Router, Zustand stores, Sidebar layout）
- [x] **FOUND-06**: ESLint + Prettier + Vitest 基礎配置

### Teams Management

- [x] **TEAM-01**: 用戶可以透過 ZIP 上傳 AI Agent 團隊
- [x] **TEAM-02**: 用戶可以透過 Git clone (HTTPS) 匯入團隊
- [x] **TEAM-03**: 用戶可以透過本機路徑 (symlink) 匯入團隊
- [x] **TEAM-04**: 系統自動從 CLAUDE.md 第一行 H1 解析團隊名稱
- [x] **TEAM-05**: 用戶可以查看團隊列表（卡片式）
- [x] **TEAM-06**: 用戶可以查看團隊詳情（CLAUDE.md 完整內容、Agent 數量）
- [x] **TEAM-07**: 用戶可以刪除團隊（MongoDB + 檔案系統同步刪除）
- [x] **TEAM-08**: ZIP 上傳驗證（大小限制、路徑遍歷防護、必須含 CLAUDE.md、ZIP bomb 防護）

### Canvas Builder

- [x] **CANV-01**: 用戶可以從 Team Library 拖拽 Team Card 至 Canvas 建立節點
- [x] **CANV-02**: 用戶可以透過拖拽 handle 連接節點建立 Edge
- [x] **CANV-03**: 用戶可以點擊節點開啟 Config Panel 設定 command / workingDir / paths / timeout / autoProceed
- [x] **CANV-04**: 用戶可以選取節點後按 Delete 鍵刪除（含 3s undo toast）
- [x] **CANV-05**: 用戶可以儲存 Workflow
- [x] **CANV-06**: 用戶可以將 Workflow 另存為 Template
- [x] **CANV-07**: Team Library Panel（左側 220px，可搜尋，可拖拽）
- [x] **CANV-08**: Node Config Panel（右側 320px float overlay，slide-in 動畫）

### Pipeline Execution -- Single Node

- [x] **EXEC-00**: Pipeline 執行模式切換 — 全自動模式（所有節點 autoProceed=true，一次跑到底）vs 逐步審核模式（每個節點完成後 PAUSED_FOR_REVIEW）
- [x] **EXEC-01**: 用戶點擊 Run 按鈕啟動 Pipeline 執行
- [x] **EXEC-02**: 後端透過 node-pty spawn CLI 行程執行節點 command
- [x] **EXEC-03**: PTY stdout 以 80ms batch 透過 Socket.IO 串流至前端
- [x] **EXEC-04**: 前端 xterm.js 即時顯示 CLI 輸出
- [x] **EXEC-05**: Canvas 切換為 Execution Mode（唯讀，節點顯示狀態）
- [x] **EXEC-06**: Execution Panel（底部 40vh）含 Terminal Tab

### Pipeline Execution -- Multi-Node Flow

- [x] **FLOW-01**: 多節點線性 Pipeline 依序執行（Runner 狀態機）
- [x] **FLOW-02**: 節點狀態機完整實作（PENDING -> RUNNING -> CHECKING -> COMPLETE/ERROR/PAUSED_FOR_REVIEW）
- [x] **FLOW-03**: autoProceed=true 時 COMPLETE 後自動執行下一節點
- [x] **FLOW-04**: autoProceed=false 時進入 PAUSED_FOR_REVIEW 等待人工審核
- [x] **FLOW-05**: 用戶可以 approve PAUSED_FOR_REVIEW 節點繼續執行
- [x] **FLOW-06**: 用戶可以 rerun ERROR 或 COMPLETE 節點（後續節點重設為 PENDING）
- [x] **FLOW-07**: 用戶可以 cancel 進行中的 Run（SIGTERM 當前節點，PENDING 節點標記 SKIPPED）
- [x] **FLOW-08**: 每節點 timeout（SIGTERM -> 5s -> SIGKILL 兩段終止）
- [x] **FLOW-09**: tree-kill 遞迴終止 process tree
- [x] **FLOW-10**: 雙軌 log 寫入（.raw.log 含 ANSI + .clean.log strip-ansi）

### Crash Recovery & Reconnect

- [ ] **RECV-01**: Server 重啟時恢復 RUNNING/PAUSED runs（recoverRuns）
- [ ] **RECV-02**: RUNNING 節點標記為 ERROR，Run 狀態設為 PAUSED
- [x] **RECV-03**: Socket.IO 自動重連（內建 exponential backoff）
- [x] **RECV-04**: 重連後透過 REST log API（offset）補齊遺失的 PTY 輸出
- [x] **RECV-05**: Server emit catchup:required 通知 client 補齊 offset

### File Preview & Workspace

- [x] **FILE-01**: Workspace 目錄樹 API（GET /runs/:runId/workspace）
- [x] **FILE-02**: Workspace 檔案內容 API（GET /runs/:runId/workspace/file + path traversal 防護）
- [x] **FILE-03**: WorkspaceViewer 元件（FileTree + FilePreview）
- [x] **FILE-04**: Markdown 渲染（react-markdown 9.x，GFM，code block 語法高亮）
- [x] **FILE-05**: PDF 渲染（react-pdf 9.x，逐頁捲動）
- [x] **FILE-06**: 程式碼語法高亮（react-syntax-highlighter 15.x Prism，dark theme）
- [x] **FILE-07**: Image 直接顯示（png/jpg/gif/webp/svg）
- [x] **FILE-08**: HTML sandboxed iframe 預覽（禁止 scripts）
- [x] **FILE-09**: CSV 轉 HTML table（最多 1000 行）
- [x] **FILE-10**: 純文字 / log 顯示（pre + JetBrains Mono）
- [x] **FILE-11**: 二進位檔案 fallback 下載按鈕
- [x] **FILE-12**: 檔案 > 5MB 截斷警告（顯示前 50KB）
- [x] **FILE-13**: Preview Tab（有輸出時顯示）
- [x] **FILE-14**: workspace:change Socket.IO 事件（fs.watch 即時更新）

### Chat Mode

- [x] **CHAT-01**: PAUSED_FOR_REVIEW 時透過後端 spawn CLI PTY 進行 AI 對話（chatPty）
- [x] **CHAT-02**: 自動生成 .chat-context-{nodeId}.md（node info + last 5000 chars log + workspace tree 3 levels）注入 chatPty
- [x] **CHAT-03**: 後端解析 chatPty 輸出，透過 Socket.IO 以結構化訊息格式（role + content）推送至前端
- [x] **CHAT-04**: Chat UI 以訊息氣泡式介面呈現對話（非 terminal），符合 Graffiti 視覺風格
- [x] **CHAT-05**: 用戶輸入訊息透過 POST /chat 寫入 chatPty，前端即時顯示 AI 回應氣泡
- [x] **CHAT-06**: Chat 介面提供 Approve 按鈕與快捷操作，點擊觸發 approveNode() + 終止 chatPty
- [x] **CHAT-07**: Chat Tab（PAUSED_FOR_REVIEW 才顯示）整合於 Execution Panel，含訊息列表 + 輸入框 + 操作按鈕
- [x] **CHAT-08**: Chat 結束後刪除 .chat-context-* 暫存檔

### Run History

- [x] **HIST-01**: Run 列表頁面（依日期分組，狀態 icon）
- [x] **HIST-02**: Run 詳情 Panel（Run meta + NodeStateList + WorkspaceViewer）
- [x] **HIST-03**: Run 列表支援 workflowId / state / limit / offset 查詢

### Visual Polish

- [x] **VIZZ-01**: 全局 CSS 變數（Graffiti 色票 + 字型）
- [x] **VIZZ-02**: 自訂 AgentNode 元件（含狀態色彩映射 + jitter / pulse 動畫）
- [x] **VIZZ-03**: 自訂 AgentEdge（深色線條 + Acid Yellow-Green highlight）
- [x] **VIZZ-04**: prefers-reduced-motion 支援（所有動畫停止）
- [x] **VIZZ-05**: Toast 系統（右下角 max 3，error persistent，success 3s，undo action）
- [x] **VIZZ-06**: Socket 斷線頂部全寬 banner（"連線中斷，重新連線中…"）
- [x] **VIZZ-07**: NodeConfigPanel slide-in 動畫
- [x] **VIZZ-08**: ExecutionPanel 高度拖拽調整（20-70vh）
- [x] **VIZZ-09**: TeamLibraryPanel 寬度拖拽調整
- [ ] **VIZZ-10**: Lighthouse 可訪問性評分 >= 85

### Config & API

- [x] **CONF-01**: GET /config 取得系統設定（隱藏敏感值）
- [x] **CONF-02**: PUT /config 更新設定（持久化至 config.json）
- [x] **CONF-03**: API key 解析（env > config.json，永不回傳/記錄）
- [x] **CONF-04**: 統一錯誤回應格式（error code + message + details）

## v2 Requirements

### Multi-User

- **MULT-01**: 認證系統（API key / JWT）
- **MULT-02**: 多用戶 approve 追蹤（approvedBy 欄位）
- **MULT-03**: 使用者權限管理

### Advanced Pipeline

- **PIPE-01**: 非線性 DAG Pipeline（並行分支 + 合併）
- **PIPE-02**: 條件節點（if/else 分支）
- **PIPE-03**: 迴圈節點（retry / loop）

### Enhanced Features

- **FEAT-01**: Git SSH clone 支援
- **FEAT-02**: OAuth 登入（Google, GitHub）
- **FEAT-03**: 自動清理 cron job（autoCleanupDays）
- **FEAT-04**: Graffiti asset slot 系統（~11 個 SVG/PNG assets）
- **FEAT-05**: OS keychain 加密 API key 儲存

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mobile responsive | Desktop-only tool (1280/1440/1920px) |
| Real-time collaboration | Single-user local tool |
| Non-linear DAG pipelines | v1 complexity limit, linear serial only |
| OAuth / SSO | Email/password not needed, API key reserved |
| Git SSH support | v1 HTTPS only |
| Container orchestration | Node.js monolith sufficient for single-user |
| E2E browser testing | Vitest unit/integration sufficient for v1 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOUND-01 | Phase 1 | Complete |
| FOUND-02 | Phase 1 | Complete |
| FOUND-03 | Phase 1 | Complete |
| FOUND-04 | Phase 1 | Complete |
| FOUND-05 | Phase 1 | Complete |
| FOUND-06 | Phase 1 | Complete |
| TEAM-01 | Phase 2 | Complete |
| TEAM-02 | Phase 2 | Complete |
| TEAM-03 | Phase 2 | Complete |
| TEAM-04 | Phase 2 | Complete |
| TEAM-05 | Phase 2 | Complete |
| TEAM-06 | Phase 2 | Complete |
| TEAM-07 | Phase 2 | Complete |
| TEAM-08 | Phase 2 | Complete |
| CANV-01 | Phase 3 | Complete |
| CANV-02 | Phase 3 | Complete |
| CANV-03 | Phase 3 | Complete |
| CANV-04 | Phase 3 | Complete |
| CANV-05 | Phase 3 | Complete |
| CANV-06 | Phase 3 | Complete |
| CANV-07 | Phase 3 | Complete |
| CANV-08 | Phase 3 | Complete |
| EXEC-00 | Phase 4 | Complete |
| EXEC-01 | Phase 4 | Complete |
| EXEC-02 | Phase 4 | Complete |
| EXEC-03 | Phase 4 | Complete |
| EXEC-04 | Phase 4 | Complete |
| EXEC-05 | Phase 4 | Complete |
| EXEC-06 | Phase 4 | Complete |
| FLOW-01 | Phase 5 | Complete |
| FLOW-02 | Phase 5 | Complete |
| FLOW-03 | Phase 5 | Complete |
| FLOW-04 | Phase 5 | Complete |
| FLOW-05 | Phase 5 | Complete |
| FLOW-06 | Phase 5 | Complete |
| FLOW-07 | Phase 5 | Complete |
| FLOW-08 | Phase 5 | Complete |
| FLOW-09 | Phase 5 | Complete |
| FLOW-10 | Phase 5 | Complete |
| RECV-01 | Phase 6 | Pending |
| RECV-02 | Phase 6 | Pending |
| RECV-03 | Phase 6 | Complete |
| RECV-04 | Phase 6 | Complete |
| RECV-05 | Phase 6 | Complete |
| FILE-01 | Phase 7 | Complete |
| FILE-02 | Phase 7 | Complete |
| FILE-03 | Phase 7 | Complete |
| FILE-04 | Phase 7 | Complete |
| FILE-05 | Phase 7 | Complete |
| FILE-06 | Phase 7 | Complete |
| FILE-07 | Phase 7 | Complete |
| FILE-08 | Phase 7 | Complete |
| FILE-09 | Phase 7 | Complete |
| FILE-10 | Phase 7 | Complete |
| FILE-11 | Phase 7 | Complete |
| FILE-12 | Phase 7 | Complete |
| FILE-13 | Phase 7 | Complete |
| FILE-14 | Phase 7 | Complete |
| CHAT-01 | Phase 8 | Complete |
| CHAT-02 | Phase 8 | Complete |
| CHAT-03 | Phase 8 | Complete |
| CHAT-04 | Phase 8 | Complete |
| CHAT-05 | Phase 8 | Complete |
| CHAT-06 | Phase 8 | Complete |
| CHAT-07 | Phase 8 | Complete |
| CHAT-08 | Phase 8 | Complete |
| HIST-01 | Phase 9 | Complete |
| HIST-02 | Phase 9 | Complete |
| HIST-03 | Phase 9 | Complete |
| VIZZ-01 | Phase 10 | Complete |
| VIZZ-02 | Phase 10 | Complete |
| VIZZ-03 | Phase 10 | Complete |
| VIZZ-04 | Phase 10 | Complete |
| VIZZ-05 | Phase 10 | Complete |
| VIZZ-06 | Phase 10 | Complete |
| VIZZ-07 | Phase 10 | Complete |
| VIZZ-08 | Phase 10 | Complete |
| VIZZ-09 | Phase 10 | Complete |
| VIZZ-10 | Phase 10 | Pending |
| CONF-01 | Phase 11 | Complete |
| CONF-02 | Phase 11 | Complete |
| CONF-03 | Phase 11 | Complete |
| CONF-04 | Phase 11 | Complete |

**Coverage:**
- v1 requirements: 83 total
- Mapped to phases: 83
- Unmapped: 0

---
*Requirements defined: 2026-03-23*
*Last updated: 2026-03-23 after user feedback — added EXEC-00 (execution mode toggle), revised CHAT-01~08 (chat UI instead of terminal)*
