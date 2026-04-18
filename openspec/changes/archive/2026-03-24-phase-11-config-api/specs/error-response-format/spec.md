## ADDED Requirements

### Requirement: ErrorResponse 統一格式
所有 API endpoints 的錯誤回應 SHALL 使用統一的 `ErrorResponse` 格式：`error`（string，UPPER_SNAKE_CASE machine-readable code）、`message`（string，human-readable 描述）、`details`（optional unknown，額外結構化資訊如 validation errors）。

#### Scenario: 404 錯誤格式
- **WHEN** 發送 `GET /api/v1/teams/non-existent-id`
- **THEN** 回應 HTTP 404，body 為 `{ "error": "TEAM_NOT_FOUND", "message": "Team with ID non-existent-id not found" }`

#### Scenario: 500 錯誤格式
- **WHEN** 伺服器發生未預期錯誤
- **THEN** 回應 HTTP 500，body 為 `{ "error": "INTERNAL_ERROR", "message": "An unexpected error occurred" }`，不洩漏 stack trace

#### Scenario: 驗證錯誤含 details
- **WHEN** request body 有多個驗證錯誤
- **THEN** 回應 HTTP 400，body 為 `{ "error": "VALIDATION_ERROR", "message": "Request validation failed", "details": [...] }` 其中 details 包含各欄位的錯誤描述

### Requirement: 標準化 error codes
系統 SHALL 使用以下標準化 error codes（UPPER_SNAKE_CASE）：
- `VALIDATION_ERROR` — 輸入驗證失敗（400）
- `UNAUTHORIZED` — 認證失敗（401）
- `TEAM_NOT_FOUND` — 團隊不存在（404）
- `WORKFLOW_NOT_FOUND` — 工作流不存在（404）
- `RUN_NOT_FOUND` — 執行記錄不存在（404）
- `TEAM_SLUG_EXISTS` — 團隊 slug 衝突（409）
- `WORKFLOW_HAS_ACTIVE_RUN` — 工作流有正在執行的 Run（409）
- `INVALID_ZIP` — ZIP 檔案無效（400）
- `ZIP_TOO_LARGE` — ZIP 檔案超過大小限制（400）
- `GIT_CLONE_FAILED` — Git clone 失敗（400）
- `INTERNAL_ERROR` — 伺服器內部錯誤（500）
- `CONFIG_UPDATE_FAILED` — 設定更新失敗（500）

#### Scenario: error code 為 UPPER_SNAKE_CASE
- **WHEN** 任何 API 回傳錯誤
- **THEN** `error` 欄位值為 UPPER_SNAKE_CASE 格式（如 `TEAM_NOT_FOUND`，非 `team-not-found`）

### Requirement: 全局 error handler 升級
Express 全局 error handler SHALL 攔截所有未處理的錯誤並格式化為 `ErrorResponse`。production 環境 SHALL NOT 在回應中包含 error stack trace。development 環境可在 `details` 中包含 stack trace。

#### Scenario: production 無 stack trace
- **WHEN** NODE_ENV=production 且發生未處理錯誤
- **THEN** 回應為 `{ "error": "INTERNAL_ERROR", "message": "An unexpected error occurred" }`，不含 stack trace

#### Scenario: development 可含 stack trace
- **WHEN** NODE_ENV=development 且發生未處理錯誤
- **THEN** 回應 details 中可包含 error stack trace 以便除錯

### Requirement: Mongoose 驗證錯誤格式化
Mongoose schema validation errors SHALL 被攔截並轉換為 HTTP 400 `ErrorResponse`，error code 為 `VALIDATION_ERROR`，details 包含各欄位的驗證錯誤描述。

#### Scenario: Mongoose validation error 格式化
- **WHEN** Mongoose schema validation 失敗（如必填欄位缺失）
- **THEN** 回應 HTTP 400，`{ "error": "VALIDATION_ERROR", "message": "Document validation failed", "details": { "name": "Name is required" } }`

### Requirement: ErrorResponse TypeScript 介面
`ErrorResponse` 介面 SHALL 定義在 `packages/shared/src/types/` 中，供前後端共用。前端 SHALL 使用此介面進行錯誤回應型別檢查。

#### Scenario: 前端型別安全的錯誤處理
- **WHEN** 前端 API client 收到錯誤回應
- **THEN** 可用 `ErrorResponse` 介面進行型別安全的 error code 檢查和 message 顯示
