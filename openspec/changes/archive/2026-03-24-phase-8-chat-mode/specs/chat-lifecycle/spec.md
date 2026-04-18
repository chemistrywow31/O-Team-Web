## ADDED Requirements

### Requirement: Chat 啟動流程
Chat mode SHALL 在節點進入 PAUSED_FOR_REVIEW 時按以下順序啟動：(1) 生成 `.chat-context-{nodeId}.md` context 檔案，(2) spawn chatPty，(3) 透過 Socket.IO 通知前端 chat 已就緒。任一步驟失敗 SHALL 記錄錯誤但不影響節點的 PAUSED_FOR_REVIEW 狀態。

#### Scenario: 完整啟動流程
- **WHEN** 節點從 CHECKING 轉為 PAUSED_FOR_REVIEW
- **THEN** 系統依序生成 context 檔案、spawn chatPty、通知前端，整個流程在節點狀態轉換後自動執行

#### Scenario: context 生成失敗但 chatPty 仍 spawn
- **WHEN** clean.log 檔案讀取失敗（磁碟錯誤）
- **THEN** 系統記錄警告 log，以空白 log 段落生成 context 檔案，繼續 spawn chatPty

#### Scenario: chatPty spawn 失敗
- **WHEN** CLI 工具不存在導致 chatPty spawn 失敗
- **THEN** 系統記錄錯誤 log，節點保持 PAUSED_FOR_REVIEW，用戶仍可使用 Approve/Rerun 但無法 chat

### Requirement: Chat 終止條件
Chat mode SHALL 在以下條件下終止 chatPty：(1) 用戶 approve 節點（POST /approve 或 `/approve` 訊息），(2) 用戶 rerun 節點（POST /rerun），(3) 用戶 cancel 整個 Run（POST /cancel），(4) chatPty process 自行退出。系統 SHALL 使用 SIGTERM 終止 chatPty；若 chatPty 在 5 秒內未退出，SHALL 使用 SIGKILL 強制終止。

#### Scenario: approve 觸發 chat 終止
- **WHEN** 用戶 approve PAUSED_FOR_REVIEW 節點
- **THEN** 系統先終止 chatPty（SIGTERM），再將節點狀態轉為 COMPLETE，啟動下一節點

#### Scenario: rerun 觸發 chat 終止
- **WHEN** 用戶 rerun PAUSED_FOR_REVIEW 節點
- **THEN** 系統先終止 chatPty，再重新 spawn 主 PTY 執行該節點

#### Scenario: cancel Run 觸發 chat 終止
- **WHEN** 用戶 cancel 整個 Run，當前有節點在 PAUSED_FOR_REVIEW 且 chatPty 運行中
- **THEN** 系統終止 chatPty，將節點狀態標記為 SKIPPED

#### Scenario: chatPty 自行退出
- **WHEN** chatPty process 因 CLI 工具結束而自行退出
- **THEN** 系統清理 chatPty 資源，節點保持 PAUSED_FOR_REVIEW，用戶仍可 approve 或 rerun

#### Scenario: chatPty SIGTERM 超時後 SIGKILL
- **WHEN** chatPty 收到 SIGTERM 但 5 秒內未退出
- **THEN** 系統發送 SIGKILL 強制終止，使用 tree-kill 確保子行程一併清理

### Requirement: Chat 結束後清理暫存檔
系統 SHALL 在 chat 終止後刪除 workspace 目錄中的 `.chat-context-{nodeId}.md` 暫存檔。清理 SHALL 在 chatPty 終止後執行。清理失敗 SHALL 記錄警告 log 但不影響後續流程。系統 SHALL 使用 try/finally 確保清理邏輯在任何終止路徑下都會執行。

#### Scenario: approve 後清理暫存檔
- **WHEN** 用戶 approve 節點，chatPty 終止
- **THEN** 系統刪除 `{workspace}/.chat-context-{nodeId}.md` 檔案

#### Scenario: rerun 後清理暫存檔
- **WHEN** 用戶 rerun 節點，chatPty 終止
- **THEN** 系統刪除 `.chat-context-{nodeId}.md` 檔案

#### Scenario: chatPty 自行退出後清理
- **WHEN** chatPty process 自行退出
- **THEN** 系統仍然刪除 `.chat-context-{nodeId}.md` 暫存檔

#### Scenario: 清理失敗不阻塞流程
- **WHEN** `.chat-context-{nodeId}.md` 檔案刪除失敗（已不存在或權限不足）
- **THEN** 系統記錄警告 log，後續流程（approve/rerun）正常繼續

### Requirement: Crash recovery 時 chatPty 不恢復
Server crash 後重啟時，系統 SHALL NOT 嘗試恢復 chatPty session。PAUSED_FOR_REVIEW 節點 SHALL 保持其狀態不變。用戶重連後 SHALL 可重新觸發 chat（spawn 新 chatPty）或直接 approve/rerun。

#### Scenario: Server 重啟後 PAUSED_FOR_REVIEW 節點
- **WHEN** Server crash 前有節點在 PAUSED_FOR_REVIEW 且 chatPty 運行中，Server 重啟
- **THEN** 節點狀態保持 PAUSED_FOR_REVIEW，chatPty 不存在，用戶可選擇開啟新 chat 或直接 approve/rerun

#### Scenario: Server 重啟後殘留暫存檔
- **WHEN** Server crash 前 `.chat-context-{nodeId}.md` 已生成但未清理
- **THEN** 暫存檔保留在 workspace 中（下次開啟 chat 時會覆蓋，或用戶手動清理）
