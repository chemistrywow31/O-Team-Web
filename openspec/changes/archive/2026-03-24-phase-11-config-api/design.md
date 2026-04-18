## Context

Phase 1 已建立 Express server 基礎架構（middleware stack, error handler, winston logging）和環境變數載入（dotenv）。目前系統設定由 `.env` 和 `packages/server/src/config/env.ts` 管理，但無法在運行時修改。API error handling 使用全局 error handler 但格式不統一。express-validator 已安裝但尚未全面應用。

技術棧：Express 4.x + express-validator 7.x + winston 3.x + dotenv 16.x。

## Goals / Non-Goals

**Goals:**

- Config API 可查看當前系統設定（敏感值遮蔽）
- Config API 可修改設定並持久化至 config.json
- API key 解析有明確優先順序，且 key 永不洩漏
- 所有 API endpoints 使用統一 ErrorResponse 格式
- 所有 REST endpoints 有完整的輸入驗證
- BIND_HOST=0.0.0.0 時有 WARN 日誌
- 可選 API key 認證 middleware

**Non-Goals:**

- 不做前端 Config 管理 UI（Phase 11 只做 API 層）
- 不做 API key 的加密儲存（v1 使用 machine-id weak encryption placeholder）
- 不做角色權限管理（v1 單用戶工具）
- 不做 rate limiting（v1 本機工具不需要）
- 不做 HTTPS/TLS 配置（本機工具預設 HTTP）

## Decisions

### D1: config.json 儲存位置 — DATA_ROOT/config.json

**選擇**: 將 config.json 存放在 `DATA_ROOT/config.json`（預設 `./data/config.json`）
**替代方案**: 專案根目錄、$HOME/.oteam/config.json、MongoDB collection
**理由**: DATA_ROOT 已是 O-Team 的資料根目錄，config.json 屬於運行時資料而非程式碼。使用 MongoDB 存設定需要 DB 連線才能讀取設定（雞生蛋問題——DB URI 本身就是設定）。$HOME 路徑會讓設定與專案實例脫鉤。

### D2: API key 優先順序 — env > config.json

**選擇**: `process.env.ANTHROPIC_API_KEY` 優先，其次讀取 `config.json.apiKey`，兩者都沒有時 throw Error
**替代方案**: 只從 env 讀取、只從 config 讀取、prompt 用戶輸入
**理由**: env 優先符合 12-factor app 原則且方便 CI/CD。config.json 作為 fallback 方便本機使用者不需要設定環境變數。兩者都缺失時 throw 而非靜默失敗，確保用戶知道 key 未設定。

### D3: API key 遮蔽策略 — boolean flag

**選擇**: GET /config 回應中以 `apiKeyConfigured: boolean` 表示 key 狀態，不回傳 key 本身也不回傳遮蔽版本（如 `sk-***`）
**替代方案**: 回傳遮蔽字串（`sk-****1234`）、完全不提及 key 欄位
**理由**: boolean 提供最少資訊量——用戶只需知道「有設定」或「未設定」。遮蔽字串仍洩漏 key 長度和前後綴資訊。完全不提及會讓用戶不知道 key 狀態。

### D4: 統一錯誤格式 — ErrorResponse interface

**選擇**: 所有 API 錯誤回應統一使用 `{ error: string, message: string, details?: unknown }` 格式。`error` 為 UPPER_SNAKE_CASE machine-readable code，`message` 為 human-readable 描述，`details` 為可選的額外資訊（如 express-validator 錯誤陣列）
**替代方案**: RFC 7807 Problem Details、GraphQL-style errors 陣列
**理由**: 規格文件已定義此格式。簡潔、前端易解析。UPPER_SNAKE_CASE error code 可直接用於前端 i18n key mapping。details 欄位靈活性足以承載 validation errors 和其他結構化資訊。

### D5: 輸入驗證位置 — Route-level middleware

**選擇**: 每個 route 檔案中使用 express-validator chain 作為 middleware，驗證失敗由共用的 `validateRequest` middleware 格式化為 ErrorResponse
**替代方案**: Service 層驗證、Mongoose schema 驗證、全局 middleware
**理由**: Route-level 驗證讓每個 endpoint 的驗證規則與 route 定義在一起，便於維護和閱讀。共用 `validateRequest` middleware 確保所有驗證錯誤輸出格式一致。Service 層只做業務規則驗證（如 slug 唯一性），不做欄位格式驗證。

### D6: API key 認證 — 可選 middleware

**選擇**: 建立 `authMiddleware`，當 `API_KEY` env var 有值時啟用 X-API-Key header 驗證。未設定 env var 時完全跳過認證（開發模式）
**替代方案**: 強制認證、JWT token、session-based auth
**理由**: v1 是單用戶本機工具，預設不需要認證。但若用戶綁定 0.0.0.0 暴露至網路，可透過設定 API_KEY 啟用基本保護。X-API-Key header 是最簡單的 API 認證方式，不需要 session 管理或 token refresh。

## Risks / Trade-offs

- **config.json 並發寫入** → 多個請求同時 PUT /config 可能造成檔案損壞。Mitigation: 使用同步寫入（`writeFileSync`）或簡單的 in-memory lock。v1 單用戶場景競態風險極低。
- **API key 記憶體洩漏** → key 存在 process 記憶體中可被 heap dump 讀取。Mitigation: v1 本機工具，此風險可接受。未來可用 secure enclave。
- **config.json 格式損壞** → 手動編輯可能破壞 JSON 格式。Mitigation: 讀取時 try-catch，格式錯誤時使用預設值並記錄 WARN。
- **全面輸入驗證可能遺漏** → 現有 endpoints 需全部加入驗證。Mitigation: 以 route 為單位逐一加入，code review 檢查每個 endpoint 是否有 validation chain。
- **BIND_HOST 0.0.0.0 安全風險** → 綁定所有介面暴露至區網。Mitigation: 啟動時 WARN 日誌明確警告，建議設定 API_KEY。
