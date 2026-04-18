## Context

Phase 1-3 已建立 monorepo 骨架、Team CRUD、Canvas Workflow 設計器。Phase 4 的目標是讓系統具備「執行」能力——用戶可以從 Canvas 啟動 Pipeline，後端 spawn CLI 行程並即時串流輸出到前端終端機。

本 phase 聚焦於單節點執行的完整鏈路。多節點串接、人工審核、timeout、cancel 等進階流程在 Phase 5 實作。

技術棧：node-pty 1.x（PTY spawn）、Socket.IO 4.x（即時串流）、xterm.js 5.x（前端終端機）、strip-ansi 7.x（clean log 生成）。

## Goals / Non-Goals

**Goals:**

- POST /runs API 可建立 Run document 並啟動第一個節點的執行
- node-pty 成功 spawn CLI 行程，以 80ms batch 透過 Socket.IO 串流 stdout 至前端
- 前端 xterm.js 即時顯示 CLI 輸出，無明顯延遲
- Canvas 可切換為 Execution Mode，節點顯示即時狀態（PENDING → RUNNING → COMPLETE/ERROR）
- ExecutionPanel 提供 Terminal tab 顯示當前節點的終端機輸出
- 支援 Full-Auto 和 Step-by-Step 兩種執行模式
- 單節點 exit code 0 正確觸發 COMPLETE 或 PAUSED_FOR_REVIEW（依 autoProceed 設定）

**Non-Goals:**

- 不實作多節點自動串接（Phase 5: pipeline-runner）
- 不實作 approve / rerun / cancel 操作（Phase 5: human-review）
- 不實作 timeout 和 tree-kill 兩段終止（Phase 5: process-lifecycle）
- 不實作 Chat Mode 人機互動（Phase 8）
- 不實作 Run 歷史列表和日誌回放（Phase 9）
- 不實作 file preview（Phase 7）

## Decisions

### D1: PTY batch flush 間隔 80ms

**選擇**: 80ms 定時 batch flush，累積 buffer 後一次性透過 Socket.IO emit
**替代方案**: 逐字元即時 emit（延遲最低）、200ms batch（降低頻寬）、背壓控制
**理由**: 80ms 在人眼感知（~100ms）內，兼顧即時感與網路效率。逐字元會產生過多 Socket.IO 訊息，200ms 會讓用戶感到明顯延遲。80ms 是 terminal emulator 常見的 batch 間隔。

### D2: WorkflowRunner 架構 — 單例服務 + in-memory Run 狀態

**選擇**: WorkflowRunner 作為 singleton service，active run 狀態保持在 memory 中
**替代方案**: 每個 run 獨立 worker thread、基於 queue 的架構
**理由**: v1 限制為線性串行（同一時間最多 1 個節點執行），單例 service 足夠。In-memory 狀態避免頻繁 DB polling，關鍵狀態變更時同步寫入 MongoDB。Worker thread 增加複雜度但 v1 無 concurrent run 需求。

### D3: Run ID 格式 YYYY-MM-DD-NNN

**選擇**: 日期 + 當日序號（3 位 zero-padded），例如 `2026-03-23-001`
**替代方案**: UUID v4、nanoid、MongoDB ObjectId 直接使用
**理由**: 規格文件已確定此格式。人類可讀，自帶時間資訊，方便日誌搜尋和排序。序號透過查詢當日最大 runId 後遞增生成。

### D4: Socket.IO room 命名慣例

**選擇**: `run:{runId}` 用於 run-level 事件，`run:{runId}:node:{nodeId}` 用於 node-level PTY 輸出
**替代方案**: 單一 room per run（所有事件混在一起）、namespace-based 隔離
**理由**: 雙層 room 讓前端可以精確訂閱——只看特定節點輸出時 join node room，觀看整體狀態時 join run room。Namespace 會增加連線數，room-based 更輕量。

### D5: xterm.js 配置 — 禁用 stdin

**選擇**: `disableStdin: true`，Terminal 為純輸出顯示
**替代方案**: 啟用 stdin 允許用戶輸入
**理由**: Phase 4 的 PTY 行程不接受互動輸入（Claude CLI 等工具的互動由 Phase 8 Chat Mode 處理）。禁用 stdin 避免用戶誤觸鍵盤產生非預期行為。

### D6: Workspace 目錄結構

**選擇**: `DATA_ROOT/runs/{runId}/workspace/` 作為所有節點的共享工作目錄
**替代方案**: 每節點獨立 workspace、使用 tmpdir
**理由**: 規格文件定義 workspace root 為跨節點共享（全域 context），讓 Pipeline 中後續節點可以讀取前節點的輸出。每節點的 workingDir 是 workspace 下的相對路徑子目錄。

### D7: Execution Mode 為 Canvas 唯讀狀態

**選擇**: Canvas 進入 Execution Mode 時禁用所有拖拽和編輯操作，節點僅顯示狀態
**替代方案**: 允許邊執行邊編輯（live editing）
**理由**: 執行中修改 workflow 會產生不一致狀態（workflowSnapshot 已鎖定）。唯讀模式確保用戶專注於監控執行，避免誤操作。

## Risks / Trade-offs

- **node-pty 平台相容性** → macOS 和 Linux 的 PTY 行為可能不同。Mitigation: 統一使用 `shell -c command` 包裝，設定 xterm-256color term type。
- **Socket.IO 大量輸出背壓** → 長時間執行的 CLI 可能產生大量 stdout。Mitigation: 80ms batch flush 限制 emit 頻率；前端 xterm.js scrollback 設定 10000 行上限。
- **Run 建立競態** → 同一 workflow 同時觸發多次 run。Mitigation: API 層檢查 WORKFLOW_ALREADY_RUNNING（409 conflict），v1 限制同一 workflow 同時只能有一個 active run。
- **記憶體洩漏** → PTY 行程異常退出時 buffer 和 interval 未清理。Mitigation: PTYManager 在 exit 和 error 事件中統一清理 timer 和 stream。
