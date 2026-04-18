## ADDED Requirements

### Requirement: express-validator 驗證 middleware
系統 SHALL 使用 express-validator 7.x 為所有 REST endpoints 定義輸入驗證規則。每個 route SHALL 在 handler 之前掛載 validation chain middleware。驗證失敗 SHALL 由共用的 `validateRequest` middleware 格式化為 `ErrorResponse`（error code: `VALIDATION_ERROR`，HTTP 400）。

#### Scenario: 驗證通過
- **WHEN** request body 符合所有驗證規則
- **THEN** request 正常傳遞至 route handler

#### Scenario: 驗證失敗
- **WHEN** request body 有欄位不符合驗證規則
- **THEN** 回應 HTTP 400，`{ "error": "VALIDATION_ERROR", "message": "Request validation failed", "details": [...] }`

### Requirement: name 欄位驗證
`name` 欄位（如 team name、workflow name）SHALL 通過以下驗證：非空字串（`notEmpty`）、最大長度 200 字元、去除前後空白（`trim`）。

#### Scenario: 空 name 被拒絕
- **WHEN** request body 中 `name` 為空字串 `""`
- **THEN** 回應 HTTP 400，details 包含 name 欄位的驗證錯誤

#### Scenario: 超長 name 被拒絕
- **WHEN** request body 中 `name` 長度超過 200 字元
- **THEN** 回應 HTTP 400，details 包含 name 欄位的驗證錯誤

#### Scenario: name 前後空白被清除
- **WHEN** request body 中 `name` 為 `"  My Team  "`
- **THEN** 驗證通過，handler 收到的 name 為 `"My Team"`

### Requirement: gitUrl 欄位驗證
`gitUrl` 欄位 SHALL 通過以下驗證：有效 URL 格式（`isURL`）、必須以 `https://` 開頭（不允許 `http://` 和 `git://`）。

#### Scenario: 有效 HTTPS URL 通過
- **WHEN** request body 中 `gitUrl` 為 `"https://github.com/org/repo.git"`
- **THEN** 驗證通過

#### Scenario: HTTP URL 被拒絕
- **WHEN** request body 中 `gitUrl` 為 `"http://github.com/org/repo.git"`
- **THEN** 回應 HTTP 400，details 包含 gitUrl 欄位的驗證錯誤

#### Scenario: 無效 URL 被拒絕
- **WHEN** request body 中 `gitUrl` 為 `"not-a-url"`
- **THEN** 回應 HTTP 400

### Requirement: localPath 欄位驗證
`localPath` 欄位 SHALL 通過以下驗證：非空字串（`notEmpty`）、必須為絕對路徑（`path.isAbsolute()` 檢查）。

#### Scenario: 絕對路徑通過
- **WHEN** request body 中 `localPath` 為 `"/Users/dev/my-team"`
- **THEN** 驗證通過

#### Scenario: 相對路徑被拒絕
- **WHEN** request body 中 `localPath` 為 `"./relative/path"`
- **THEN** 回應 HTTP 400，details 包含 localPath 欄位的驗證錯誤

#### Scenario: 空路徑被拒絕
- **WHEN** request body 中 `localPath` 為 `""`
- **THEN** 回應 HTTP 400

### Requirement: timeoutSeconds 欄位驗證
`timeoutSeconds` 欄位 SHALL 通過以下驗證：整數類型（`isInt`）、最小值 60、最大值 86400（24 小時）。

#### Scenario: 有效超時值通過
- **WHEN** request body 中 `timeoutSeconds` 為 `300`
- **THEN** 驗證通過

#### Scenario: 低於最小值被拒絕
- **WHEN** request body 中 `timeoutSeconds` 為 `30`
- **THEN** 回應 HTTP 400，details 包含 timeoutSeconds 欄位的驗證錯誤

#### Scenario: 超過最大值被拒絕
- **WHEN** request body 中 `timeoutSeconds` 為 `100000`
- **THEN** 回應 HTTP 400

#### Scenario: 非整數被拒絕
- **WHEN** request body 中 `timeoutSeconds` 為 `300.5`
- **THEN** 回應 HTTP 400

### Requirement: message 欄位驗證（Chat）
`message` 欄位（Chat 訊息）SHALL 通過以下驗證：非空字串（`notEmpty`）、最大長度 10000 字元、去除前後空白（`trim`）。

#### Scenario: 有效訊息通過
- **WHEN** request body 中 `message` 為 `"Please review this output"`
- **THEN** 驗證通過

#### Scenario: 空訊息被拒絕
- **WHEN** request body 中 `message` 為 `""`
- **THEN** 回應 HTTP 400

#### Scenario: 超長訊息被拒絕
- **WHEN** request body 中 `message` 長度超過 10000 字元
- **THEN** 回應 HTTP 400，details 包含 message 欄位的驗證錯誤

### Requirement: validateRequest 共用 middleware
系統 SHALL 提供 `validateRequest` Express middleware，用於在 validation chain 之後統一處理驗證結果。此 middleware SHALL 呼叫 `validationResult(req)` 檢查錯誤，若有錯誤則回傳 HTTP 400 `ErrorResponse`，error code 為 `VALIDATION_ERROR`，details 為 express-validator 的錯誤陣列。

#### Scenario: validateRequest 格式化驗證錯誤
- **WHEN** validation chain 產生 2 個欄位錯誤
- **THEN** `validateRequest` 回傳 HTTP 400，details 包含 2 個錯誤物件，各含 `field`、`message` 資訊

#### Scenario: 無驗證錯誤時通過
- **WHEN** validation chain 無錯誤
- **THEN** `validateRequest` 呼叫 `next()` 繼續處理
