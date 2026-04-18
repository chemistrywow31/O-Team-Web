## ADDED Requirements

### Requirement: GET /runs 查詢參數支援
GET /api/v1/runs SHALL 支援以下查詢參數：`workflowId`（依 workflow ID 過濾）、`state`（依 RunState 過濾）、`limit`（每頁筆數，預設 20，最大 100）、`offset`（跳過筆數，預設 0）。回傳格式 SHALL 為 `{ runs: Run[], total: number }`，其中 total 為符合過濾條件的總筆數。結果 SHALL 依 createdAt 降序排列。

#### Scenario: 無過濾條件查詢
- **WHEN** 呼叫 GET /runs（不帶任何查詢參數）
- **THEN** 回傳最新 20 筆 Runs 和 total 計數，依 createdAt 降序排列

#### Scenario: 依 workflowId 過濾
- **WHEN** 呼叫 GET /runs?workflowId=abc123
- **THEN** 回傳 workflowId 為 abc123 的 Runs，total 為符合條件的筆數

#### Scenario: 依 state 過濾
- **WHEN** 呼叫 GET /runs?state=ERROR
- **THEN** 回傳 state 為 ERROR 的 Runs，total 為 ERROR 狀態的筆數

#### Scenario: 組合過濾
- **WHEN** 呼叫 GET /runs?workflowId=abc123&state=COMPLETE
- **THEN** 回傳同時符合 workflowId 和 state 條件的 Runs

#### Scenario: 分頁查詢
- **WHEN** 呼叫 GET /runs?limit=10&offset=20
- **THEN** 回傳第 21-30 筆 Runs，total 為所有符合條件的筆數

#### Scenario: offset 超出範圍
- **WHEN** 呼叫 GET /runs?offset=1000，但總共只有 50 筆
- **THEN** 回傳 `{ runs: [], total: 50 }`

### Requirement: GET /runs 查詢參數驗證
系統 SHALL 驗證查詢參數：`state` 必須為有效的 RunState 值（PENDING, RUNNING, PAUSED, COMPLETE, ERROR, CANCELLED）。`limit` 必須為正整數且不超過 100。`offset` 必須為非負整數。不合法的參數 SHALL 回傳 400 VALIDATION_ERROR。

#### Scenario: 無效的 state 值
- **WHEN** 呼叫 GET /runs?state=INVALID_STATE
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "Invalid state value" }`

#### Scenario: limit 超過上限
- **WHEN** 呼叫 GET /runs?limit=500
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "Limit must not exceed 100" }`

#### Scenario: 負數 offset
- **WHEN** 呼叫 GET /runs?offset=-10
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "Offset must be non-negative" }`

#### Scenario: 非數字 limit
- **WHEN** 呼叫 GET /runs?limit=abc
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "Limit must be a positive integer" }`

### Requirement: GET /runs 排序規則
查詢結果 SHALL 依 createdAt 降序排列（最新在前）。當多個 Runs 在同一秒建立時，SHALL 依 _id 降序排列作為穩定排序。

#### Scenario: 降序排列
- **WHEN** 查詢所有 Runs
- **THEN** 結果依 createdAt 從新到舊排列

#### Scenario: 同秒建立的穩定排序
- **WHEN** 兩個 Runs 在相同秒數建立
- **THEN** _id 較大（較新）的排在前面

### Requirement: total 計數正確性
回傳的 total SHALL 精確反映符合所有過濾條件（workflowId + state）的 Runs 總數，不受 limit/offset 影響。系統 SHALL 使用 countDocuments() 搭配相同的 filter 條件取得 total。

#### Scenario: total 不受分頁影響
- **WHEN** 總共有 50 筆 ERROR 的 Runs，呼叫 GET /runs?state=ERROR&limit=10&offset=0
- **THEN** 回傳 10 筆 Runs 和 `total: 50`

#### Scenario: 過濾後 total 正確
- **WHEN** 總共 100 筆 Runs，其中 30 筆 COMPLETE，呼叫 GET /runs?state=COMPLETE
- **THEN** 回傳 20 筆 COMPLETE Runs 和 `total: 30`
