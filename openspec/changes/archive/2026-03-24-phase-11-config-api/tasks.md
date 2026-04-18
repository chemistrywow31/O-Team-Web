## 1. 共用型別定義

- [ ] 1.1 在 `packages/shared/src/types/` 新增或更新 `ConfigResponse` 介面（dataRoot, uploadMaxMb, defaultTimeoutSeconds, apiKeyConfigured, autoCleanupDays）
- [ ] 1.2 在 `packages/shared/src/types/` 新增或更新 `AppConfig` 介面（apiKey?, uploadMaxMb, defaultTimeoutSeconds, autoCleanupDays, bindHost）
- [ ] 1.3 確認 `ErrorResponse` 介面（error, message, details?）已在 shared types 中定義且完整
- [ ] 1.4 更新 barrel export（`packages/shared/src/index.ts`）

## 2. Config Service

- [ ] 2.1 建立 `packages/server/src/services/config-service.ts`：loadConfig() 從 DATA_ROOT/config.json 讀取設定
- [ ] 2.2 實作 config.json 不存在時使用預設值邏輯（uploadMaxMb: 100, defaultTimeoutSeconds: 300, autoCleanupDays: null, bindHost: '127.0.0.1'）
- [ ] 2.3 實作 config.json 格式損壞時的 WARN log + fallback 預設值邏輯
- [ ] 2.4 實作 saveConfig() 將設定寫入 DATA_ROOT/config.json
- [ ] 2.5 實作 getConfigResponse()：將 AppConfig 轉為 ConfigResponse（apiKey → apiKeyConfigured boolean）
- [ ] 2.6 實作 resolvedApiKey()：env > config.json > throw Error 優先順序
- [ ] 2.7 撰寫 config-service 單元測試（載入、儲存、預設值、格式損壞、API key 解析）

## 3. Config API Routes

- [ ] 3.1 建立 `packages/server/src/api/config.router.ts`：GET /api/v1/config handler
- [ ] 3.2 實作 PUT /api/v1/config handler（部分更新 + 持久化 + 回傳完整設定）
- [ ] 3.3 為 PUT /config 新增 express-validator 驗證（uploadMaxMb: positive int, defaultTimeoutSeconds: 60-86400, autoCleanupDays: int|null）
- [ ] 3.4 掛載 config router 至 Express app
- [ ] 3.5 撰寫 config API 整合測試（GET、PUT、部分更新、無效值拒絕）

## 4. 統一錯誤格式

- [ ] 4.1 建立 `packages/server/src/utils/service-error.ts`：ServiceError class（code, message, statusCode）
- [ ] 4.2 升級 `packages/server/src/middleware/error-handler.ts`：辨識 ServiceError、Mongoose ValidationError、一般 Error，統一輸出 ErrorResponse 格式
- [ ] 4.3 production 環境不洩漏 stack trace，development 環境可在 details 中包含
- [ ] 4.4 逐一檢查並更新現有 route handlers，確保所有 catch block 使用 ServiceError 或 next(error)
- [ ] 4.5 撰寫 error handler middleware 單元測試（ServiceError、Mongoose error、未知 error）

## 5. 輸入驗證

- [ ] 5.1 建立 `packages/server/src/middleware/validate-request.ts`：共用 validateRequest middleware
- [ ] 5.2 為 Teams routes 新增 validation chain（name: notEmpty + max 200 + trim, gitUrl: isURL + https, localPath: notEmpty + isAbsolute）
- [ ] 5.3 為 Workflows routes 新增 validation chain（name: notEmpty + max 200 + trim）
- [ ] 5.4 為 Runs routes 新增 validation chain（workflowId: notEmpty）
- [ ] 5.5 為 Chat/message routes 新增 validation chain（message: notEmpty + max 10000 + trim）
- [ ] 5.6 為 Config PUT route 新增 validation chain（uploadMaxMb: optional + positive int, defaultTimeoutSeconds: optional + 60-86400, autoCleanupDays: optional + int|null）
- [ ] 5.7 撰寫 validation middleware 單元測試（各欄位的通過與拒絕案例）

## 6. API Key 安全

- [ ] 6.1 建立 `packages/server/src/middleware/auth-middleware.ts`：可選 X-API-Key 認證 middleware
- [ ] 6.2 實作 API_KEY env 未設定時跳過認證、設定時驗證 header 邏輯
- [ ] 6.3 排除 GET /api/v1/health 不需要認證
- [ ] 6.4 掛載 auth middleware 至 Express app（在 routes 之前）
- [ ] 6.5 在 winston logger 配置中新增 apiKey 欄位 redaction（`[REDACTED]`）
- [ ] 6.6 確認 Socket.IO 事件 payload 中不含 API key
- [ ] 6.7 撰寫 auth middleware 單元測試（有/無 API_KEY env、正確/錯誤 header、health 免認證）

## 7. 網路安全警告

- [ ] 7.1 在 server 啟動邏輯中，當 BIND_HOST=0.0.0.0 時記錄 WARN 日誌
- [ ] 7.2 WARN 訊息建議設定 API_KEY 環境變數
- [ ] 7.3 撰寫啟動警告單元測試

## 8. 驗證

- [ ] 8.1 執行全部單元測試，確認通過
- [ ] 8.2 執行全部整合測試，確認通過
- [ ] 8.3 手動測試 GET/PUT /config API（curl 或 Postman）
- [ ] 8.4 手動測試 API key 認證流程（有/無 API_KEY env）
- [ ] 8.5 確認所有現有 API endpoints 的錯誤回應符合 ErrorResponse 格式
