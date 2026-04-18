## ADDED Requirements

### Requirement: Workspace 目錄樹 API
Server SHALL 提供 `GET /api/v1/runs/:runId/workspace` endpoint，返回 workspace 目錄的完整檔案樹結構。回應格式 SHALL 為 `{ tree: FileNode[] }`，其中 `FileNode` 包含 `name`（string）、`path`（string，相對於 workspace root）、`type`（'file' | 'directory'）、`size`（number，bytes，僅 file）、`mtime`（string，ISO 格式，僅 file）、`children`（FileNode[]，僅 directory）。

#### Scenario: 取得 workspace 目錄樹
- **WHEN** client 呼叫 `GET /api/v1/runs/:runId/workspace`
- **THEN** server SHALL 返回 200 與 `{ tree: FileNode[] }` 格式的目錄樹
- **AND** 目錄樹 SHALL 遞迴包含所有子目錄和檔案

#### Scenario: 空 workspace
- **WHEN** workspace 目錄存在但無任何檔案
- **THEN** server SHALL 返回 `{ tree: [] }`

#### Scenario: Run 不存在
- **WHEN** 指定的 runId 不存在
- **THEN** server SHALL 返回 404 `{ error: "RUN_NOT_FOUND", message: "..." }`

#### Scenario: Workspace 目錄不存在
- **WHEN** run 存在但 workspace 目錄尚未建立
- **THEN** server SHALL 返回 `{ tree: [] }`（視為空 workspace）

### Requirement: 目錄樹過濾
目錄樹 API SHALL 過濾掉已知的大型或不相關目錄：`node_modules`、`.git`、`__pycache__`、`.DS_Store`。目錄深度 SHALL 限制為最多 10 層。

#### Scenario: node_modules 被排除
- **WHEN** workspace 中有 node_modules 目錄
- **THEN** 目錄樹結果 SHALL 不包含 node_modules 及其子內容

#### Scenario: 深層目錄被截斷
- **WHEN** workspace 中有超過 10 層深的巢狀目錄
- **THEN** 目錄樹 SHALL 只返回前 10 層的內容

### Requirement: Workspace 檔案內容 API
Server SHALL 提供 `GET /api/v1/runs/:runId/workspace/file` endpoint，透過 `?path=relative/path` query parameter 指定檔案路徑。回應格式 SHALL 為 `{ path, mimeType, encoding: 'utf8' | 'base64', content, size }`。文字檔案 SHALL 使用 utf8 encoding，二進位檔案 SHALL 使用 base64 encoding。

#### Scenario: 讀取文字檔案
- **WHEN** client 呼叫 `GET /api/v1/runs/:runId/workspace/file?path=report.md`
- **THEN** server SHALL 返回 `{ path: "report.md", mimeType: "text/markdown", encoding: "utf8", content: "...", size: 1234 }`

#### Scenario: 讀取二進位檔案
- **WHEN** client 呼叫 `GET /api/v1/runs/:runId/workspace/file?path=output.png`
- **THEN** server SHALL 返回 `{ path: "output.png", mimeType: "image/png", encoding: "base64", content: "base64-encoded-content", size: 56789 }`

#### Scenario: 檔案不存在
- **WHEN** 指定的 path 對應的檔案不存在
- **THEN** server SHALL 返回 404 `{ error: "FILE_NOT_FOUND", message: "..." }`

#### Scenario: 缺少 path 參數
- **WHEN** 呼叫 file API 未提供 path query parameter
- **THEN** server SHALL 返回 400 `{ error: "VALIDATION_ERROR", message: "..." }`

### Requirement: 大檔案截斷
當檔案大小超過 5MB（5,242,880 bytes）時，server SHALL 僅讀取前 50KB（51,200 bytes）的內容。回應 SHALL 包含額外欄位 `truncated: true` 與 `originalSize`（原始檔案大小）。

#### Scenario: 大檔案被截斷
- **WHEN** client 請求一個 10MB 的檔案
- **THEN** server SHALL 返回前 50KB 的內容
- **AND** 回應 SHALL 包含 `truncated: true` 和 `originalSize: 10485760`

#### Scenario: 正常大小檔案不截斷
- **WHEN** client 請求一個 2MB 的檔案
- **THEN** server SHALL 返回完整內容
- **AND** 回應 SHALL 不包含 `truncated` 欄位（或為 false）
