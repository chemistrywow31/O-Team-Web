## ADDED Requirements

### Requirement: recoverRuns 啟動時恢復函式
Server SHALL 在啟動時（MongoDB 連線成功後、Express listen 之前）執行 `recoverRuns()` 函式。此函式 SHALL 查詢所有 state 為 `RUNNING` 或 `PAUSED` 的 Run documents。

#### Scenario: Server 啟動時掃描 active runs
- **WHEN** server 啟動且 MongoDB 連線成功
- **THEN** recoverRuns() SHALL 查詢 `Run.find({ state: { $in: ['RUNNING', 'PAUSED'] } })`，並對每個 run 執行恢復邏輯

#### Scenario: 無 active runs 時正常啟動
- **WHEN** server 啟動且無任何 RUNNING 或 PAUSED 的 runs
- **THEN** recoverRuns() SHALL 正常完成，不修改任何資料，server 繼續啟動流程

### Requirement: RUNNING 節點標記為 ERROR
對於每個包含 state 為 `RUNNING` 的節點的 Run，recoverRuns() SHALL 將該節點狀態更新為 `ERROR`（附帶訊息 "Server restarted during execution"），並將 Run 狀態更新為 `PAUSED`。

#### Scenario: Crash 期間有 RUNNING 節點
- **WHEN** server 重啟且發現一個 Run 的某節點 state 為 RUNNING
- **THEN** 該節點 state SHALL 被更新為 ERROR
- **AND** 該 Run 的 state SHALL 被更新為 PAUSED
- **AND** server SHALL 透過 Socket.IO emit `run:node:state` 事件通知該節點狀態變更為 ERROR

#### Scenario: RUNNING 節點的 error message
- **WHEN** RUNNING 節點被標記為 ERROR
- **THEN** 節點的 error 欄位 SHALL 包含 "Server restarted during execution" 訊息

### Requirement: PAUSED_FOR_REVIEW 節點保持狀態
recoverRuns() SHALL 不修改 state 為 `PAUSED_FOR_REVIEW` 的節點。若一個 Run 只包含 PAUSED_FOR_REVIEW 節點（無 RUNNING 節點），recoverRuns() SHALL 重新 emit 該節點的狀態事件，讓重連的 client 能收到最新狀態。

#### Scenario: PAUSED_FOR_REVIEW 節點在 crash 後保持不變
- **WHEN** server 重啟且發現一個 Run 的某節點 state 為 PAUSED_FOR_REVIEW（無 RUNNING 節點）
- **THEN** 該節點 state SHALL 保持為 PAUSED_FOR_REVIEW
- **AND** server SHALL 透過 Socket.IO emit `run:node:state` 事件通知該節點狀態

#### Scenario: 同時有 RUNNING 和 PAUSED_FOR_REVIEW 節點
- **WHEN** server 重啟且發現一個 Run 同時有 RUNNING 和 PAUSED_FOR_REVIEW 節點
- **THEN** RUNNING 節點 SHALL 被標記為 ERROR
- **AND** PAUSED_FOR_REVIEW 節點 SHALL 保持原狀態
- **AND** Run 的 state SHALL 被設為 PAUSED

### Requirement: chatPty session 不可恢復
recoverRuns() SHALL 不嘗試恢復任何 chatPty session。PTY session 隨 server process 結束而消失，無法跨 server restart 恢復。

#### Scenario: crash 後 chatPty 不可用
- **WHEN** server 重啟且之前有活躍的 chatPty session
- **THEN** 該 chatPty session SHALL 被視為已結束
- **AND** 用戶可透過 UI 重新開啟 chat 或執行 /approve、/rerun 操作

### Requirement: recoverRuns 執行順序保證
recoverRuns() SHALL 在 server 開始接受 HTTP 請求之前完成所有恢復操作。Server 啟動順序 SHALL 為：MongoDB connect → recoverRuns() → Express listen。

#### Scenario: 恢復完成前不接受請求
- **WHEN** recoverRuns() 正在執行中
- **THEN** server SHALL 尚未呼叫 Express listen()，不會有 client 請求到達

### Requirement: Recovery 日誌記錄
recoverRuns() SHALL 使用 winston 記錄恢復操作的詳細資訊，包括：恢復的 run 數量、每個被修改的節點 ID 與狀態變更、恢復完成時間。

#### Scenario: Recovery 操作被記錄
- **WHEN** recoverRuns() 恢復了 2 個 runs
- **THEN** winston SHALL 記錄 info 等級訊息，包含恢復的 runs 數量與每個被修改的節點資訊
