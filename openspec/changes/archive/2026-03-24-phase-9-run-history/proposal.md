## Why

O-Team 的 Pipeline 執行引擎（Phase 4-5）已可建立並執行 Run，但目前用戶只能在 Canvas Execution Mode 中查看當前正在執行的 Run——無法回顧過去的執行歷史、比較不同次執行的結果、或查看已完成 Run 的 workspace 檔案。Phase 9 實作 Run History 頁面（/runs），提供依日期分組的 Run 列表、狀態圖示過濾、以及 Run 詳情面板（metadata + 節點狀態列表 + workspace 檔案瀏覽），讓用戶可以完整回顧每次 Pipeline 執行的過程與產出。

## What Changes

- 實作 GET /runs API 查詢參數擴展（workflowId、state 過濾、limit/offset 分頁、total 計數）
- 建立前端 RunsPage 雙欄佈局（左側 RunList + 右側 RunDetailPanel）
- 建立 RunList 元件（依 createdAt 日期分組、狀態圖示、排序、過濾控制項）
- 建立 RunDetailPanel 元件（RunMeta 執行資訊 + NodeStateList 節點狀態列表 + WorkspaceViewer 檔案瀏覽）
- 設定前端路由 /runs 和 /runs/:runId
- 擴展 runStore 增加 fetchRuns、selectRun actions
- 復用 Phase 7 的 WorkspaceViewer（FileTree + FilePreview）元件

## Capabilities

### New Capabilities

- `run-list`: Run 列表頁面，依日期分組顯示，狀態圖示（COMPLETE=綠色勾、ERROR=紅色叉、CANCELLED=灰色圈、RUNNING=黃色圓、PAUSED=洋紅暫停），支援 workflowId/state 過濾與 limit/offset 分頁
- `run-detail`: Run 詳情面板，顯示 Run metadata（runId、workflow 名稱、狀態 badge、總時長、起止時間）、節點狀態列表（依序顯示各節點狀態圖示、耗時、錯誤訊息）、workspace 檔案瀏覽器
- `run-query-api`: GET /runs 查詢 API 擴展，支援 workflowId/state 過濾、limit/offset 分頁、total 計數回傳

### Modified Capabilities

- `client-foundation`: RunsPage 從 placeholder 升級為完整頁面元件，新增 /runs/:runId 路由
- `run-creation`: runStore 擴展 fetchRuns、selectRun actions

## Impact

- **Code**: packages/server 修改 1-2 個檔案（runs router 擴展查詢參數），packages/client 新增約 8-12 個元件檔案
- **Dependencies**: 無新增依賴，復用 Phase 7 的 WorkspaceViewer 元件
- **Database**: 無 schema 變更，使用既有的 runs collection indexes（workflowId, state, createdAt）
- **API Surface**: 擴展 GET /runs 查詢參數
- **Routing**: 新增前端路由 /runs/:runId
