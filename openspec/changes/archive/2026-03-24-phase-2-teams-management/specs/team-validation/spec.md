## ADDED Requirements

### Requirement: ZIP 檔案大小限制
系統 SHALL 限制上傳的 ZIP 檔案大小不超過 `UPLOAD_MAX_MB` 環境變數設定值（預設 100MB）。超過限制 SHALL 回傳 400 `{ error: "ZIP_TOO_LARGE", message: "..." }`。大小檢查 SHALL 在 multer middleware 層執行，避免大檔案進入應用層。

#### Scenario: ZIP 檔案超過大小限制
- **WHEN** 用戶上傳一個 150MB 的 ZIP 檔案（預設限制 100MB）
- **THEN** 系統回傳 400 `{ error: "ZIP_TOO_LARGE", message: "File size exceeds limit of 100MB" }`

#### Scenario: ZIP 檔案在大小限制內
- **WHEN** 用戶上傳一個 50MB 的 ZIP 檔案
- **THEN** 系統接受並繼續處理

### Requirement: ZIP 路徑遍歷防護
系統 SHALL 檢查 ZIP 內所有 entry 的路徑，禁止包含 `..` 的路徑。若偵測到路徑遍歷嘗試，SHALL 回傳 400 `{ error: "INVALID_ZIP", message: "Path traversal detected" }`。系統 SHALL NOT 解壓任何 entry 直到所有路徑驗證通過。

#### Scenario: ZIP 包含路徑遍歷 entry
- **WHEN** 用戶上傳一個包含 `../../etc/passwd` entry 的 ZIP 檔案
- **THEN** 系統回傳 400 `{ error: "INVALID_ZIP", message: "Path traversal detected" }`，不解壓任何檔案

#### Scenario: ZIP 所有路徑正常
- **WHEN** 用戶上傳一個所有 entry 路徑都在根目錄下的 ZIP 檔案
- **THEN** 系統通過路徑驗證並繼續處理

### Requirement: ZIP symlinks 禁止
系統 SHALL 檢查 ZIP 內所有 entry，禁止包含 symbolic links。若偵測到 symlink entry，SHALL 回傳 400 `{ error: "INVALID_ZIP", message: "Symbolic links not allowed" }`。

#### Scenario: ZIP 包含 symlink entry
- **WHEN** 用戶上傳一個包含 symlink entry 的 ZIP 檔案
- **THEN** 系統回傳 400 `{ error: "INVALID_ZIP", message: "Symbolic links not allowed" }`

### Requirement: ZIP 必須包含 CLAUDE.md
系統 SHALL 驗證 ZIP 檔案根目錄（或唯一頂層目錄）中存在 CLAUDE.md 檔案。若不存在 SHALL 回傳 400 `{ error: "INVALID_ZIP", message: "CLAUDE.md not found" }`。若 ZIP 解壓後只有一個頂層目錄（常見於 GitHub download），系統 SHALL 自動使用該目錄內的內容。

#### Scenario: ZIP 根目錄包含 CLAUDE.md
- **WHEN** 用戶上傳的 ZIP 根目錄直接包含 CLAUDE.md
- **THEN** 系統通過驗證

#### Scenario: ZIP 有唯一頂層目錄且包含 CLAUDE.md
- **WHEN** 用戶上傳的 ZIP 解壓後只有一個資料夾 `my-team/`，其中包含 CLAUDE.md
- **THEN** 系統自動識別 `my-team/` 為團隊根目錄，通過驗證

#### Scenario: ZIP 不含 CLAUDE.md
- **WHEN** 用戶上傳的 ZIP 中沒有 CLAUDE.md（根目錄和頂層目錄都沒有）
- **THEN** 系統回傳 400 `{ error: "INVALID_ZIP", message: "CLAUDE.md not found" }`

### Requirement: ZIP bomb 偵測
系統 SHALL 檢查 ZIP 內所有 entry 的未壓縮大小總和。若總和超過 `maxUncompressedMb`（預設 500MB），SHALL 回傳 400 `{ error: "INVALID_ZIP", message: "Uncompressed size exceeds limit" }`。系統 SHALL 同時檢查 entry 數量，若超過 `maxEntries`（預設 5000），SHALL 回傳相同錯誤。

