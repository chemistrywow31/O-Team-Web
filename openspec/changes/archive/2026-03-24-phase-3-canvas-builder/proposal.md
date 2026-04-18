## Why

Phase 2 讓用戶能匯入 AI Agent 團隊，但團隊只是原料——用戶需要一種方式將多個團隊串接成可執行的線性 Pipeline。Phase 3 實作 Canvas Builder，提供拖拽式視覺化介面讓用戶從 Team Library 拖入團隊節點、建立連線、配置每個節點的執行參數（command、workingDir、paths、timeout、autoProceed），並將 Workflow 儲存至資料庫或另存為 Template。這是 Pipeline 執行（Phase 4+）的直接前置條件——沒有 Workflow 就無法啟動 Run。

## What Changes

- 實作 Workflows REST API（POST, GET, GET/:id, PUT, DELETE）
- 建立 React Flow canvas 基礎架構（@xyflow/react 12.x）
- 實作自訂 AgentNode 元件（顯示 teamSlug、label、state、autoProceed）
- 實作 Team Library Panel（左側 220px，可搜尋，團隊卡片可拖拽至 Canvas）
- 實作拖拽至 Canvas 建立節點（Drag from Library → Drop on Canvas → Create WorkflowNode）
- 實作 Handle 拖拽建立 Edge（source handle → target handle → Create WorkflowEdge）
- 實作 Node Config Panel（右側 320px float overlay，slide-in 動畫，配置所有執行參數）
- 實作節點刪除（Delete 鍵 + 3 秒 undo toast）
- 實作 Workflow 儲存與另存為 Template
- 建立 workflowStore Zustand actions
- 建立 Toolbar（Save、Save as Template、Run 按鈕）

## Capabilities

### New Capabilities

- `workflow-api`: Workflows REST API 完整 CRUD + Template 篩選，含 active run 衝突保護
- `canvas-builder`: React Flow canvas 拖拽式 Workflow 編輯器，含自訂 AgentNode 元件和 Edge 建立
- `node-config`: Node Config Panel 配置所有執行參數（command、workingDir、readPaths、writePaths、timeout、autoProceed、envOverrides）
- `team-library-panel`: 左側 Team Library 面板，含搜尋和可拖拽團隊卡片
- `workflow-persistence`: Workflow 儲存（建立/更新）與另存為 Template 功能

### Modified Capabilities

- `server-foundation`: 掛載 workflows router 至 Express app
- `client-foundation`: CanvasPage 從 placeholder 升級為完整 Canvas 編輯器
- `team-ui`: teamStore 提供資料給 Team Library Panel

## Impact

- **Code**: packages/server 新增約 5-8 個檔案（routes, service），packages/client 新增約 15-20 個元件檔案
- **Dependencies**: @xyflow/react 已在 Phase 1 安裝，無新增後端依賴；前端可能新增 nanoid（node ID 生成）
- **Database**: 開始實際寫入 workflows collection
- **UI**: CanvasPage 成為應用核心頁面，取代 placeholder
