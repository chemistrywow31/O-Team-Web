## Why

Phase 4 建立了單節點執行的完整鏈路（PTY spawn → Socket.IO 串流 → xterm.js 顯示），但 O-Team 的核心功能是「多個 AI Agent 團隊串接成 Pipeline」。Phase 5 實作完整的多節點線性 Pipeline 執行邏輯——節點狀態機、自動串接、人工審核（approve/rerun/cancel）、timeout 兩段終止、process tree kill——讓用戶可以建立多節點 Workflow 並完整執行到底，在關鍵節點進行人工審核與干預，確保 AI 工作流程的品質與可控性。

## What Changes

- 實作完整節點狀態機（PENDING → RUNNING → CHECKING → COMPLETE/ERROR/PAUSED_FOR_REVIEW，含所有轉換路徑）
- 擴展 WorkflowRunner 為完整多節點 Pipeline Runner：依序執行、autoProceed 自動串接、暫停等待審核
- 新增 approve API（POST /runs/:runId/nodes/:nodeId/approve）：審核通過後繼續下一節點
- 新增 rerun API（POST /runs/:runId/nodes/:nodeId/rerun）：重新執行節點並重設後續節點
- 新增 cancel API（POST /runs/:runId/cancel）：終止當前行程，PENDING 節點標記 SKIPPED
- 實作 timeout 機制：每節點 configurable timeout，SIGTERM → 5 秒寬限 → SIGKILL 兩段終止
- 實作 tree-kill 遞迴終止 process tree（確保子行程也被終止）
- 新增 log 查詢 API（GET /runs/:runId/nodes/:nodeId/log）：支援 raw/clean 類型選擇與分頁
- 前端新增 Approve / Rerun / Cancel 操作按鈕與 UI 狀態處理
- 完善 Socket.IO run:complete 最終事件推播

## Capabilities

### New Capabilities

- `node-state-machine`: 完整節點狀態機定義與所有合法轉換路徑，含 CHECKING 中間狀態
- `pipeline-runner`: 多節點線性 Pipeline 依序執行，autoProceed 自動串接邏輯
- `human-review`: approve / rerun / cancel 三種人工干預操作及其 API、前端 UI
- `process-lifecycle`: 每節點 timeout 計時、SIGTERM → SIGKILL 兩段終止、tree-kill 遞迴子行程清理
- `dual-track-logging`: log 查詢 API（raw/clean 選擇、offset/limit 分頁）

### Modified Capabilities

- `pty-execution`（Phase 4）: 擴展 PTYManager 支援 kill 方法與 tree-kill 整合
- `execution-streaming`（Phase 4）: 新增 run:complete 最終事件
- `execution-mode-ui`（Phase 4）: 新增 Approve / Rerun / Cancel 操作按鈕
- `run-creation`（Phase 4）: RunNode 初始化時支援個別節點 timeoutSeconds 設定

## Impact

- **Code**: 新增約 15-20 個檔案，擴展 Phase 4 的 runner、API、前端元件
- **Dependencies**: 使用已安裝的 tree-kill 1.x 用於遞迴行程終止
- **Database**: Run / RunNode documents 新增更多狀態轉換和欄位更新（approvedBy, approvedAt, errorMessage）
- **API**: 新增 3 個 action endpoints（approve, rerun, cancel）和 1 個 log 查詢 endpoint
- **Socket.IO**: 新增 run:complete 事件，擴展 run:node:state 事件的 payload
