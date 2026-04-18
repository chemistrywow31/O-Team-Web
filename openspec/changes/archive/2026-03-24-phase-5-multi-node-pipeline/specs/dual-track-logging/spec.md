## ADDED Requirements

### Requirement: 雙軌 log 檔案結構
每個 RunNode SHALL 有兩個 log 檔案：`{nodeId}.raw.log`（原始 PTY 輸出含 ANSI codes）和 `{nodeId}.clean.log`（strip-ansi 純文字輸出）。檔案 SHALL 存放於 `DATA_ROOT/runs/{runId}/` 目錄下。

#### Scenario: Log 檔案路徑正確
- **WHEN** RunNode 的 nodeId 為 'node-abc'，runId 為 '2026-03-23-001'
- **THEN** raw log 路徑為 `DATA_ROOT/runs/2026-03-23-001/node-abc.raw.log`，clean log 路徑為 `DATA_ROOT/runs/2026-03-23-001/node-abc.clean.log`

### Requirement: 即時 append 寫入
PTYManager SHALL 使用 `fs.createWriteStream` 以 append 模式（flags: 'a'）建立 log file streams。每次 PTY 產生輸出時，SHALL 同時寫入 raw stream（原始資料）和 clean stream（strip-ansi 處理後資料）。

#### Scenario: 輸出即時寫入 log
- **WHEN** PTY 產生一行輸出 `\x1b[32mBuild successful\x1b[0m`
- **THEN** raw.log 立即 append `\x1b[32mBuild successful\x1b[0m`，clean.log 立即 append `Build successful`

#### Scenario: 多次輸出累積寫入
- **WHEN** PTY 在執行過程中產生 100 行輸出
- **THEN** raw.log 和 clean.log 各包含完整的 100 行內容（raw 含 ANSI，clean 不含）

### Requirement: strip-ansi 處理
clean log 寫入前，系統 SHALL 使用 strip-ansi 7.x 移除所有 ANSI escape sequences，包括：色彩碼、游標移動、清除指令、粗體/斜體等格式碼。

#### Scenario: 移除色彩碼
- **WHEN** PTY 輸出包含 `\x1b[31mError\x1b[0m: file not found`
- **THEN** clean.log 寫入 `Error: file not found`

#### Scenario: 移除游標控制碼
- **WHEN** PTY 輸出包含 progress bar 的游標移動指令
- **THEN** clean.log 寫入不含游標控制碼的純文字

### Requirement: Rerun 時 log 重置
Rerun 節點時，系統 SHALL 截斷（truncate）該節點的 raw.log 和 clean.log，從空檔案重新開始寫入。

#### Scenario: Rerun 清除舊 log
- **WHEN** 用戶 rerun node-abc，該節點之前已有 50KB 的 log
- **THEN** node-abc.raw.log 和 node-abc.clean.log 被截斷為空，重新開始寫入新輸出

### Requirement: Log 查詢支援分頁
GET /api/v1/runs/:runId/nodes/:nodeId/log endpoint SHALL 支援以下 query parameters：
- `type`: 'clean' 或 'raw'（預設 'clean'）
- `offset`: 起始字元位置（預設 0）
- `limit`: 讀取字元數（預設 10000）

回應 SHALL 包含 `content`（讀取到的字串）、`totalBytes`（檔案總大小）、`offset`（實際起始位置）。

#### Scenario: 讀取前 10000 字元
- **WHEN** GET /runs/:runId/nodes/:nodeId/log（無 query params）
- **THEN** 回應 content 為 clean.log 前 10000 字元，totalBytes 為檔案總大小

#### Scenario: 讀取指定範圍
- **WHEN** GET /runs/:runId/nodes/:nodeId/log?type=raw&offset=20000&limit=5000
- **THEN** 回應 content 為 raw.log 從第 20000 字元開始的 5000 字元

#### Scenario: Offset 超過檔案大小
- **WHEN** GET /runs/:runId/nodes/:nodeId/log?offset=999999，但 log 檔案只有 5000 bytes
- **THEN** 回應 content 為空字串，totalBytes 為 5000，offset 為 999999

### Requirement: Log stream 錯誤處理
若 log file stream 寫入失敗（磁碟空間不足、權限問題），系統 SHALL 記錄 error log 但不應中斷 PTY 行程的執行。log 寫入失敗 SHALL 不影響 Socket.IO 串流。

#### Scenario: 磁碟空間不足
- **WHEN** log 寫入時磁碟空間不足
- **THEN** 系統記錄 error log，PTY 行程繼續執行，Socket.IO 串流不受影響
