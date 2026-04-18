## ADDED Requirements

### Requirement: GET /api/v1/config endpoint
伺服器 SHALL 提供 `GET /api/v1/config` endpoint，回傳當前系統設定。回應 SHALL 為 HTTP 200，body 包含 `ConfigResponse` 物件：`dataRoot`（string，DATA_ROOT 路徑）、`uploadMaxMb`（number，上傳大小上限 MB）、`defaultTimeoutSeconds`（number，預設執行超時秒數）、`apiKeyConfigured`（boolean，API key 是否已設定）、`autoCleanupDays`（number | null，自動清理天數）。敏感值（如 API key）SHALL NOT 出現在回應中。

#### Scenario: 取得系統設定
- **WHEN** 發送 `GET /api/v1/config`
- **THEN** 回應 HTTP 200，body 包含 `{ dataRoot, uploadMaxMb, defaultTimeoutSeconds, apiKeyConfigured, autoCleanupDays }`

#### Scenario: API key 已設定
- **WHEN** 環境變數 `ANTHROPIC_API_KEY` 有值
- **THEN** 回應中 `apiKeyConfigured` 為 `true`，且回應中無 API key 原始值

#### Scenario: API key 未設定
- **WHEN** 環境變數和 config.json 都沒有 API key
- **THEN** 回應中 `apiKeyConfigured` 為 `false`

### Requirement: PUT /api/v1/config endpoint
伺服器 SHALL 提供 `PUT /api/v1/config` endpoint，接受 `Partial<ConfigResponse>`（不含 `apiKeyConfigured`）作為 request body，更新系統設定並持久化至 `DATA_ROOT/config.json`。回應 SHALL 為 HTTP 200，body 包含 `{ config: ConfigResponse }` 完整更新後的設定。

#### Scenario: 更新上傳大小限制
- **WHEN** 發送 `PUT /api/v1/config` body 為 `{ "uploadMaxMb": 200 }`
- **THEN** 回應 HTTP 200，`config.uploadMaxMb` 為 200，且 `DATA_ROOT/config.json` 已更新

#### Scenario: 部分更新
- **WHEN** 發送 `PUT /api/v1/config` body 只包含 `{ "defaultTimeoutSeconds": 600 }`
- **THEN** 僅更新 `defaultTimeoutSeconds`，其他欄位保持不變

#### Scenario: 無效值被拒絕
- **WHEN** 發送 `PUT /api/v1/config` body 為 `{ "uploadMaxMb": -1 }`
- **THEN** 回應 HTTP 400，ErrorResponse 包含驗證錯誤

### Requirement: config.json 持久化
系統 SHALL 將運行時設定持久化至 `DATA_ROOT/config.json`。Server 啟動時 SHALL 讀取此檔案載入設定。若檔案不存在，SHALL 使用預設值。若檔案 JSON 格式損壞，SHALL 記錄 WARN 並使用預設值。

#### Scenario: 首次啟動無 config.json
- **WHEN** server 啟動且 `DATA_ROOT/config.json` 不存在
- **THEN** 使用預設值：`uploadMaxMb: 100`, `defaultTimeoutSeconds: 300`, `autoCleanupDays: null`, `bindHost: '127.0.0.1'`

#### Scenario: config.json 格式損壞
- **WHEN** server 啟動且 `DATA_ROOT/config.json` 內容非有效 JSON
- **THEN** 記錄 WARN 日誌「config.json is malformed, using defaults」並使用預設值

#### Scenario: config.json 持久化後重啟
- **WHEN** 透過 PUT /config 修改 `uploadMaxMb` 為 200 後重啟 server
- **THEN** 重啟後 GET /config 回傳 `uploadMaxMb: 200`

### Requirement: AppConfig 介面
系統 SHALL 定義 `AppConfig` TypeScript 介面包含：`apiKey`（optional string）、`uploadMaxMb`（number）、`defaultTimeoutSeconds`（number）、`autoCleanupDays`（number | null）、`bindHost`（string）。此介面 SHALL 定義在 shared types 中供全端使用。

#### Scenario: AppConfig 型別完整
- **WHEN** TypeScript 程式碼引用 `AppConfig` 介面
- **THEN** 所有五個欄位有正確的型別定義
