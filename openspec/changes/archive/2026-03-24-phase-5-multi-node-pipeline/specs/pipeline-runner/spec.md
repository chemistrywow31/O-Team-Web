## ADDED Requirements

### Requirement: 多節點線性依序執行
WorkflowRunner SHALL 依照 RunNode 陣列的順序（由 edges 拓撲排序決定）依序執行節點。同一時間 SHALL 最多只有 1 個節點處於 RUNNING 狀態。

#### Scenario: 三節點 Pipeline 依序執行
- **WHEN** 啟動包含 3 個節點（A→B→C）的 Run，模式為 Full-Auto
- **THEN** 系統先執行 A，A COMPLETE 後執行 B，B COMPLETE 後執行 C

#### Scenario: 同時間只有一個節點在執行
- **WHEN** Pipeline 有 5 個節點，node-B 正在 RUNNING
- **THEN** node-A 為 COMPLETE，node-C/D/E 為 PENDING，沒有其他節點為 RUNNING

### Requirement: autoProceed 自動串接
當節點以 exit code 0 完成且 `autoProceed=true` 時，WorkflowRunner SHALL 自動啟動下一個 PENDING 節點的執行，無需用戶介入。

#### Scenario: Full-Auto 模式下自動執行下一節點
- **WHEN** node-A 以 exit code 0 完成，autoProceed=true，下一個節點為 node-B
- **THEN** WorkflowRunner 自動將 node-B 從 PENDING 轉為 RUNNING 並 spawn PTY

#### Scenario: 最後一個節點完成時 Run 結束
- **WHEN** Pipeline 最後一個節點以 exit code 0 完成，autoProceed=true
- **THEN** Run 整體狀態從 RUNNING 轉為 COMPLETE，觸發 run:complete 事件

### Requirement: PAUSED_FOR_REVIEW 暫停 Pipeline
當節點進入 PAUSED_FOR_REVIEW 狀態時，WorkflowRunner SHALL 暫停 Pipeline 執行。Run 整體狀態 SHALL 轉為 PAUSED。Pipeline SHALL 等待用戶 approve 或 rerun 後才繼續。

#### Scenario: Step-by-Step 模式下 Pipeline 暫停
- **WHEN** node-A 以 exit code 0 完成，autoProceed=false
- **THEN** node-A 狀態為 PAUSED_FOR_REVIEW，Run 狀態為 PAUSED，node-B 仍為 PENDING

### Requirement: ERROR 暫停 Pipeline
當節點進入 ERROR 狀態時，WorkflowRunner SHALL 暫停 Pipeline 執行。Run 整體狀態 SHALL 轉為 PAUSED。Pipeline SHALL 等待用戶 rerun 或 cancel。

#### Scenario: 節點失敗暫停 Pipeline
- **WHEN** node-B 以 exit code 1 結束
- **THEN** node-B 狀態為 ERROR，Run 狀態為 PAUSED，後續節點仍為 PENDING

### Requirement: Approve 後自動繼續
用戶 approve 一個 PAUSED_FOR_REVIEW 節點後，WorkflowRunner SHALL 將該節點轉為 COMPLETE，然後自動啟動下一個 PENDING 節點。Run 整體狀態 SHALL 轉為 RUNNING。

#### Scenario: Approve 後繼續執行下一節點
- **WHEN** 用戶 approve node-A（PAUSED_FOR_REVIEW），下一節點為 node-B（PENDING）
- **THEN** node-A 轉為 COMPLETE，Run 狀態轉為 RUNNING，node-B 開始執行

#### Scenario: Approve 最後一個節點時 Run 完成
- **WHEN** 用戶 approve Pipeline 最後一個節點
- **THEN** 該節點轉為 COMPLETE，Run 整體狀態轉為 COMPLETE

### Requirement: Rerun 後重設下游節點
用戶 rerun 某節點時，WorkflowRunner SHALL 將該節點之後的所有節點（downstream）重設為 PENDING 狀態。被 rerun 的節點 SHALL 重新開始執行。Run 整體狀態 SHALL 轉為 RUNNING。

#### Scenario: Rerun 中間節點重設後續
- **WHEN** Pipeline 有 A(COMPLETE)→B(ERROR)→C(PENDING)→D(PENDING)，用戶 rerun node-B
- **THEN** node-B 轉為 RUNNING，node-C 和 node-D 保持 PENDING，Run 狀態轉為 RUNNING

#### Scenario: Rerun COMPLETE 節點重設後續
- **WHEN** Pipeline 有 A(COMPLETE)→B(COMPLETE)→C(COMPLETE)，Run 為 COMPLETE，用戶 rerun node-B
- **THEN** node-B 轉為 RUNNING，node-C 重設為 PENDING，Run 狀態轉為 RUNNING

### Requirement: Run 整體狀態同步
Run 的整體狀態（RunState）SHALL 與節點狀態保持同步：
- 任何節點為 RUNNING → Run 為 RUNNING
- 任何節點為 PAUSED_FOR_REVIEW 或 ERROR 且無節點為 RUNNING → Run 為 PAUSED
- 所有節點為 COMPLETE 或 SKIPPED → Run 為 COMPLETE 或 CANCELLED
- Cancel 操作 → Run 為 CANCELLED

#### Scenario: 所有節點完成時 Run 完成
- **WHEN** Pipeline 所有節點狀態為 COMPLETE
- **THEN** Run 整體狀態為 COMPLETE，finishedAt 被設定

### Requirement: run:complete 最終事件
Run 到達最終狀態（COMPLETE、ERROR、CANCELLED）時，WorkflowRunner SHALL 透過 Socket.IO 向 `run:{runId}` room emit `run:complete` 事件。事件 payload SHALL 包含 `{ event: 'run:complete', runId: string, state: RunState, finishedAt: Date }`。

#### Scenario: Pipeline 全部完成時推播 run:complete
- **WHEN** Pipeline 最後一個節點完成，Run 狀態轉為 COMPLETE
- **THEN** Socket.IO 向 run room emit `run:complete` 事件，state 為 'COMPLETE'

#### Scenario: Cancel 後推播 run:complete
- **WHEN** Run 被 cancel
- **THEN** Socket.IO 向 run room emit `run:complete` 事件，state 為 'CANCELLED'
