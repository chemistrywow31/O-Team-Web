## Why

O-Team 目前缺乏統一的系統設定管理和 API 安全基礎建設。系統設定（上傳大小限制、執行超時、API key）散落在環境變數和硬編碼值中，無法在運行時查看或修改。API endpoints 沒有統一的錯誤回應格式，前端難以一致處理錯誤。輸入驗證不完整，存在潛在的安全風險。Phase 11 建立 Config API 讓用戶可以查看和調整系統設定，實作 API key 安全管理（env 優先、永不洩漏），統一所有 API 的錯誤回應格式，並為所有 REST endpoints 加入完整的輸入驗證。這是進入 production-ready 狀態的基礎安全強化。

## What Changes

- 實作 GET /api/v1/config endpoint（取得系統設定，敏感值以 boolean 遮蔽）
- 實作 PUT /api/v1/config endpoint（更新設定，持久化至 DATA_ROOT/config.json）
- 實作 config.json 讀寫邏輯（DATA_ROOT/config.json 檔案持久化）
- 實作 API key 解析優先順序（env > config.json > throw Error）
- 確保 API key 永不出現在 API 回應、log 檔案、WebSocket 事件中
- 實作統一 ErrorResponse 格式（error code + message + details）應用至所有 API endpoints
- 實作 express-validator 輸入驗證規則（name, gitUrl, localPath, timeoutSeconds, message）
- 實作 BIND_HOST=0.0.0.0 時的 WARN 日誌警告
- 實作可選 API key 認證（X-API-Key header，API_KEY env 啟用時生效）

## Capabilities

### New Capabilities

- `config-api`: GET/PUT /api/v1/config endpoints，config.json 檔案持久化，設定讀取與更新邏輯，敏感值遮蔽
- `api-key-management`: API key 優先順序解析（env > config.json），key 永不洩漏至 API/log/socket，可選 X-API-Key header 認證 middleware
- `error-response-format`: 統一 `ErrorResponse { error, message, details? }` 格式應用至所有 API endpoints，標準化 error codes（UPPER_SNAKE_CASE）
- `input-validation`: express-validator 驗證規則覆蓋所有 REST endpoints（name, gitUrl, localPath, timeoutSeconds, message 等欄位），驗證錯誤自動格式化為 ErrorResponse

### Modified Capabilities

- `server-foundation`: 掛載 config router，升級全局 error handler 使用 ErrorResponse 格式
- `shared-types`: 新增 ConfigResponse、AppConfig、ErrorResponse 增強型別定義

## Impact

- **Code**: packages/server 新增約 8-12 個檔案（config routes, config service, validation middleware, auth middleware），修改所有現有 route handlers 統一錯誤格式
- **Dependencies**: 無新增外部依賴（express-validator 已在 Phase 1 安裝）
- **File System**: DATA_ROOT/config.json 新增持久化設定檔
- **API Surface**: 新增 2 個 REST endpoints（GET/PUT /api/v1/config），所有現有 endpoints 錯誤格式統一
- **Security**: API key 保護機制，可選認證 middleware
