## ADDED Requirements

### Requirement: Path traversal 防護
Server SHALL 對所有 workspace file API 的 path 參數進行 path traversal 防護。SHALL 使用 `path.resolve()` 解析後驗證結果路徑是否以 workspace root + `path.sep` 為前綴。任何嘗試存取 workspace 外部的路徑 SHALL 返回 400 `PATH_TRAVERSAL_DETECTED` 錯誤。

#### Scenario: 正常相對路徑通過驗證
- **WHEN** client 請求 `?path=output/report.md`
- **THEN** server SHALL 正常返回檔案內容

#### Scenario: Path traversal 攻擊被阻擋
- **WHEN** client 請求 `?path=../../etc/passwd`
- **THEN** server SHALL 返回 400 `{ error: "PATH_TRAVERSAL_DETECTED", message: "..." }`
- **AND** 不 SHALL 讀取任何 workspace 外部的檔案

#### Scenario: 使用 encoded path traversal
- **WHEN** client 請求包含 URL encoded 的 `..%2F..%2F` 路徑
- **THEN** server SHALL 在 URL decode 後偵測 path traversal 並返回 400

#### Scenario: 使用 absolute path
- **WHEN** client 請求 `?path=/etc/passwd`（絕對路徑）
- **THEN** server SHALL 偵測路徑不在 workspace root 內並返回 400

### Requirement: 檔案大小截斷
Server SHALL 對大於 5MB（5,242,880 bytes）的檔案進行截斷處理。SHALL 僅讀取前 50KB（51,200 bytes）。回應 SHALL 包含 `truncated: true` 和 `originalSize`（number，原始檔案大小 bytes）。

#### Scenario: 5MB 以內不截斷
- **WHEN** 檔案大小為 4,999,999 bytes
- **THEN** server SHALL 返回完整內容
- **AND** 回應 SHALL 不包含 `truncated: true`

#### Scenario: 恰好 5MB 不截斷
- **WHEN** 檔案大小恰好為 5,242,880 bytes
- **THEN** server SHALL 返回完整內容（閾值為「大於」而非「大於等於」）

#### Scenario: 超過 5MB 截斷
- **WHEN** 檔案大小為 10,000,000 bytes
- **THEN** server SHALL 僅返回前 51,200 bytes 的內容
- **AND** 回應 SHALL 包含 `{ truncated: true, originalSize: 10000000 }`

### Requirement: MIME type 偵測
Server SHALL 根據檔案副檔名判斷 MIME type。SHALL 維護一份副檔名到 MIME type 的 mapping。當副檔名不在 mapping 中時，SHALL 嘗試以 UTF-8 讀取內容，讀取成功則回報 `text/plain`，失敗則回報 `application/octet-stream`。

#### Scenario: 已知副檔名正確偵測
- **WHEN** 檔案為 `report.md`
- **THEN** server SHALL 回報 mimeType 為 `text/markdown`

#### Scenario: 未知副檔名但為文字
- **WHEN** 檔案為 `config.custom`，內容為有效 UTF-8 文字
- **THEN** server SHALL 回報 mimeType 為 `text/plain`

#### Scenario: 未知副檔名且為二進位
- **WHEN** 檔案為 `data.custom`，內容包含無效 UTF-8 bytes
- **THEN** server SHALL 回報 mimeType 為 `application/octet-stream`

### Requirement: Encoding 處理
Server SHALL 根據 MIME type 決定回應的 encoding。文字類型（`text/*`、`application/json`、`application/xml`、`application/javascript`）SHALL 使用 `utf8` encoding。其他類型 SHALL 使用 `base64` encoding。

#### Scenario: 文字檔案使用 utf8
- **WHEN** 檔案 MIME type 為 `text/plain`
- **THEN** 回應 encoding SHALL 為 `utf8`，content 為 UTF-8 字串

#### Scenario: 圖片使用 base64
- **WHEN** 檔案 MIME type 為 `image/png`
- **THEN** 回應 encoding SHALL 為 `base64`，content 為 base64 encoded 字串

### Requirement: 前端截斷警告 UI
Client SHALL 在 FilePreview 收到 `truncated: true` 的回應時，在預覽區域上方顯示警告訊息：「檔案過大（{originalSize} bytes），僅顯示前 50KB」。警告 SHALL 使用 Graffiti 設計系統的警告色。

#### Scenario: 截斷警告顯示
- **WHEN** FilePreview 載入一個被截斷的檔案
- **THEN** 預覽區域上方 SHALL 顯示黃色/橘色警告 banner
- **AND** 警告文字 SHALL 包含原始檔案大小（人類可讀格式，例如「10.5 MB」）
