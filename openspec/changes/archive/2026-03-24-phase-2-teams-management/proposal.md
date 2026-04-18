## Why

O-Team 的核心價值是讓用戶將 AI Agent 團隊串接成 Pipeline。Phase 1 已建立專案骨架與資料庫 schemas，但系統尚無法匯入任何團隊。Phase 2 實作 Teams Management 功能，讓用戶可以透過 ZIP 上傳、Git clone、或本機路徑三種方式匯入 AI Agent 團隊，並在前端以卡片式列表瀏覽、查看詳情、以及刪除團隊。這是後續 Canvas Builder（Phase 3）和 Pipeline 執行（Phase 4+）的前置條件——沒有團隊就無法建立工作流。

## What Changes

- 實作 Teams REST API（POST /teams, GET /teams, GET /teams/:teamId, DELETE /teams/:teamId）
- 實作 ZIP 上傳處理（multipart/form-data 解析、ZIP 解壓、安全驗證）
- 實作 Git clone 匯入（HTTPS clone 至 DATA_ROOT/teams/{slug}/）
- 實作本機路徑匯入（symlink 至 DATA_ROOT/teams/{slug}/）
- 實作 CLAUDE.md H1 自動解析團隊名稱與 slug 生成
- 實作 ZIP 安全驗證（大小限制、路徑遍歷防護、ZIP bomb 偵測、必須含 CLAUDE.md、禁止 symlinks）
- 建立 TeamService 業務邏輯層（封裝所有團隊操作）
- 實作前端 TeamsPage（TeamGrid 卡片列表、TeamUploadButton 上傳對話框、TeamDetailPanel 右側滑入面板）
- 實作 teamStore Zustand actions（fetchTeams, uploadTeam, deleteTeam, selectTeam）
- 建立 API client 工具模組（封裝 fetch 請求）

## Capabilities

### New Capabilities

- `team-upload`: 支援三種匯入方式（ZIP 上傳、Git clone HTTPS、本機路徑 symlink），含 multipart/form-data 處理與 CLAUDE.md 自動解析
- `team-crud-api`: Teams REST API 完整 CRUD（建立、列表、詳情、刪除），含 slug 衝突處理與 MongoDB + 檔案系統同步操作
- `team-validation`: ZIP 上傳安全驗證（大小限制、路徑遍歷防護、ZIP bomb 偵測、必須含 CLAUDE.md、禁止 symlinks、最大 entries 限制）
- `team-ui`: 前端團隊管理介面（卡片式列表、上傳對話框、詳情面板），含 Zustand store actions 與 API client

### Modified Capabilities

- `server-foundation`: 掛載 teams router 至 Express app
- `client-foundation`: TeamsPage 從 placeholder 升級為完整頁面元件

## Impact

- **Code**: packages/server 新增約 10-15 個檔案（routes, service, middleware, utils），packages/client 新增約 8-12 個元件檔案
- **Dependencies**: 新增 multer（multipart 解析）、adm-zip 或 yauzl（ZIP 解壓）、simple-git（Git clone）
- **Database**: 開始實際寫入 teams collection
- **File System**: 開始在 DATA_ROOT/teams/ 下建立團隊目錄
- **API Surface**: 新增 4 個 REST endpoints under /api/v1/teams
