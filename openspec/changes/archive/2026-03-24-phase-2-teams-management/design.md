## Context

Phase 1 已建立 Express server、Mongoose schemas（Team model）、React client 骨架、Zustand store shells。Phase 2 需要在此基礎上實作完整的 Teams Management 功能，涵蓋三種匯入方式（ZIP/Git/Local）、REST API、安全驗證、以及前端 UI。

技術棧已確定：Express 4.x + Mongoose 8.x + React 18 + Zustand 5.x。Team model 已定義 slug unique index。DATA_ROOT 目錄結構已建立。

## Goals / Non-Goals

**Goals:**

- Teams REST API 完整可用（CRUD 四個 endpoints）
- ZIP 上傳含完整安全驗證（大小、路徑遍歷、ZIP bomb、CLAUDE.md 必須存在）
- Git clone 可透過 HTTPS URL 匯入團隊
- 本機路徑可透過 symlink 匯入團隊
- CLAUDE.md H1 自動解析為團隊名稱
- 前端可瀏覽團隊列表、查看詳情、上傳新團隊、刪除團隊
- MongoDB 與檔案系統的刪除操作同步執行
- 所有 API endpoints 有對應的整合測試

**Non-Goals:**

- 不實作團隊編輯/更新功能（v1 為 immutable import）
- 不實作 Git SSH clone（僅支援 HTTPS）
- 不實作 Git pull/sync 更新（匯入後為靜態快照）
- 不實作團隊版本管理
- 不做檔案內容即時預覽（Phase 7 負責）
- 不做拖拽至 Canvas 功能（Phase 3 負責）

## Decisions

### D1: ZIP 解壓套件選擇 — adm-zip

**選擇**: adm-zip（同步 API，pure JS）
**替代方案**: yauzl（streaming async）、unzipper（streaming）、node-stream-zip（low-level）
**理由**: adm-zip 提供簡潔的同步 API，適合驗證場景（需先檢查所有 entries 再解壓）。ZIP bomb 偵測需要讀取 entry metadata（compressed vs uncompressed size），adm-zip 的 getEntries() 直接提供此資訊。團隊 ZIP 檔案大小上限 100MB，記憶體內處理可接受。

### D2: Multipart 解析 — multer

**選擇**: multer（Express 官方推薦的 multipart middleware）
**替代方案**: busboy（底層 streaming）、formidable（獨立解析器）
**理由**: multer 是 Express 生態系最廣泛使用的 multipart 解析器，支援記憶體和磁碟儲存策略。配合 express-validator 可以驗證非檔案欄位。使用 memoryStorage 讓 ZIP 驗證在記憶體中完成，驗證通過後再寫入磁碟。

### D3: Git clone 工具 — simple-git

**選擇**: simple-git（Node.js wrapper for git CLI）
**替代方案**: isomorphic-git（pure JS）、child_process.exec('git clone')
**理由**: simple-git 提供 typed API 且錯誤處理完善。isomorphic-git 雖然是 pure JS 但 clone 效能較差且不支援所有 Git 功能。直接 exec 需要手動處理 stderr 和 exit codes。simple-git 可設定 clone depth 和 timeout。

### D4: 本機路徑匯入策略 — symbolic link

**選擇**: 建立 symlink 指向原始路徑（DATA_ROOT/teams/{slug} → /original/path）
**替代方案**: 複製整個目錄、hard link
**理由**: symlink 不佔用額外磁碟空間，且原始目錄的變更自動反映。這符合「本機工具」的使用場景——用戶的 Agent 團隊就在本機，不需要複製。刪除團隊時只需移除 symlink，不影響原始檔案。

### D5: Slug 生成策略

**選擇**: 從 CLAUDE.md H1 標題生成 kebab-case slug，衝突時自動附加數字後綴（-2, -3）
**替代方案**: 使用 nanoid 隨機 ID、使用者手動指定
**理由**: 人類可讀的 slug 便於在 Canvas UI 和 API URL 中識別團隊。自動從 CLAUDE.md H1 解析減少用戶輸入負擔。數字後綴處理衝突簡單且可預測。

### D6: API 路由結構 — Controller + Service 分層

**選擇**: Route handler（thin controller）→ TeamService（business logic）→ Mongoose model
**替代方案**: 直接在 route handler 中寫邏輯、Repository pattern
**理由**: Service 層封裝業務邏輯（ZIP 驗證、Git clone、CLAUDE.md 解析），route handler 只負責 HTTP 層（request 解析、response 格式化、error mapping）。便於單元測試 service 邏輯。Repository pattern 對 Mongoose 而言過度封裝。

### D7: 前端上傳流程 — Modal dialog with tabs

**選擇**: TeamUploadDialog modal 元件，內含 ZIP / Git / Local 三個 tab
**替代方案**: 獨立頁面、inline form、dropdown menu
**理由**: Modal 不離開當前頁面，上傳完成後直接看到新增的卡片。三個 tab 清楚區分三種匯入方式，避免混淆。Modal 可在任何需要的地方觸發。

### D8: TeamDetailPanel — 右側 slide-in overlay

**選擇**: 右側 360px slide-in panel（fixed overlay），點擊外部或 X 關閉
**替代方案**: 新頁面、modal dialog、bottom drawer
**理由**: 技術規格已指定 slide-in panel。360px 寬度足以顯示 CLAUDE.md 完整內容，同時不遮擋左側卡片列表。用戶可以快速切換查看不同團隊。

## Risks / Trade-offs

- **adm-zip 記憶體使用** → 大 ZIP 檔案（接近 100MB 限制）會完整載入記憶體。Mitigation: multer 的 fileSize 限制在 adm-zip 之前攔截超大檔案。
- **Git clone 超時** → 大型 Repository 可能 clone 很久。Mitigation: simple-git 設定 clone timeout（預設 120 秒），超時回傳 400 GIT_CLONE_FAILED。
- **Symlink 權限** → 某些系統對 symlink 有權限限制。Mitigation: 建立 symlink 失敗時回傳明確錯誤訊息。
- **CLAUDE.md 編碼** → 非 UTF-8 編碼的 CLAUDE.md 可能解析失敗。Mitigation: 讀取時指定 UTF-8，解析失敗時使用 ZIP 檔名或 Git repo 名稱作為 fallback。
- **Slug 衝突競態** → 兩個同名團隊同時上傳可能 slug 衝突。Mitigation: Mongoose unique index 提供最後防線，catch E11000 後回傳 409 TEAM_SLUG_EXISTS。
