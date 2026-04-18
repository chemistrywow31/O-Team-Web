## ADDED Requirements

### Requirement: API key 解析優先順序
系統 SHALL 依以下優先順序解析 API key：(1) `process.env.ANTHROPIC_API_KEY` 環境變數、(2) `config.json` 的 `apiKey` 欄位。兩者都不存在時 SHALL throw `Error('API key not configured')`。

#### Scenario: 環境變數優先
- **WHEN** `ANTHROPIC_API_KEY` 環境變數有值且 `config.json.apiKey` 也有值
- **THEN** 使用環境變數的值

#### Scenario: 降級至 config.json
- **WHEN** `ANTHROPIC_API_KEY` 環境變數未設定但 `config.json.apiKey` 有值
- **THEN** 使用 `config.json` 的值

#### Scenario: 兩者都不存在
- **WHEN** `ANTHROPIC_API_KEY` 環境變數未設定且 `config.json.apiKey` 未設定
- **THEN** throw `Error('API key not configured')`

### Requirement: API key 不洩漏至 API 回應
API key SHALL NOT 出現在任何 HTTP API 回應中。GET /config endpoint SHALL 以 `apiKeyConfigured: boolean` 取代 key 原始值。其他所有 API endpoints 的回應 SHALL NOT 包含 API key。

#### Scenario: GET /config 不回傳 key
- **WHEN** 發送 GET /api/v1/config
- **THEN** 回應中不含 `apiKey` 欄位，僅含 `apiKeyConfigured: boolean`

### Requirement: API key 不洩漏至 log
API key SHALL NOT 出現在任何 winston log 輸出中。記錄設定相關日誌時 SHALL 遮蔽 key 值。若意外傳入含 key 的物件至 logger，key 欄位 SHALL 被替換為 `'[REDACTED]'`。

#### Scenario: 設定日誌遮蔽 key
- **WHEN** 記錄 config 載入日誌
- **THEN** 日誌中 apiKey 欄位顯示為 `'[REDACTED]'` 而非原始值

### Requirement: API key 不洩漏至 WebSocket 事件
API key SHALL NOT 出現在任何 Socket.IO 事件 payload 中。node-pty 行程的環境變數注入 SHALL 在 server 端處理，key 不透過 WebSocket 傳至 client。

#### Scenario: Socket 事件不含 key
- **WHEN** 任何 Socket.IO 事件被 emit
- **THEN** 事件 payload 中不含 API key

### Requirement: 可選 X-API-Key 認證
系統 SHALL 提供可選的 API key 認證 middleware。當 `API_KEY` 環境變數有值時，所有 API endpoints（除 GET /api/v1/health 外）SHALL 要求 request header 中包含 `X-API-Key` 值且與 `API_KEY` 相符。不符時回傳 HTTP 401 `{ error: 'UNAUTHORIZED', message: 'Invalid or missing API key' }`。當 `API_KEY` 環境變數未設定時，認證 middleware SHALL 完全跳過（不驗證）。

#### Scenario: API_KEY 設定且 header 正確
- **WHEN** `API_KEY` env 設為 `my-secret` 且 request header `X-API-Key: my-secret`
- **THEN** request 通過認證，正常處理

#### Scenario: API_KEY 設定但 header 錯誤
- **WHEN** `API_KEY` env 設為 `my-secret` 且 request header `X-API-Key: wrong`
- **THEN** 回應 HTTP 401 `{ error: 'UNAUTHORIZED', message: 'Invalid or missing API key' }`

#### Scenario: API_KEY 設定但無 header
- **WHEN** `API_KEY` env 設為 `my-secret` 且 request 無 `X-API-Key` header
- **THEN** 回應 HTTP 401

#### Scenario: API_KEY 未設定
- **WHEN** `API_KEY` env 未設定
- **THEN** 所有 requests 跳過認證檢查，正常處理

#### Scenario: Health endpoint 免認證
- **WHEN** `API_KEY` env 有設定且 request 為 `GET /api/v1/health` 無 header
- **THEN** request 正常處理，不要求認證

### Requirement: BIND_HOST 0.0.0.0 安全警告
當 `BIND_HOST` 設為 `0.0.0.0` 時，系統 SHALL 在啟動時記錄 WARN 級別日誌：「Server is binding to 0.0.0.0 — this exposes the server to all network interfaces. Consider setting API_KEY for protection.」

#### Scenario: 綁定 0.0.0.0 時警告
- **WHEN** server 以 `BIND_HOST=0.0.0.0` 啟動
- **THEN** winston 記錄 WARN 級別的網路安全警告訊息

#### Scenario: 預設綁定不警告
- **WHEN** server 以預設 `BIND_HOST=127.0.0.1` 啟動
- **THEN** 不記錄安全警告
