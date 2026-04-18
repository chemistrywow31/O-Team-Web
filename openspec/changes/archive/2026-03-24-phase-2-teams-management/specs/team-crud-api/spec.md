## ADDED Requirements

### Requirement: GET /api/v1/teams — 列出所有團隊
系統 SHALL 提供 `GET /api/v1/teams` endpoint，回傳所有已匯入的團隊列表。Response SHALL 為 `{ teams: Team[] }`，HTTP status 200。團隊列表 SHALL 按 `createdAt` 降序排列（最新的在前）。

#### Scenario: 列出所有團隊
- **WHEN** 系統中有 3 個團隊，發送 GET /api/v1/teams
- **THEN** 回傳 200 `{ teams: [team1, team2, team3] }`，按建立時間降序排列

#### Scenario: 無團隊時回傳空列表
- **WHEN** 系統中沒有任何團隊，發送 GET /api/v1/teams
- **THEN** 回傳 200 `{ teams: [] }`

### Requirement: POST /api/v1/teams — 建立團隊
系統 SHALL 提供 `POST /api/v1/teams` endpoint。該 endpoint SHALL 根據 Content-Type 處理兩種格式：`multipart/form-data`（ZIP 上傳）和 `application/json`（Git clone / 本機路徑）。建立成功 SHALL 回傳 201 `{ team: Team }`。

#### Scenario: ZIP 上傳建立團隊
- **WHEN** 發送 POST /api/v1/teams，Content-Type 為 multipart/form-data，包含 file 欄位（ZIP）和 source 欄位（'zip'）
- **THEN** 系統處理 ZIP 上傳流程，回傳 201 `{ team: Team }`

#### Scenario: Git clone 建立團隊
- **WHEN** 發送 POST /api/v1/teams，Content-Type 為 application/json，body 為 `{ source: 'git', gitUrl: 'https://...' }`
- **THEN** 系統處理 Git clone 流程，回傳 201 `{ team: Team }`

#### Scenario: 本機路徑建立團隊
- **WHEN** 發送 POST /api/v1/teams，Content-Type 為 application/json，body 為 `{ source: 'local', localPath: '/path/to/team' }`
- **THEN** 系統處理本機路徑匯入流程，回傳 201 `{ team: Team }`

#### Scenario: Slug 衝突
- **WHEN** 建立團隊時生成的 slug 與已存在的團隊相同
- **THEN** 系統自動附加數字後綴（如 `my-team-2`），若仍衝突則遞增

#### Scenario: Slug 衝突達到 Mongoose unique constraint
- **WHEN** 自動後綴無法解決衝突（極端情況）
- **THEN** 回傳 409 `{ error: "TEAM_SLUG_EXISTS", message: "..." }`

### Requirement: GET /api/v1/teams/:teamId — 取得團隊詳情
系統 SHALL 提供 `GET /api/v1/teams/:teamId` endpoint，回傳單一團隊的完整資訊。Response SHALL 為 `{ team: Team & { claudeMdFull: string } }`，其中 `claudeMdFull` 為 CLAUDE.md 的完整內容（從檔案系統讀取）。HTTP status 200。

#### Scenario: 取得存在的團隊詳情
- **WHEN** 發送 GET /api/v1/teams/{validTeamId}
- **THEN** 回傳 200 `{ team: { ...teamFields, claudeMdFull: "# Team Name\n..." } }`

#### Scenario: 團隊不存在
- **WHEN** 發送 GET /api/v1/teams/{invalidTeamId}
- **THEN** 回傳 404 `{ error: "TEAM_NOT_FOUND", message: "..." }`

#### Scenario: CLAUDE.md 檔案遺失（檔案系統已刪除但 DB 記錄仍在）
- **WHEN** 發送 GET /api/v1/teams/{teamId}，但對應的 fsPath 下 CLAUDE.md 已不存在
- **THEN** 回傳 200，claudeMdFull 為空字串，不阻擋其他欄位的回傳

### Requirement: DELETE /api/v1/teams/:teamId — 刪除團隊
系統 SHALL 提供 `DELETE /api/v1/teams/:teamId` endpoint。系統 SHALL 同步刪除 MongoDB document 和檔案系統目錄（或 symlink）。成功 SHALL 回傳 204 No Content。若團隊為 symlink（source='local'），SHALL 僅刪除 symlink 而非原始目錄。

#### Scenario: 刪除 ZIP 上傳的團隊
- **WHEN** 發送 DELETE /api/v1/teams/{teamId}，該團隊為 ZIP 上傳
- **THEN** 系統刪除 MongoDB document 和 DATA_ROOT/teams/{slug}/ 整個目錄，回傳 204

#### Scenario: 刪除本機路徑的團隊
- **WHEN** 發送 DELETE /api/v1/teams/{teamId}，該團隊為 local symlink
- **THEN** 系統刪除 MongoDB document 和 DATA_ROOT/teams/{slug} symlink，原始目錄不受影響，回傳 204

#### Scenario: 刪除不存在的團隊
- **WHEN** 發送 DELETE /api/v1/teams/{invalidTeamId}
- **THEN** 回傳 404 `{ error: "TEAM_NOT_FOUND", message: "..." }`

#### Scenario: 檔案系統刪除失敗但 DB 已刪除
- **WHEN** 刪除團隊時 MongoDB document 已刪除但檔案系統刪除失敗
- **THEN** 系統 log warning，仍回傳 204（DB 為 source of truth，檔案殘留為可接受的降級）

### Requirement: Request validation
所有 Teams API endpoints SHALL 使用 express-validator 驗證請求參數。POST 請求 SHALL 驗證 source 欄位為 'zip' | 'git' | 'local'。Git 請求 SHALL 驗證 gitUrl 為有效 URL 格式。teamId 參數 SHALL 驗證為有效的 MongoDB ObjectId 格式。

#### Scenario: 無效的 source 類型
- **WHEN** 發送 POST /api/v1/teams，body 為 `{ source: 'ftp', ... }`
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "...", details: [...] }`

#### Scenario: 無效的 teamId 格式
- **WHEN** 發送 GET /api/v1/teams/not-a-valid-id
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "..." }`

#### Scenario: Git 請求缺少 gitUrl
- **WHEN** 發送 POST /api/v1/teams，body 為 `{ source: 'git' }`（缺少 gitUrl）
- **THEN** 回傳 400 `{ error: "VALIDATION_ERROR", message: "..." }`