#### Scenario: ZIP 解壓後超過大小限制
- **WHEN** 用戶上傳一個 10MB 的 ZIP 檔案，但解壓後為 600MB
- **THEN** 系統回傳 400 `{ error: "INVALID_ZIP", message: "Uncompressed size exceeds limit of 500MB" }`

#### Scenario: ZIP 包含過多 entries
- **WHEN** 用戶上傳一個包含 6000 個 entries 的 ZIP 檔案
- **THEN** 系統回傳 400 `{ error: "INVALID_ZIP", message: "Too many entries (max 5000)" }`

#### Scenario: ZIP 解壓大小在限制內
- **WHEN** 用戶上傳一個解壓後 100MB、包含 500 個 entries 的 ZIP 檔案
- **THEN** 系統通過 ZIP bomb 檢查

### Requirement: CLAUDE.md H1 自動解析團隊名稱
系統 SHALL 讀取 CLAUDE.md 檔案內容，提取第一行以 `# ` 開頭的文字作為團隊名稱。若第一行不是 H1 標題，系統 SHALL 掃描前 10 行尋找第一個 H1。若未找到 H1，SHALL 使用 ZIP 檔名、Git repo 名稱、或目錄名稱作為 fallback。

#### Scenario: CLAUDE.md 第一行為 H1
- **WHEN** CLAUDE.md 內容為 `# My Agent Team\n\n## Description\n...`
- **THEN** 系統解析團隊名稱為 "My Agent Team"

#### Scenario: CLAUDE.md H1 不在第一行
- **WHEN** CLAUDE.md 內容為空行開頭，第三行為 `# Late Header`
- **THEN** 系統掃描前 10 行，找到 H1 並解析團隊名稱為 "Late Header"

#### Scenario: CLAUDE.md 無 H1 標題
- **WHEN** CLAUDE.md 內容沒有任何 H1 標題
- **THEN** 系統使用 fallback 名稱（ZIP: 檔名去 .zip 後綴，Git: repo 名稱，Local: 目錄名稱）

### Requirement: Slug 生成與唯一性
系統 SHALL 將團隊名稱轉換為 kebab-case slug（小寫、空格轉連字號、移除特殊字元）。若 slug 與現有團隊衝突，系統 SHALL 自動附加數字後綴（-2, -3, ...）直到唯一。Slug 長度 SHALL 限制在 100 字元以內。

#### Scenario: 正常名稱轉 slug
- **WHEN** 團隊名稱為 "My Agent Team"
- **THEN** slug 為 "my-agent-team"

#### Scenario: 特殊字元名稱轉 slug
- **WHEN** 團隊名稱為 "D-Team (Dev Team) v2.0"
- **THEN** slug 為 "d-team-dev-team-v20"（移除括號和句點）

#### Scenario: Slug 衝突自動後綴
- **WHEN** 團隊名稱為 "My Team"，但 slug "my-team" 已存在
- **THEN** 系統嘗試 "my-team-2"，若仍衝突則嘗試 "my-team-3"，直到唯一

### Requirement: Agent 數量計算
系統 SHALL 掃描團隊目錄，計算 `.claude/agents/` 目錄下的 `.md` 檔案數量作為 `agentCount`。若 `.claude/agents/` 目錄不存在，agentCount SHALL 為 0。系統 SHALL 遞迴掃描子目錄。

#### Scenario: 團隊有 agents 目錄
- **WHEN** 團隊目錄下有 `.claude/agents/tech-lead.md`、`.claude/agents/core/backend-engineer.md`、`.claude/agents/core/frontend-engineer.md`
- **THEN** agentCount 為 3

#### Scenario: 團隊無 agents 目錄
- **WHEN** 團隊目錄下沒有 `.claude/agents/` 目錄
- **THEN** agentCount 為 0

### Requirement: claudeMdPreview 擷取
系統 SHALL 擷取 CLAUDE.md 內容的前 500 個字元作為 `claudeMdPreview` 欄位。若 CLAUDE.md 內容不足 500 字元，SHALL 使用完整內容。

#### Scenario: CLAUDE.md 超過 500 字元
- **WHEN** CLAUDE.md 內容為 1000 字元
- **THEN** claudeMdPreview 為前 500 字元

#### Scenario: CLAUDE.md 少於 500 字元
- **WHEN** CLAUDE.md 內容為 200 字元
- **THEN** claudeMdPreview 為完整 200 字元內容
