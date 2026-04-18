## Context

Phase 4-5 已建立 Runs REST API（POST /runs 建立執行、GET /runs/:runId 查詢單一 Run、GET /runs 列表），Run Mongoose schema 含 workflowId/state/createdAt indexes。Phase 7 已建立 WorkspaceViewer（FileTree + FilePreview）元件。Phase 1 已建立 RunsPage placeholder 和 runStore shell。Phase 9 需要在此基礎上擴展 GET /runs 查詢能力，並建立完整的 Run History 前端頁面。

技術規格已定義 RunsPage 的雙欄佈局（RunList + RunDetailPanel）、狀態圖示映射、以及 WorkspaceViewer 復用。

## Goals / Non-Goals

**Goals:**

- GET /runs API 支援 workflowId、state 過濾與 limit/offset 分頁
- RunList 依日期（createdAt）分組顯示，最新在前
- 每個 Run item 顯示狀態圖示和 runId
- RunDetailPanel 顯示完整 Run metadata、節點狀態列表、workspace 檔案瀏覽
- /runs 和 /runs/:runId 前端路由正確運作
- 復用 Phase 7 的 WorkspaceViewer 元件，無需重新實作
- runStore 支援 fetchRuns 和 selectRun

**Non-Goals:**

- 不實作 Run 刪除功能（v1 不提供）
- 不實作 Run 比較（diff 兩次執行結果）
- 不實作 Run 重新觸發（從歷史頁面 rerun 整個 workflow）
- 不實作即時更新（RunsPage 不監聽 Socket.IO，需手動重整）
- 不做 Run 搜尋（全文搜尋 log 內容）
- 不做無限滾動（使用傳統分頁）

## Decisions

### D1: RunList 分組策略 — 前端依 createdAt 日期分組

**選擇**: 前端收到 runs 陣列後，依 createdAt 的日期部分（YYYY-MM-DD）分組顯示
**替代方案**: 後端 aggregate 分組回傳、使用 runId 的日期前綴分組
**理由**: runs 陣列已按 createdAt 降序排列（後端 sort），前端只需遍歷一次即可分組。後端 aggregate 增加 API 複雜度且不提供額外價值。使用 createdAt 而非 runId 前綴，因為 createdAt 是真正的建立時間。

### D2: 分頁策略 — offset/limit 傳統分頁

**選擇**: GET /runs 使用 offset/limit 查詢參數，回傳 total 計數
**替代方案**: cursor-based pagination（使用 _id 或 createdAt 作為 cursor）
**理由**: Run 數量在單用戶本機環境中不會太大（數百到數千筆），offset/limit 效能足夠。傳統分頁 UI 實作簡單，用戶可直接跳頁。total 計數讓前端可顯示總頁數。

### D3: RunDetailPanel 佈局 — 右側固定面板

**選擇**: 右側面板佔據頁面剩餘寬度，內部分為上半部（RunMeta + NodeStateList）和下半部（WorkspaceViewer）
**替代方案**: 全頁面詳情頁、modal overlay
**理由**: 技術規格已定義雙欄佈局。右側面板讓用戶可以在列表和詳情間快速切換，不需離開頁面。WorkspaceViewer 放在下半部提供足夠的檔案預覽空間。

### D4: WorkspaceViewer 復用 — 直接引用 Phase 7 元件

**選擇**: import Phase 7 建立的 WorkspaceViewer、FileTree、FilePreview 元件，傳入 runId 作為 prop
**替代方案**: 建立獨立的 RunWorkspaceViewer 元件
**理由**: Phase 7 的 WorkspaceViewer 已透過 GET /runs/:runId/workspace 和 GET /runs/:runId/workspace/file API 運作，功能完全符合需求。復用元件減少重複代碼。

### D5: 狀態圖示映射 — Unicode 字元 + CSS 顏色

**選擇**: 使用 Unicode 字元作為狀態圖示（COMPLETE=✓, ERROR=✗, CANCELLED=⊘, RUNNING=●, PAUSED=⏸），搭配 CSS 顏色
**替代方案**: SVG icons、emoji、icon library（lucide-react）
**理由**: 技術規格已定義狀態圖示映射。Unicode 字元零依賴、體積小、且在 monospace 字型中對齊良好。CSS 顏色直接使用 Graffiti 設計系統色票。

### D6: RunsPage 路由結構 — 巢狀路由

**選擇**: /runs 顯示 RunList（全寬），/runs/:runId 顯示 RunList + RunDetailPanel（雙欄）
**替代方案**: /runs 永遠雙欄，右側為空白提示
**理由**: 無選中 Run 時全寬列表提供更好的瀏覽體驗。選中後右側面板滑入顯示詳情。react-router-dom 的巢狀路由原生支援此模式。

## Risks / Trade-offs

- **大量 Runs 的前端效能** → 若 runs 陣列超過數百筆，前端分組渲染可能卡頓。Mitigation: 預設 limit=20，分頁載入。前端使用 useMemo 快取分組結果。
- **WorkspaceViewer 對已完成 Run 的 workspace** → 已完成 Run 的 workspace 目錄可能被清理或不存在。Mitigation: WorkspaceViewer 已處理 API 404 錯誤，顯示「Workspace not available」提示。
- **RunList 日期分組跨時區** → createdAt 為 UTC，前端顯示為本地時區可能導致日期分組與 runId 前綴不一致。Mitigation: 統一使用本地時區格式化 createdAt，分組依本地日期。
- **total 計數效能** → MongoDB count() 在大量文件時可能較慢。Mitigation: 使用 countDocuments() with filter（有 index 支援），單用戶場景資料量有限。
