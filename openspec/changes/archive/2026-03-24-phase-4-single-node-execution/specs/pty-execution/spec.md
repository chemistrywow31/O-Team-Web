## ADDED Requirements

### Requirement: PTYManager node-pty spawn
PTYManager SHALL 使用 node-pty 1.x spawn CLI 行程。spawn 參數 SHALL 為：shell 為系統預設 shell（`/bin/bash` 或 `/bin/zsh`），以 `-c command` 方式執行節點的 command 字串。Terminal 類型 SHALL 為 `xterm-256color`，cols 為 220，rows 為 50。cwd SHALL 為 `workspaceRoot + node.workingDir`。

#### Scenario: 成功 spawn CLI 行程
- **WHEN** PTYManager 收到啟動指令，節點 command 為 `echo "hello"`
- **THEN** node-pty 以 `shell -c 'echo "hello"'` 方式 spawn 行程，行程在指定的 cwd 目錄中執行

#### Scenario: spawn 使用正確的 terminal 設定
- **WHEN** PTYManager spawn 任何行程
- **THEN** PTY 設定為 xterm-256color term type、220 columns、50 rows

### Requirement: PTY 環境變數
spawn 的行程 SHALL 繼承 `process.env`，並合併以下額外變數：節點設定中的 `envOverrides`、`ANTHROPIC_API_KEY`（從伺服器環境取得）、`FORCE_COLOR=1`（強制 CLI 工具輸出 ANSI 色彩）。

#### Scenario: 環境變數正確傳遞
- **WHEN** 節點設定 envOverrides 為 `{ "MY_VAR": "123" }`
- **THEN** spawn 的行程環境包含 MY_VAR=123、ANTHROPIC_API_KEY=（伺服器設定值）、FORCE_COLOR=1，以及所有 process.env 變數

### Requirement: 80ms batch flush 串流
PTYManager SHALL 以 80ms 間隔批次（batch）flush PTY stdout 輸出。在 80ms 視窗內累積的所有 stdout 資料 SHALL 合併為單一 buffer，一次性透過 callback 發送。batch timer SHALL 在收到第一筆資料時啟動，80ms 後觸發 flush。

#### Scenario: 短時間內多筆輸出合併為一批
- **WHEN** PTY 在 80ms 內產生 5 筆 stdout 資料
- **THEN** PTYManager 將 5 筆資料合併為 1 筆 batch，透過 callback 一次性發送

#### Scenario: 長時間無輸出不觸發空 flush
- **WHEN** PTY 超過 80ms 未產生任何 stdout
- **THEN** PTYManager 不發送任何 batch（不發送空 buffer）

### Requirement: 雙軌 log 寫入
PTYManager SHALL 同時寫入兩個 log 檔案：`.raw.log` 保留原始 PTY 輸出（含 ANSI escape codes），`.clean.log` 經由 strip-ansi 處理後的純文字輸出。兩個檔案 SHALL 以 append 模式寫入（fs.WriteStream）。

#### Scenario: raw log 保留 ANSI codes
- **WHEN** PTY 輸出包含 ANSI 色彩碼（例如 `\x1b[32mOK\x1b[0m`）
- **THEN** .raw.log 檔案包含完整的 ANSI escape sequences

#### Scenario: clean log 移除 ANSI codes
- **WHEN** PTY 輸出包含 ANSI 色彩碼（例如 `\x1b[32mOK\x1b[0m`）
- **THEN** .clean.log 檔案只包含純文字 `OK`

### Requirement: PTY exit 處理
PTYManager SHALL 監聽 PTY 行程的 exit 事件，取得 exit code，並透過 callback 通知 WorkflowRunner。exit 事件觸發後，PTYManager SHALL 清理所有資源（flush 剩餘 buffer、關閉 log file streams、清除 batch timer）。

#### Scenario: 行程正常結束
- **WHEN** PTY 行程以 exit code 0 結束
- **THEN** PTYManager flush 剩餘 buffer、關閉 log streams、透過 callback 回報 exit code 0

#### Scenario: 行程異常結束
- **WHEN** PTY 行程以 exit code 1 結束
- **THEN** PTYManager flush 剩餘 buffer、關閉 log streams、透過 callback 回報 exit code 1

### Requirement: PTY 資源清理
PTYManager SHALL 在行程結束時完整清理所有資源：停止 batch flush timer（clearInterval/clearTimeout）、flush 剩餘未發送的 buffer、關閉 raw 和 clean log 的 WriteStream、釋放 node-pty 行程引用。

#### Scenario: 資源完整清理
- **WHEN** PTY 行程以任何方式結束（正常 exit 或被 kill）
- **THEN** 所有 timer 被清除、所有 WriteStream 被關閉、無 memory leak
