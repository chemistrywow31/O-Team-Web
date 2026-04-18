## ADDED Requirements

### Requirement: ZIP 檔案上傳匯入團隊
系統 SHALL 接受 multipart/form-data 格式的 ZIP 檔案上傳，欄位名稱為 `file`，body 中包含 `{ source: 'zip', name?: string }`。系統 SHALL 將 ZIP 解壓至 `DATA_ROOT/teams/{slug}/` 目錄。系統 SHALL 在解壓前完成所有安全驗證（見 `team-validation` spec）。上傳成功後 SHALL 回傳 201 與完整 Team 物件。

#### Scenario: 成功上傳 ZIP 團隊
- **WHEN** 用戶上傳一個包含 CLAUDE.md 的有效 ZIP 檔案
- **THEN** 系統解壓 ZIP 至 DATA_ROOT/teams/{slug}/，建立 Team document，回傳 201 `{ team: Team }`

#### Scenario: ZIP 上傳時指定自訂名稱
- **WHEN** 用戶上傳 ZIP 並在 body 中指定 `name: "My Custom Team"`
- **THEN** 系統使用指定名稱而非 CLAUDE.md H1 作為團隊名稱，slug 由該名稱生成

#### Scenario: ZIP 上傳時未指定名稱
- **WHEN** 用戶上傳 ZIP 且未提供 name 欄位
- **THEN** 系統從 CLAUDE.md 第一行 H1 標題解析團隊名稱

### Requirement: Git clone HTTPS 匯入團隊
系統 SHALL 接受 `{ source: 'git', gitUrl: string, name?: string }` 的 JSON body。系統 SHALL 使用 Git HTTPS clone 將 repository 下載至 `DATA_ROOT/teams/{slug}/`。系統 SHALL 驗證 clone 完成後目錄中存在 CLAUDE.md。Clone 超時 SHALL 預設為 120 秒。

#### Scenario: 成功 Git clone 匯入
- **WHEN** 用戶提供一個有效的 HTTPS Git URL（如 `https://github.com/user/agent-team.git`）
- **THEN** 系統 clone repository 至 DATA_ROOT/teams/{slug}/，建立 Team document，回傳 201 `{ team: Team }`

#### Scenario: Git URL 無法存取
- **WHEN** 用戶提供一個無法連線或不存在的 Git URL
- **THEN** 系統回傳 400 `{ error: "GIT_CLONE_FAILED", message: "..." }`

#### Scenario: Git clone 後無 CLAUDE.md
- **WHEN** Git clone 成功但 repository 根目錄沒有 CLAUDE.md
- **THEN** 系統刪除已 clone 的目錄，回傳 400 `{ error: "GIT_CLONE_FAILED", message: "Repository does not contain CLAUDE.md" }`

#### Scenario: Git clone 超時
- **WHEN** Git clone 操作超過 120 秒
- **THEN** 系統終止 clone 操作，清理部分下載的檔案，回傳 400 `{ error: "GIT_CLONE_FAILED", message: "Clone timeout exceeded" }`

### Requirement: 本機路徑 symlink 匯入團隊
系統 SHALL 接受 `{ source: 'local', localPath: string, name?: string }` 的 JSON body。系統 SHALL 驗證路徑存在且為目錄。系統 SHALL 驗證路徑下存在 CLAUDE.md。系統 SHALL 在 `DATA_ROOT/teams/{slug}` 建立指向 localPath 的 symbolic link。

#### Scenario: 成功本機路徑匯入
- **WHEN** 用戶提供一個有效的本機目錄路徑（如 `/home/user/my-agent-team`），目錄內含 CLAUDE.md
- **THEN** 系統在 DATA_ROOT/teams/{slug} 建立 symlink 指向該路徑，建立 Team document，回傳 201 `{ team: Team }`

#### Scenario: 本機路徑不存在
- **WHEN** 用戶提供的路徑不存在
- **THEN** 系統回傳 400 `{ error: "LOCAL_PATH_INVALID", message: "Path does not exist" }`

#### Scenario: 本機路徑不是目錄
- **WHEN** 用戶提供的路徑指向一個檔案而非目錄
- **THEN** 系統回傳 400 `{ error: "LOCAL_PATH_INVALID", message: "Path is not a directory" }`

#### Scenario: 本機路徑無 CLAUDE.md
- **WHEN** 用戶提供的路徑存在但目錄中沒有 CLAUDE.md
- **THEN** 系統回傳 400 `{ error: "LOCAL_PATH_INVALID", message: "Directory does not contain CLAUDE.md" }`

### Requirement: Team sourceMeta 記錄匯入來源
系統 SHALL 根據匯入方式在 Team document 的 sourceMeta 欄位記錄來源資訊。ZIP 上傳 SHALL 記錄 `{ originalName: string }`（原始 ZIP 檔名）。Git clone SHALL 記錄 `{ gitUrl: string }`。本機路徑 SHALL 記錄 `{ localPath: string }`。

#### Scenario: ZIP 匯入記錄原始檔名
- **WHEN** 用戶上傳名為 `my-team-v2.zip` 的 ZIP 檔案
- **THEN** Team document 的 sourceMeta 為 `{ originalName: "my-team-v2.zip" }`

#### Scenario: Git 匯入記錄 URL
- **WHEN** 用戶透過 Git clone 匯入 `https://github.com/user/team.git`
- **THEN** Team document 的 sourceMeta 為 `{ gitUrl: "https://github.com/user/team.git" }`
