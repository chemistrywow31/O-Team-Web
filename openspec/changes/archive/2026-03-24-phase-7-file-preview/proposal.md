## Why

O-Team 的 Pipeline 執行過程中，AI Agent 會在 workspace 目錄產生各種輸出檔案（Markdown 報告、程式碼、PDF、圖片、CSV 資料等）。目前用戶無法在 UI 中查看這些輸出，必須手動到檔案系統中尋找。Phase 7 實作 Workspace 目錄瀏覽與多格式檔案預覽功能，讓用戶在執行面板中即時瀏覽 Agent 產出的檔案，並根據檔案類型自動選擇最佳渲染方式。搭配 fs.watch 即時更新，用戶可以在 Pipeline 執行過程中看到新檔案的出現與內容變化。

## What Changes

- 實作 Workspace 目錄樹 API（`GET /runs/:runId/workspace`）
- 實作 Workspace 檔案內容 API（`GET /runs/:runId/workspace/file`）含 path traversal 防護
- 實作 FileService：workspace 導航、檔案讀取、MIME type 偵測、encoding 處理
- 實作 WorkspaceViewer 元件（FileTree + FilePreview），整合至 ExecutionPanel
- 實作多格式 file renderers：Markdown（react-markdown 9.x + GFM）、PDF（react-pdf 9.x）、程式碼語法高亮（react-syntax-highlighter 15.x Prism dark theme）、Image（直接顯示）、HTML（sandboxed iframe）、CSV（HTML table）、純文字、二進位 fallback
- 實作檔案大小安全限制（> 5MB 截斷，顯示前 50KB + 警告）
- 實作 fs.watch 監控 + Socket.IO `workspace:change` 事件即時更新
- 實作 Preview Tab（在有輸出檔案時顯示於 ExecutionPanel）

## Capabilities

### New Capabilities

- `workspace-api`: Workspace 目錄樹與檔案內容 REST API，含遞迴目錄掃描與檔案讀取
- `file-renderers`: 多格式檔案渲染器（Markdown、PDF、程式碼、圖片、HTML、CSV、純文字、二進位 fallback 下載）
- `workspace-viewer`: WorkspaceViewer 元件（FileTree 樹狀瀏覽 + FilePreview 內容預覽），整合至 ExecutionPanel 的 Preview Tab
- `workspace-realtime`: fs.watch 檔案系統監控 + Socket.IO `workspace:change` 事件，即時推送檔案新增/修改/刪除
- `file-safety`: Path traversal 防護、檔案大小限制（5MB 截斷）、二進位檔案偵測、encoding 處理

### Modified Capabilities

- `server-foundation`: 掛載 workspace routes 至 Express app
- `shared-types`: 新增 FileNode、WorkspaceChangeEvent 介面（WorkspaceChangeEvent 已在 Phase 1 定義）

## Impact

- **Code**: packages/server 新增 FileService 與 workspace routes（約 5-8 個檔案），packages/client 新增 WorkspaceViewer 與多個 renderer 元件（約 10-15 個檔案）
- **Dependencies**: 使用已安裝的 react-markdown 9.x、react-pdf 9.x、react-syntax-highlighter 15.x（Phase 1 已加入 package.json）
- **API Surface**: 新增 2 個 REST endpoints under /api/v1/runs/:runId/workspace
- **Socket.IO Events**: 啟用 `workspace:change` 事件（已在 shared types 定義）
- **Performance**: fs.watch 在大型 workspace 中可能產生大量事件，需 debounce 處理
