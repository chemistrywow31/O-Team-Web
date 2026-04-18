## ADDED Requirements

### Requirement: 每節點 Timeout 計時
WorkflowRunner SHALL 在節點開始執行（RUNNING）時啟動 timeout 計時器。計時時長為該節點的 `timeoutSeconds` 設定。若 timeoutSeconds 為 0 或未設定，SHALL 不啟用 timeout（無限等待）。

#### Scenario: Timeout 計時器啟動
- **WHEN** 節點開始執行，timeoutSeconds 為 300（5 分鐘）
- **THEN** 系統啟動 300 秒的計時器

#### Scenario: 節點在 timeout 前完成
- **WHEN** 節點在 timeoutSeconds 到期前以 exit code 0 結束
- **THEN** timeout 計時器被取消，不觸發任何終止行為

#### Scenario: 不設 timeout 的節點
- **WHEN** 節點 timeoutSeconds 為 0
- **THEN** 系統不啟動 timeout 計時器，節點可執行任意時長

### Requirement: SIGTERM 兩段終止
Timeout 到期時，系統 SHALL 執行兩段式終止流程：
1. 第一段：透過 tree-kill 向行程 tree 發送 SIGTERM
2. 等待 5 秒寬限期
3. 第二段：若行程仍在，透過 tree-kill 向行程 tree 發送 SIGKILL

#### Scenario: 行程在 SIGTERM 後自行結束
- **WHEN** timeout 到期，系統發送 SIGTERM，行程在 3 秒內自行結束
- **THEN** SIGKILL 計時器被取消，不發送 SIGKILL。節點狀態轉為 ERROR，errorMessage 說明 timeout

#### Scenario: 行程忽略 SIGTERM
- **WHEN** timeout 到期，系統發送 SIGTERM，5 秒後行程仍在
- **THEN** 系統發送 SIGKILL 強制終止行程。節點狀態轉為 ERROR，errorMessage 說明 timeout + forced kill

### Requirement: Cancel 觸發行程終止
用戶 cancel Run 時，系統 SHALL 對當前 RUNNING 的節點執行與 timeout 相同的兩段式終止流程（SIGTERM → 5s → SIGKILL）。

#### Scenario: Cancel 終止當前行程
- **WHEN** 用戶 cancel Run，node-B 正在 RUNNING
- **THEN** node-B 的 PTY 行程收到 SIGTERM，5 秒後若仍在則 SIGKILL

### Requirement: tree-kill 遞迴終止 process tree
系統 SHALL 使用 tree-kill 1.x 進行行程終止，確保目標行程及其所有子行程（child processes）都被終止。SIGTERM 和 SIGKILL 都 SHALL 使用 tree-kill 而非直接 process.kill()。

#### Scenario: 子行程也被終止
- **WHEN** PTY 行程 spawn 了多個子行程（例如 npm script → node → child processes），timeout 或 cancel 觸發終止
- **THEN** tree-kill 遞迴查找並終止整棵 process tree，不留下 orphan 子行程

#### Scenario: tree-kill 失敗處理
- **WHEN** tree-kill 執行失敗（例如行程已不存在）
- **THEN** 系統記錄 warning log 但不視為致命錯誤，繼續後續狀態更新

### Requirement: 終止後清理
行程被 kill（timeout 或 cancel）後，系統 SHALL 執行完整清理：flush PTY 剩餘 buffer、關閉 log file streams、清除所有 timers（batch flush timer、timeout timer、SIGKILL grace timer）。

#### Scenario: 終止後資源完整清理
- **WHEN** 行程因 timeout 被 SIGKILL 終止
- **THEN** 所有 PTY 相關資源被清理，log 檔案正確關閉，無 memory leak 或 file descriptor leak

### Requirement: Timeout 與 approve/rerun 互斥
Timeout timer SHALL 在節點離開 RUNNING 狀態時被取消。若 timeout 和其他狀態轉換同時觸發，系統 SHALL 使用 MongoDB findOneAndUpdate 帶狀態條件確保只有一個轉換成功。

#### Scenario: 行程結束與 timeout 近乎同時
- **WHEN** CLI 行程在 timeout 前 10ms 結束，timeout timer 也觸發
- **THEN** 只有一個狀態轉換被應用（先到先得），不會出現重複處理或不一致狀態
