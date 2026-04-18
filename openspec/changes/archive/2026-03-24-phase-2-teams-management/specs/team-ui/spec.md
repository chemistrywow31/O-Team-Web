## ADDED Requirements

### Requirement: TeamsPage 卡片式列表
TeamsPage SHALL 顯示所有已匯入團隊的卡片列表（TeamGrid）。每張卡片 SHALL 顯示團隊名稱、匯入來源（ZIP/Git/Local 圖示）、agentCount、以及 claudeMdPreview 前兩行。卡片 SHALL 可點擊以開啟 TeamDetailPanel。頁面載入時 SHALL 自動呼叫 `fetchTeams()` 取得團隊列表。

#### Scenario: 頁面載入顯示團隊列表
- **WHEN** 用戶導航至 /teams 頁面
- **THEN** 頁面呼叫 GET /api/v1/teams，顯示所有團隊的卡片，按建立時間降序排列

#### Scenario: 無團隊時顯示空狀態
- **WHEN** 系統中沒有任何團隊
- **THEN** 頁面顯示空狀態提示（引導用戶上傳第一個團隊）

#### Scenario: 點擊卡片開啟詳情面板
- **WHEN** 用戶點擊某個團隊卡片
- **THEN** 右側 TeamDetailPanel slide-in 顯示該團隊的詳細資訊

### Requirement: TeamUploadDialog 上傳對話框
TeamsPage SHALL 包含一個上傳按鈕（TeamUploadButton），點擊後開啟 TeamUploadDialog modal。Dialog SHALL 包含三個 tab：ZIP Upload、Git Clone、Local Path。每個 tab SHALL 有對應的表單欄位。上傳成功後 SHALL 關閉 dialog 並刷新團隊列表。

#### Scenario: ZIP tab 上傳流程
- **WHEN** 用戶選擇 ZIP tab，拖放或選擇 ZIP 檔案，點擊 Upload
- **THEN** 系統發送 multipart/form-data POST 請求，上傳成功後 dialog 關閉，團隊列表刷新

#### Scenario: Git tab clone 流程
- **WHEN** 用戶選擇 Git tab，輸入 HTTPS URL（如 `https://github.com/user/team.git`），點擊 Import
- **THEN** 系統發送 JSON POST 請求 `{ source: 'git', gitUrl: '...' }`，匯入成功後 dialog 關閉

#### Scenario: Local tab 匯入流程
- **WHEN** 用戶選擇 Local tab，輸入本機路徑（如 `/home/user/my-team`），點擊 Import
- **THEN** 系統發送 JSON POST 請求 `{ source: 'local', localPath: '...' }`，匯入成功後 dialog 關閉

#### Scenario: 上傳失敗顯示錯誤
- **WHEN** 上傳過程發生錯誤（如 INVALID_ZIP、GIT_CLONE_FAILED）
- **THEN** dialog 中顯示錯誤訊息，用戶可以修正後重試

#### Scenario: 上傳中顯示 loading 狀態
- **WHEN** 用戶點擊 Upload/Import 按鈕後
- **THEN** 按鈕顯示 loading spinner，表單欄位 disabled，防止重複提交

### Requirement: TeamDetailPanel 詳情面板
TeamDetailPanel SHALL 為右側 360px 寬的 slide-in overlay 面板。面板 SHALL 顯示團隊完整資訊：名稱、匯入來源、agentCount、建立時間、以及 CLAUDE.md 完整內容（claudeMdFull，使用 Markdown 渲染）。面板 SHALL 包含關閉按鈕（X）和刪除按鈕。點擊面板外部 SHALL 關閉面板。

#### Scenario: 開啟詳情面板
- **WHEN** 用戶點擊團隊卡片
- **THEN** TeamDetailPanel 從右側 slide-in 顯示，呼叫 GET /api/v1/teams/:teamId 取得完整資訊

#### Scenario: 顯示 CLAUDE.md 完整內容
- **WHEN** TeamDetailPanel 載入完成
- **THEN** 面板以 Markdown 渲染方式顯示 claudeMdFull 完整內容

#### Scenario: 關閉詳情面板
- **WHEN** 用戶點擊 X 按鈕或面板外部
- **THEN** TeamDetailPanel slide-out 關閉

#### Scenario: 刪除團隊確認流程
- **WHEN** 用戶在詳情面板點擊刪除按鈕
- **THEN** 顯示確認對話框，確認後發送 DELETE /api/v1/teams/:teamId，刪除成功後關閉面板並刷新列表

### Requirement: teamStore Zustand actions
teamStore SHALL 實作以下 actions：`fetchTeams()` 呼叫 GET /api/v1/teams 並更新 teams state、`uploadTeam(data)` 呼叫 POST /api/v1/teams 並刷新列表、`deleteTeam(teamId)` 呼叫 DELETE /api/v1/teams/:teamId 並從列表移除、`selectTeam(teamId)` 設定 selectedTeamId 並呼叫詳情 API。所有 actions SHALL 處理 loading 和 error 狀態。

#### Scenario: fetchTeams 更新列表
- **WHEN** 呼叫 `fetchTeams()`
- **THEN** store 的 teams 陣列更新為 API 回傳的團隊列表，loading 狀態正確轉換

#### Scenario: uploadTeam 成功後刷新
- **WHEN** 呼叫 `uploadTeam(formData)`，API 回傳 201
- **THEN** store 自動呼叫 `fetchTeams()` 刷新列表

#### Scenario: deleteTeam 從列表移除
- **WHEN** 呼叫 `deleteTeam(teamId)`，API 回傳 204
- **THEN** store 從 teams 陣列移除該團隊，若 selectedTeamId 為該團隊則清除選擇

#### Scenario: API 錯誤更新 error 狀態
- **WHEN** 任何 API 呼叫失敗
- **THEN** store 的 error 狀態更新為錯誤訊息，loading 狀態回歸 false

### Requirement: API client 工具模組
前端 SHALL 有一個共用的 API client 模組，封裝 fetch 請求。模組 SHALL 處理 base URL 設定、JSON response 解析、以及 ErrorResponse 格式的錯誤處理。模組 SHALL 支援 multipart/form-data 上傳。

#### Scenario: JSON API 呼叫
- **WHEN** 使用 API client 發送 GET /api/v1/teams
- **THEN** client 自動加入 base URL、解析 JSON response、若 HTTP status >= 400 則 throw typed error

#### Scenario: Multipart 上傳
- **WHEN** 使用 API client 發送 multipart/form-data POST
- **THEN** client 正確設定 Content-Type header（由 browser 自動設定 boundary），上傳 FormData
