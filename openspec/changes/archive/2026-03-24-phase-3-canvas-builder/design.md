## Context

Phase 2 已實作 Teams Management，用戶可匯入和管理 AI Agent 團隊。Phase 3 需要建立 Workflow 編輯器，讓用戶在 Canvas 上透過拖拽方式將團隊組合成線性 Pipeline。

技術棧中 @xyflow/react 12.x 已在 Phase 1 安裝。Workflow 和 WorkflowNode 的 Mongoose schema 與 TypeScript 介面已定義。workflowStore Zustand shell 已建立。

O-Team v1 限制為線性串行執行（同一時間最多 1 個節點執行），但 Canvas UI 不限制拓撲——用戶可自由連線，執行引擎（Phase 5）負責處理拓撲排序。

## Goals / Non-Goals

**Goals:**

- Workflows REST API 完整可用（CRUD 五個 endpoints + Template 篩選）
- Canvas 上可從 Team Library 拖入團隊建立節點
- Canvas 上可透過 Handle 拖拽建立 Edge 連線
- 每個節點可開啟 Config Panel 設定所有執行參數
- 節點可以 Delete 鍵刪除，含 3 秒 undo toast
- Workflow 可儲存至 DB（建立新的或更新現有的）
- Workflow 可另存為 Template
- 所有 API endpoints 有對應的整合測試

**Non-Goals:**

- 不實作 Workflow 執行（Phase 4-5 負責）
- 不實作 Node 執行狀態視覺化（Phase 4 負責）
- 不實作 xterm.js 終端輸出（Phase 4 負責）
- 不做 Workflow 匯入/匯出（JSON）
- 不做 Workflow 版本歷史
- 不做多人協作編輯
- 不做 Canvas zoom 持久化（使用 React Flow 預設行為）

## Decisions

### D1: React Flow node 資料結構 — 合併 WorkflowNode 至 React Flow Node data

**選擇**: React Flow `Node<WorkflowNodeData>` 包裝 WorkflowNode 資料，position 存在 React Flow Node 層，config 等存在 data 欄位
**替代方案**: 完全自訂 node 結構、雙重狀態管理（React Flow + 獨立 WorkflowNode 陣列）
**理由**: React Flow 管理 position、selected、dragging 等 UI 狀態，我們的業務資料（teamId、config）放在 `data` 欄位。儲存時從 React Flow nodes 轉換為 WorkflowNode[] 格式。單一資料來源避免同步問題。

### D2: Node ID 生成 — nanoid

**選擇**: nanoid 生成短隨機 ID（預設 21 字元）
**替代方案**: UUID v4、自增 counter、MongoDB ObjectId
**理由**: nanoid 體積小（130 bytes）、無衝突風險（21 字元 = 126 bits entropy）、URL-safe。React Flow 需要 string ID，nanoid 完美契合。不需要全局唯一（Workflow 內唯一即可），但 nanoid 的碰撞率遠低於需求。

### D3: Drag-and-drop 實作 — HTML5 Drag API + React Flow onDrop

**選擇**: Team Library 卡片使用 HTML5 draggable，Canvas 使用 React Flow 的 onDragOver + onDrop handler
**替代方案**: react-dnd library、自訂 mouse event tracking
**理由**: React Flow 官方文件推薦 HTML5 Drag API 實作外部元素拖入 Canvas。不需要額外 library。DragEvent.dataTransfer 傳遞 teamId 和 teamSlug，onDrop 時根據 drop position 計算 Canvas 座標並建立新 node。

### D4: Node Config Panel — 右側 float overlay（非 React Flow 內嵌）

**選擇**: Config Panel 為獨立 React 元件，absolute/fixed 定位於 Canvas 右側，不屬於 React Flow 的 node/panel system
**替代方案**: React Flow NodeToolbar、inline node 編輯、modal dialog
**理由**: 技術規格指定 320px 右側 float overlay。Float overlay 不影響 Canvas 佈局，用戶可同時看到節點位置和配置內容。Slide-in 動畫提供流暢體驗。React Flow NodeToolbar 位置跟隨 node，不適合大型配置表單。

### D5: Workflow 儲存策略 — isDirty flag + explicit save

**選擇**: workflowStore 追蹤 isDirty flag，用戶透過 Toolbar Save 按鈕明確儲存
**替代方案**: 自動儲存（debounced）、每次操作即儲存
**理由**: Workflow 編輯為有意圖的操作（非文件編輯），用戶期望明確控制何時儲存。isDirty flag 提醒用戶有未儲存的變更。避免網路錯誤時丟失中間狀態。Save button 的 disabled/enabled 狀態由 isDirty 驅動。

### D6: Save as Template — 複製 Workflow 並設定 isTemplate flag

**選擇**: Save as Template 建立新的 Workflow document（POST），isTemplate: true，保留原 Workflow 不變
**替代方案**: 修改現有 Workflow 的 isTemplate flag、獨立 Template collection
**理由**: Template 是 Workflow 的快照，後續修改原 Workflow 不應影響 Template。POST 建立新 document 簡單明確。使用同一 collection + isTemplate flag 避免重複 schema 定義，sparse index 優化查詢。

### D7: 節點刪除 — Delete key + undo toast

**選擇**: 選取 node 後按 Delete 鍵刪除，顯示 3 秒 undo toast，undo 恢復節點和相關 edges
**替代方案**: 右鍵選單刪除、確認 dialog、無 undo
**理由**: Delete 鍵是 React Flow 的預設刪除方式。Undo toast 比確認 dialog 更輕量且不打斷操作流程。3 秒足夠用戶反應誤刪。刪除節點時須同時移除與該節點相連的所有 edges。

### D8: Toolbar 位置 — Canvas 上方固定列

**選擇**: Canvas 頂部固定 Toolbar（Save, Save as Template, Run button），位於 React Flow Canvas 外部
**替代方案**: floating toolbar、sidebar 內嵌、bottom bar
**理由**: 頂部 Toolbar 是最常見的編輯器 UI pattern，不佔用 Canvas 空間。Run button 在 Phase 3 為 disabled（Phase 4 啟用），但先佔位避免後續 layout 變動。

## Risks / Trade-offs

- **React Flow 版本 breaking changes** → @xyflow/react 12.x 是新版本（從 reactflow 更名為 @xyflow/react）。Mitigation: 鎖定版本，參考官方 migration guide。
- **Drag-and-drop 跨瀏覽器差異** → HTML5 Drag API 在不同瀏覽器行為略有差異。Mitigation: 本機工具主要使用 Chrome/Electron，差異有限。
- **大量節點效能** → React Flow 在 100+ 節點時可能有效能問題。Mitigation: v1 Pipeline 通常 < 20 個節點，效能風險極低。
- **Config Panel 與 Canvas 事件衝突** → Config Panel overlay 可能攔截 Canvas 的鍵盤事件（如 Delete）。Mitigation: Config Panel 開啟時，明確管理 focus 和 keyboard event propagation。
- **Workflow PUT 與 active Run 衝突** → 執行中的 Workflow 被修改會導致 Run 狀態不一致。Mitigation: PUT 和 DELETE 時檢查是否有 PENDING/RUNNING 狀態的 Run，有則回傳 409 WORKFLOW_HAS_ACTIVE_RUN。
