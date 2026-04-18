## Why

O-Team 的核心價值在於讓用戶能一鍵執行 AI Agent Pipeline 並即時監控輸出。Phase 1-3 已建立了 monorepo 骨架、Team 管理、和 Canvas Workflow 設計器，但目前系統尚無任何執行能力。Phase 4 實作單節點執行的完整鏈路——從用戶點擊 Run 按鈕、後端 node-pty spawn CLI 行程、PTY stdout 透過 Socket.IO 即時串流、到前端 xterm.js 顯示終端機輸出——建立 Pipeline 執行引擎的基礎骨幹，讓後續 Phase 5 的多節點串接得以在此基礎上擴展。

## What Changes

- 建立 Runs REST API（POST /runs 建立並啟動執行、GET /runs/:runId 查詢執行狀態）
- 實作 Run ID 生成邏輯（YYYY-MM-DD-NNN 格式，每日計數）
- 建立 PTYManager 服務：node-pty spawn CLI 行程，80ms batch flush 串流輸出
- 建立 WorkflowRunner 服務（單節點版本）：管理節點啟動、PTY 生命週期、exit code 處理
- 建立 Socket.IO room 機制（run:{runId}, run:{runId}:node:{nodeId}）與即時事件推播（run:state, run:node:state, pty:output）
- 建立前端 Execution Mode：Canvas 切換為唯讀模式，節點即時顯示執行狀態
- 建立 ExecutionPanel（底部 40vh），含 Terminal tab 以 xterm.js 顯示 CLI 輸出
- 建立 Full-Auto / Step-by-Step 執行模式切換 UI
- 建立 runStore Zustand store（activeRun, startRun, handleNodeStateUpdate, handleRunComplete）
- 建立 workspace 目錄建立邏輯（DATA_ROOT/runs/{runId}/workspace/）

## Capabilities

### New Capabilities

- `run-creation`: Run 建立 API、Run ID 生成（YYYY-MM-DD-NNN）、workspace 目錄建立、workflowSnapshot 快照
- `pty-execution`: node-pty spawn CLI 行程、80ms batch flush、雙軌 log 寫入（.raw.log + .clean.log）
- `execution-streaming`: Socket.IO room 管理、pty:output 即時串流事件、run:state / run:node:state 狀態推播
- `execution-mode-ui`: Canvas Execution Mode（唯讀、節點狀態顯示）、ExecutionPanel（底部 40vh）、Terminal tab（xterm.js）
- `execution-mode-toggle`: Full-Auto（全自動）vs Step-by-Step（逐步審核）執行模式切換

### Modified Capabilities

(None — 本 phase 為全新執行引擎功能)

## Impact

- **Code**: 新增約 20-25 個檔案，涵蓋 server runner 模組、API routes、Socket.IO handlers、前端 execution UI 元件
- **Dependencies**: 使用已安裝的 node-pty 1.x、xterm.js 5.x、strip-ansi 7.x、tree-kill 1.x
- **Database**: Run documents 寫入 runs collection，使用 Phase 1 已建立的 Run Mongoose schema
- **Filesystem**: 每次執行建立 DATA_ROOT/runs/{runId}/workspace/ 目錄，存放 .raw.log 和 .clean.log
- **Socket.IO**: 新增 room 機制和 3 種即時事件類型
