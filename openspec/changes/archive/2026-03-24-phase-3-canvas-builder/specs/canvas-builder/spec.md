## ADDED Requirements

### Requirement: React Flow Canvas 基礎架構
CanvasPage SHALL 使用 @xyflow/react 12.x 渲染一個全螢幕（扣除 64px sidebar）的 Canvas。Canvas SHALL 支援平移（pan）和縮放（zoom）。Canvas SHALL 使用自訂 AgentNode 元件渲染節點。Canvas SHALL 使用 Graffiti 設計系統配色。

#### Scenario: Canvas 頁面載入
- **WHEN** 用戶導航至 /canvas 頁面
- **THEN** 頁面顯示空白 Canvas，左側有 Team Library Panel，可平移和縮放

#### Scenario: 載入現有 Workflow
- **WHEN** 用戶導航至 /canvas/:workflowId
- **THEN** 系統從 API 載入該 Workflow，Canvas 上顯示所有 nodes 和 edges

### Requirement: 自訂 AgentNode 元件
Canvas SHALL 使用自訂 AgentNode 元件（而非 React Flow 預設 node）。AgentNode SHALL 顯示：teamSlug（標題）、label（可編輯）、source handle（底部）、target handle（頂部）。AgentNode SHALL 使用 Graffiti 設計系統的配色和字型。選中狀態 SHALL 以 accent color 邊框標示。

#### Scenario: AgentNode 顯示團隊資訊
- **WHEN** Canvas 上有一個 AgentNode
- **THEN** 節點顯示 teamSlug 和 label，有上方 target handle 和下方 source handle

#### Scenario: AgentNode 選中高亮
- **WHEN** 用戶點擊一個 AgentNode
- **THEN** 節點邊框變為 accent color（--color-acid），表示被選中

### Requirement: 從 Team Library 拖拽至 Canvas 建立節點
用戶 SHALL 可以從 Team Library Panel 拖拽 Team Card 至 Canvas 來建立新的 WorkflowNode。系統 SHALL 使用 HTML5 Drag API 實作拖拽。Drop 位置 SHALL 轉換為 Canvas 座標作為節點位置。新建節點 SHALL 自動獲得 nanoid 作為 id，teamId 和 teamSlug 從被拖拽的 Team 取得，label 預設為 Team name，config 使用預設值。

#### Scenario: 拖拽建立節點
- **WHEN** 用戶從 Team Library 拖拽一個 Team Card 至 Canvas 空白區域
- **THEN** Canvas 上在 drop 位置建立一個新的 AgentNode，label 為 Team name，config 為預設值

#### Scenario: 新節點的預設 config
- **WHEN** 新節點被建立
- **THEN** config 為 `{ command: "", workingDir: "", readPaths: [], writePaths: [], autoProceed: false, timeoutSeconds: 300, envOverrides: {} }`

#### Scenario: 同一 Team 可建立多個節點
- **WHEN** 用戶將同一個 Team 拖拽至 Canvas 兩次
- **THEN** Canvas 上有兩個獨立的 AgentNode，各有不同的 nanoid，可獨立配置

### Requirement: Handle 拖拽建立 Edge
用戶 SHALL 可以從一個 AgentNode 的 source handle（底部）拖拽至另一個 AgentNode 的 target handle（頂部）來建立 Edge。Edge SHALL 使用 React Flow 的 onConnect handler。Edge 的 id SHALL 自動生成。Edge SHALL 使用 Graffiti 配色（--color-text-secondary）。

#### Scenario: 建立兩個節點之間的 Edge
- **WHEN** 用戶從 Node A 的 source handle 拖拽至 Node B 的 target handle
- **THEN** Canvas 上顯示從 Node A 到 Node B 的連線（Edge）

#### Scenario: 防止自連線
- **WHEN** 用戶從 Node A 的 source handle 拖拽至 Node A 的 target handle
- **THEN** 系統不建立 Edge（自連線無效）

#### Scenario: 防止重複連線
- **WHEN** Node A 到 Node B 已有一條 Edge，用戶嘗試再建立一條
- **THEN** 系統不建立重複 Edge

### Requirement: 節點選取與刪除
用戶 SHALL 可以點擊節點進行選取。選取節點後按 Delete 鍵 SHALL 刪除該節點及其所有相連的 Edges。刪除後 SHALL 顯示 3 秒 undo toast。在 toast 期間點擊 Undo SHALL 恢復被刪除的節點和 Edges。

#### Scenario: Delete 鍵刪除節點
- **WHEN** 用戶選取一個 AgentNode 並按 Delete 鍵
- **THEN** 該節點和所有相連 Edges 從 Canvas 移除，顯示 undo toast

#### Scenario: Undo 恢復刪除
- **WHEN** 刪除節點後在 3 秒內點擊 undo toast 上的 Undo 按鈕
- **THEN** 被刪除的節點和 Edges 恢復至原位

#### Scenario: Undo toast 超時消失
- **WHEN** 刪除節點後 3 秒內未點擊 Undo
- **THEN** Toast 自動消失，刪除操作確認

#### Scenario: Edge 也可刪除
- **WHEN** 用戶選取一條 Edge 並按 Delete 鍵
- **THEN** 該 Edge 從 Canvas 移除，顯示 undo toast

### Requirement: isDirty 狀態追蹤
workflowStore SHALL 追蹤 Canvas 是否有未儲存的變更（isDirty flag）。新增節點、刪除節點、移動節點、新增 Edge、刪除 Edge、修改 node config 均 SHALL 將 isDirty 設為 true。成功儲存後 SHALL 將 isDirty 設為 false。

#### Scenario: 新增節點設定 dirty
- **WHEN** 用戶拖拽建立一個新節點
- **THEN** workflowStore.isDirty 變為 true

#### Scenario: 儲存後清除 dirty
- **WHEN** 用戶點擊 Save 按鈕且儲存成功
- **THEN** workflowStore.isDirty 變為 false

#### Scenario: 載入 Workflow 時 dirty 為 false
- **WHEN** 從 API 載入一個現有 Workflow
- **THEN** workflowStore.isDirty 為 false
