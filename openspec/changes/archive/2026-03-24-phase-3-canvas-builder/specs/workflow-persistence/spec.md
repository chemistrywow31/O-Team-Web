## ADDED Requirements

### Requirement: Save Workflow
用戶 SHALL 可以透過 Toolbar 的 Save 按鈕儲存 Workflow。若為新 Workflow（尚未儲存過），Save SHALL 彈出命名對話框，用戶輸入名稱後以 POST /api/v1/workflows 建立。若為已存在 Workflow，Save SHALL 直接以 PUT /api/v1/workflows/:workflowId 更新。Save 按鈕 SHALL 在 isDirty 為 false 時 disabled。儲存成功後 SHALL 更新 URL 為 /canvas/:workflowId（若為新建）。

#### Scenario: 首次儲存新 Workflow
- **WHEN** 用戶在新建 Canvas 上添加節點並點擊 Save
- **THEN** 彈出命名對話框，用戶輸入 "My Pipeline"，系統 POST 建立 Workflow，URL 更新為 /canvas/{newWorkflowId}

#### Scenario: 更新現有 Workflow
- **WHEN** 用戶修改已儲存的 Workflow 並點擊 Save
- **THEN** 系統 PUT 更新 Workflow，isDirty 設為 false

#### Scenario: Save 按鈕 disabled 狀態
- **WHEN** Workflow 無未儲存的變更（isDirty 為 false）
- **THEN** Save 按鈕為 disabled 狀態

#### Scenario: 儲存失敗顯示錯誤
- **WHEN** 儲存 API 回傳錯誤（如 409 WORKFLOW_HAS_ACTIVE_RUN）
- **THEN** 系統顯示 error toast 提示用戶

### Requirement: Save as Template
用戶 SHALL 可以透過 Toolbar 的 "Save as Template" 按鈕將當前 Workflow 另存為 Template。操作 SHALL 彈出命名對話框（預設名稱為 "{原名} Template"）。系統 SHALL 以 POST /api/v1/workflows 建立新的 Workflow document（isTemplate: true）。另存後當前 Canvas 仍編輯原 Workflow（不切換至 Template）。

#### Scenario: 另存為 Template
- **WHEN** 用戶在已有 3 個節點的 Workflow 上點擊 "Save as Template"
- **THEN** 彈出命名對話框，用戶確認後系統 POST 建立 isTemplate: true 的新 Workflow，Canvas 維持原 Workflow

#### Scenario: Template 名稱預設
- **WHEN** 原 Workflow 名稱為 "Data Pipeline"，用戶點擊 "Save as Template"
- **THEN** 命名對話框預設名稱為 "Data Pipeline Template"

#### Scenario: 新 Workflow 也可另存為 Template
- **WHEN** 用戶在尚未儲存的新 Canvas 上點擊 "Save as Template"
- **THEN** 系統以 POST 建立 isTemplate: true 的 Workflow，原 Canvas 仍為未儲存狀態

### Requirement: 從 Template 建立 Workflow
用戶 SHALL 可以從 Workflow 列表（或 Toolbar）選擇一個 Template 來建立新的 Workflow。系統 SHALL 複製 Template 的 nodes 和 edges 至新的 Canvas。新 Canvas SHALL 為未儲存狀態（isDirty: true）。

#### Scenario: 從 Template 建立新 Workflow
- **WHEN** 用戶選擇一個 Template 並點擊 "Use Template"
- **THEN** Canvas 載入 Template 的 nodes 和 edges，URL 為 /canvas（無 workflowId），isDirty 為 true

### Requirement: Toolbar 元件
CanvasPage SHALL 在 Canvas 上方顯示 Toolbar。Toolbar SHALL 包含：Workflow 名稱（可編輯或顯示 "Untitled Workflow"）、Save 按鈕（isDirty 控制 disabled）、Save as Template 按鈕、Run 按鈕（Phase 3 為 disabled 狀態，Phase 4 啟用）。Toolbar SHALL 顯示未儲存變更指示器（isDirty 時名稱旁顯示 dot）。

#### Scenario: Toolbar 顯示 Workflow 資訊
- **WHEN** Canvas 載入名為 "My Pipeline" 的 Workflow
- **THEN** Toolbar 顯示 "My Pipeline"，Save 按鈕 disabled，Run 按鈕 disabled

#### Scenario: 未儲存變更指示
- **WHEN** 用戶修改了 Workflow（isDirty 為 true）
- **THEN** Toolbar 名稱旁顯示未儲存指示 dot，Save 按鈕變為 enabled

#### Scenario: Run 按鈕 Phase 3 disabled
- **WHEN** Phase 3 的 CanvasPage
- **THEN** Run 按鈕始終為 disabled 狀態，tooltip 提示 "Execution available in future update"

### Requirement: workflowStore Zustand actions
workflowStore SHALL 實作以下 actions：`loadWorkflow(workflowId)` 從 API 載入 Workflow 至 Canvas、`createWorkflow(name, nodes, edges)` POST 建立新 Workflow、`updateWorkflow(nodes, edges)` PUT 更新現有 Workflow、`saveAsTemplate(name)` POST 建立 isTemplate Workflow、`updateNodes(nodes)` 更新 Canvas nodes 並設定 isDirty、`updateEdges(edges)` 更新 Canvas edges 並設定 isDirty、`updateNodeConfig(nodeId, config)` 更新指定節點的 config。

#### Scenario: loadWorkflow 載入並重設 dirty
- **WHEN** 呼叫 `loadWorkflow(workflowId)`
- **THEN** store 從 API 載入 Workflow，設定 currentWorkflow、nodes、edges，isDirty 設為 false

#### Scenario: updateNodes 設定 dirty
- **WHEN** 呼叫 `updateNodes(newNodes)`
- **THEN** store 更新 nodes 陣列，isDirty 設為 true

#### Scenario: updateNodeConfig 更新指定節點
- **WHEN** 呼叫 `updateNodeConfig(nodeId, { command: "claude" })`
- **THEN** 對應 nodeId 的節點 config 更新，isDirty 設為 true
