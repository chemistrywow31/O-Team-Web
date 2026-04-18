## ADDED Requirements

### Requirement: Run 建立 API
伺服器 SHALL 提供 `POST /api/v1/runs` endpoint，接受 `{ workflowId }` body，建立 Run document 並啟動執行。回應 201 狀態碼，body 為 `{ run: Run }`。

#### Scenario: 成功建立 Run
- **WHEN** 發送 POST /api/v1/runs 帶有有效的 workflowId
- **THEN** 伺服器回應 201，body 包含完整的 Run document，run.state 為 'RUNNING'，run.nodes 包含 workflow 中所有節點（state 為 'PENDING' 或第一個節點為 'RUNNING'）

#### Scenario: Workflow 不存在
- **WHEN** 發送 POST /api/v1/runs 帶有不存在的 workflowId
- **THEN** 伺服器回應 400，body 為 `{ error: 'WORKFLOW_NOT_FOUND', message: '...' }`

#### Scenario: Workflow 已有執行中的 Run
- **WHEN** 發送 POST /api/v1/runs，但該 workflow 已有 state 為 'RUNNING' 或 'PAUSED' 的 Run
- **THEN** 伺服器回應 409，body 為 `{ error: 'WORKFLOW_ALREADY_RUNNING', message: '...' }`

### Requirement: Run 查詢 API
伺服器 SHALL 提供 `GET /api/v1/runs/:runId` endpoint，回應 200 狀態碼，body 為 `{ run: Run }`。

#### Scenario: 查詢存在的 Run
- **WHEN** 發送 GET /api/v1/runs/:runId 帶有有效的 runId
- **THEN** 伺服器回應 200，body 包含完整的 Run document 及所有 RunNode 狀態

#### Scenario: Run 不存在
- **WHEN** 發送 GET /api/v1/runs/:runId 帶有不存在的 runId
- **THEN** 伺服器回應 404，body 為 `{ error: 'RUN_NOT_FOUND', message: '...' }`

### Requirement: Run ID 生成
系統 SHALL 以 `YYYY-MM-DD-NNN` 格式生成 Run ID，其中 NNN 為當日序號（3 位 zero-padded，從 001 開始）。序號 SHALL 透過查詢當日已存在的最大 runId 後遞增生成。

#### Scenario: 當日第一個 Run
- **WHEN** 當日尚無任何 Run 被建立
- **THEN** 生成的 Run ID 為 `2026-03-23-001`（以當日日期為例）

#### Scenario: 當日已有多個 Run
- **WHEN** 當日已有 3 個 Run（001, 002, 003）
- **THEN** 下一個 Run ID 為 `2026-03-23-004`

### Requirement: Workflow Snapshot 快照
建立 Run 時，系統 SHALL 將當前 Workflow 的完整副本（含 nodes、edges、所有設定）存入 `run.workflowSnapshot`。此快照 SHALL 為不可變的（immutable），後續 Workflow 的修改不會影響已建立的 Run。

#### Scenario: Workflow 修改不影響已存在的 Run
- **WHEN** 建立 Run 後修改原 Workflow 的節點設定
- **THEN** Run 的 workflowSnapshot 仍保留建立時的原始 Workflow 設定

### Requirement: Workspace 目錄建立
建立 Run 時，系統 SHALL 在 `DATA_ROOT/runs/{runId}/workspace/` 建立 workspace 目錄。此目錄 SHALL 作為所有節點的共享工作根目錄。Run document 的 `workspaceRoot` 欄位 SHALL 記錄此目錄的絕對路徑。

#### Scenario: Workspace 目錄自動建立
- **WHEN** 成功建立 Run
- **THEN** 檔案系統中存在 `DATA_ROOT/runs/{runId}/workspace/` 目錄，且 run.workspaceRoot 指向該絕對路徑

### Requirement: RunNode 初始化
建立 Run 時，系統 SHALL 根據 workflowSnapshot 中的節點順序（依 edges 拓撲排序）建立 RunNode 陣列。每個 RunNode SHALL 包含 nodeId、teamId、teamSlug、label、state ('PENDING')、autoProceed、timeoutSeconds、command、workingDir。log 欄位 SHALL 初始化為空（rawLogPath 和 cleanLogPath 預設為 `DATA_ROOT/runs/{runId}/{nodeId}.raw.log` 和 `DATA_ROOT/runs/{runId}/{nodeId}.clean.log`）。

#### Scenario: RunNode 順序依 edges 決定
- **WHEN** Workflow 有 3 個節點 A→B→C（由 edges 定義順序）
- **THEN** Run 的 nodes 陣列依序為 [A, B, C]，所有 state 為 'PENDING'
