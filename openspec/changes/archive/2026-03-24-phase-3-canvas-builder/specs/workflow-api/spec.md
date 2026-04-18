## ADDED Requirements

### Requirement: GET /api/v1/workflows — 列出所有 Workflows
系統 SHALL 提供 `GET /api/v1/workflows` endpoint，回傳所有 Workflows。Response SHALL 為 `{ workflows: Workflow[] }`，HTTP status 200。結果 SHALL 按 `updatedAt` 降序排列。系統 SHALL 支援 query parameter `?isTemplate=true` 篩選僅回傳 Templates。

#### Scenario: 列出所有 Workflows
- **WHEN** 發送 GET /api/v1/workflows
- **THEN** 回傳 200 `{ workflows: [...] }`，包含所有 Workflows（含 Templates），按 updatedAt 降序排列

#### Scenario: 僅列出 Templates
- **WHEN** 發送 GET /api/v1/workflows?isTemplate=true
- **THEN** 回傳 200 `{ workflows: [...] }`，僅包含 isTemplate 為 true 的 Workflows

#### Scenario: 無 Workflows 時回傳空列表
- **WHEN** 系統中沒有任何 Workflow
- **THEN** 回傳 200 `{ workflows: [] }`

### Requirement: POST /api/v1/workflows — 建立 Workflow
系統 SHALL 提供 `POST /api/v1/workflows` endpoint。Body SHALL 包含 `{ name: string, description?: string, isTemplate?: boolean, nodes: WorkflowNode[], edges: WorkflowEdge[] }`。建立成功 SHALL 回傳 201 `{ workflow: Workflow }`。name 為必填欄位。

#### Scenario: 建立新 Workflow
- **WHEN** 發送 POST /api/v1/workflows，body 為 `{ name: "My Pipeline", nodes: [...], edges: [...] }`
- **THEN** 系統建立 Workflow document，回傳 201 `{ workflow: Workflow }`

#### Scenario: 建立 Template
- **WHEN** 發送 POST /api/v1/workflows，body 包含 `isTemplate: true`
- **THEN** 系統建立 isTemplate 為 true 的 Workflow document

#### Scenario: 缺少 name 欄位
- **WHEN** 發送 POST /api/v1/workflows，body 缺少 name
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "..." }`

#### Scenario: 建立空 Workflow（無節點）
- **WHEN** 發送 POST /api/v1/workflows，body 為 `{ name: "Empty", nodes: [], edges: [] }`
- **THEN** 系統允許建立，回傳 201（空 Workflow 是有效狀態，用戶稍後添加節點）

### Requirement: GET /api/v1/workflows/:workflowId — 取得 Workflow 詳情
系統 SHALL 提供 `GET /api/v1/workflows/:workflowId` endpoint。Response SHALL 為 `{ workflow: Workflow }`，HTTP status 200。workflowId SHALL 驗證為有效的 MongoDB ObjectId。

#### Scenario: 取得存在的 Workflow
- **WHEN** 發送 GET /api/v1/workflows/{validWorkflowId}
- **THEN** 回傳 200 `{ workflow: Workflow }`，包含完整 nodes 和 edges

#### Scenario: Workflow 不存在
- **WHEN** 發送 GET /api/v1/workflows/{invalidWorkflowId}
- **THEN** 回傳 404 `{ error: "WORKFLOW_NOT_FOUND", message: "..." }`

### Requirement: PUT /api/v1/workflows/:workflowId — 更新 Workflow
系統 SHALL 提供 `PUT /api/v1/workflows/:workflowId` endpoint，執行完整替換更新。Body SHALL 包含 `{ name: string, description?: string, nodes: WorkflowNode[], edges: WorkflowEdge[] }`。更新前 SHALL 檢查是否有 active Run（state 為 PENDING 或 RUNNING），若有 SHALL 回傳 409。更新成功 SHALL 回傳 200 `{ workflow: Workflow }`。

#### Scenario: 成功更新 Workflow
- **WHEN** 發送 PUT /api/v1/workflows/{workflowId}，該 Workflow 無 active Run
- **THEN** 系統完整替換 Workflow 的 name、description、nodes、edges，回傳 200 `{ workflow: Workflow }`

#### Scenario: 更新時有 active Run
- **WHEN** 發送 PUT /api/v1/workflows/{workflowId}，該 Workflow 有一個 RUNNING 狀態的 Run
- **THEN** 回傳 409 `{ error: "WORKFLOW_HAS_ACTIVE_RUN", message: "..." }`

#### Scenario: 更新不存在的 Workflow
- **WHEN** 發送 PUT /api/v1/workflows/{invalidWorkflowId}
- **THEN** 回傳 404 `{ error: "WORKFLOW_NOT_FOUND", message: "..." }`

### Requirement: DELETE /api/v1/workflows/:workflowId — 刪除 Workflow
系統 SHALL 提供 `DELETE /api/v1/workflows/:workflowId` endpoint。刪除前 SHALL 檢查是否有 active Run，若有 SHALL 回傳 409。刪除成功 SHALL 回傳 204 No Content。

#### Scenario: 成功刪除 Workflow
- **WHEN** 發送 DELETE /api/v1/workflows/{workflowId}，該 Workflow 無 active Run
- **THEN** 系統刪除 Workflow document，回傳 204

#### Scenario: 刪除時有 active Run
- **WHEN** 發送 DELETE /api/v1/workflows/{workflowId}，該 Workflow 有一個 PENDING 狀態的 Run
- **THEN** 回傳 409 `{ error: "WORKFLOW_HAS_ACTIVE_RUN", message: "..." }`

#### Scenario: 刪除不存在的 Workflow
- **WHEN** 發送 DELETE /api/v1/workflows/{invalidWorkflowId}
- **THEN** 回傳 404 `{ error: "WORKFLOW_NOT_FOUND", message: "..." }`

### Requirement: Request validation
所有 Workflows API endpoints SHALL 使用 express-validator 驗證請求參數。workflowId SHALL 驗證為有效的 MongoDB ObjectId。POST/PUT body SHALL 驗證 name 為非空字串。nodes 和 edges SHALL 驗證為陣列。isTemplate query parameter SHALL 驗證為 boolean string。

#### Scenario: 無效的 workflowId 格式
- **WHEN** 發送 GET /api/v1/workflows/not-valid-id
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "..." }`

#### Scenario: nodes 欄位非陣列
- **WHEN** 發送 POST /api/v1/workflows，body 中 nodes 為字串
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "..." }`
