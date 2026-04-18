## ADDED Requirements

### Requirement: 完整節點狀態定義
系統 SHALL 支援以下 7 種 NodeState：`PENDING`（等待執行）、`RUNNING`（執行中）、`CHECKING`（CLI 結束，判斷最終狀態中）、`PAUSED_FOR_REVIEW`（等待人工審核）、`COMPLETE`（執行完成）、`ERROR`（執行失敗）、`SKIPPED`（被 cancel 跳過）。

#### Scenario: NodeState 型別完整性
- **WHEN** TypeScript 編譯器檢查 NodeState 型別
- **THEN** 只允許上述 7 種字串值，賦予其他值會產生編譯錯誤

### Requirement: PENDING → RUNNING 轉換
Runner 啟動節點時，系統 SHALL 將節點狀態從 PENDING 轉為 RUNNING。此轉換 SHALL 記錄 `startedAt` 時間戳，並透過 Socket.IO 推播 `run:node:state` 事件。

#### Scenario: 節點開始執行
- **WHEN** Runner 呼叫 startNode 啟動某節點
- **THEN** 該節點 state 從 PENDING 變為 RUNNING，startedAt 被設定為當前時間

#### Scenario: 非 PENDING 狀態不可直接開始（除 rerun）
- **WHEN** 嘗試對 state 為 COMPLETE 的節點執行 startNode
- **THEN** 操作被拒絕（rerun 有獨立的轉換路徑）

### Requirement: RUNNING → CHECKING 轉換
CLI 行程 exit 後，系統 SHALL 將節點狀態從 RUNNING 轉為 CHECKING。CHECKING 為瞬態——系統 SHALL 立即根據 exit code 和 autoProceed 設定決定最終狀態。

#### Scenario: CLI 行程結束進入 CHECKING
- **WHEN** PTY 行程以任何 exit code 結束
- **THEN** 節點狀態先轉為 CHECKING，然後立即轉為最終狀態

### Requirement: CHECKING → COMPLETE 轉換（autoProceed=true）
當 exit code 為 0 且 `autoProceed=true` 時，系統 SHALL 將節點從 CHECKING 轉為 COMPLETE。此轉換 SHALL 記錄 `finishedAt` 時間戳和 `log.exitCode`。

#### Scenario: 自動完成
- **WHEN** CLI 行程以 exit code 0 結束，且節點 autoProceed 為 true
- **THEN** 節點狀態最終為 COMPLETE，finishedAt 被設定，log.exitCode 為 0

### Requirement: CHECKING → PAUSED_FOR_REVIEW 轉換（autoProceed=false）
當 exit code 為 0 且 `autoProceed=false` 時，系統 SHALL 將節點從 CHECKING 轉為 PAUSED_FOR_REVIEW。Run 整體狀態 SHALL 同步轉為 PAUSED。

#### Scenario: 暫停等待審核
- **WHEN** CLI 行程以 exit code 0 結束，且節點 autoProceed 為 false
- **THEN** 節點狀態最終為 PAUSED_FOR_REVIEW，Run 狀態為 PAUSED

### Requirement: CHECKING → ERROR 轉換（exit code ≠ 0）
當 exit code 不為 0 時，系統 SHALL 將節點從 CHECKING 轉為 ERROR，無論 autoProceed 設定為何。系統 SHALL 記錄 `errorMessage`（包含 exit code）。Run 整體狀態 SHALL 同步轉為 PAUSED。

#### Scenario: 執行失敗
- **WHEN** CLI 行程以 exit code 1 結束
- **THEN** 節點狀態為 ERROR，errorMessage 包含 exit code 資訊，Run 狀態為 PAUSED

### Requirement: RUNNING → ERROR 轉換（timeout）
當節點執行超過 timeoutSeconds 時，系統 SHALL 將節點從 RUNNING 轉為 ERROR。errorMessage SHALL 包含 timeout 資訊。

#### Scenario: 執行超時
- **WHEN** 節點 timeoutSeconds 為 60，CLI 行程執行超過 60 秒
- **THEN** 節點狀態轉為 ERROR，errorMessage 說明因 timeout 被終止

### Requirement: PAUSED_FOR_REVIEW → COMPLETE 轉換（approve）
用戶 approve 後，系統 SHALL 將節點從 PAUSED_FOR_REVIEW 轉為 COMPLETE。此轉換 SHALL 記錄 `approvedBy` 和 `approvedAt`。

#### Scenario: 用戶審核通過
- **WHEN** 用戶對 PAUSED_FOR_REVIEW 狀態的節點執行 approve
- **THEN** 節點狀態轉為 COMPLETE，approvedBy 和 approvedAt 被設定

### Requirement: PAUSED_FOR_REVIEW → RUNNING 轉換（rerun）
用戶 rerun 後，系統 SHALL 將節點從 PAUSED_FOR_REVIEW 轉為 RUNNING，重新執行該節點。

#### Scenario: 用戶重新執行審核中節點
- **WHEN** 用戶對 PAUSED_FOR_REVIEW 狀態的節點執行 rerun
- **THEN** 節點狀態轉為 RUNNING，PTY 重新 spawn 執行

### Requirement: ERROR → RUNNING 轉換（rerun）
用戶 rerun 後，系統 SHALL 將節點從 ERROR 轉為 RUNNING，重新執行該節點。

#### Scenario: 用戶重新執行失敗節點
- **WHEN** 用戶對 ERROR 狀態的節點執行 rerun
- **THEN** 節點狀態轉為 RUNNING，PTY 重新 spawn 執行

### Requirement: Any → SKIPPED 轉換（cancel 中的 PENDING 節點）
Cancel Run 時，所有 PENDING 狀態的節點 SHALL 轉為 SKIPPED。

#### Scenario: Cancel 跳過未執行節點
- **WHEN** Run 被 cancel，Pipeline 中有 3 個 PENDING 節點
- **THEN** 3 個節點狀態全部轉為 SKIPPED

### Requirement: 非法狀態轉換拒絕
系統 SHALL 拒絕所有未定義的狀態轉換，並回傳適當的錯誤訊息。

#### Scenario: 嘗試 approve 非 PAUSED_FOR_REVIEW 節點
- **WHEN** 用戶對 RUNNING 狀態的節點執行 approve
- **THEN** 系統回傳錯誤 NODE_NOT_PAUSED

#### Scenario: 嘗試 rerun PENDING 節點
- **WHEN** 用戶對 PENDING 狀態的節點執行 rerun
- **THEN** 系統回傳錯誤 INVALID_NODE_STATE
