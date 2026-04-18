## ADDED Requirements

### Requirement: Approve Node API
伺服器 SHALL 提供 `POST /api/v1/runs/:runId/nodes/:nodeId/approve` endpoint。此 endpoint SHALL 將 PAUSED_FOR_REVIEW 狀態的節點標記為 COMPLETE 並觸發下一節點執行。回應 200 狀態碼，body 為 `{ run: Run }`。

#### Scenario: 成功 approve 節點
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/approve，節點狀態為 PAUSED_FOR_REVIEW
- **THEN** 伺服器回應 200，節點狀態轉為 COMPLETE，approvedBy 和 approvedAt 被設定，下一節點開始執行

#### Scenario: 節點非 PAUSED_FOR_REVIEW 狀態
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/approve，節點狀態為 RUNNING
- **THEN** 伺服器回應 400，body 為 `{ error: 'NODE_NOT_PAUSED', message: '...' }`

#### Scenario: Run 不存在
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/approve，runId 不存在
- **THEN** 伺服器回應 404，body 為 `{ error: 'RUN_NOT_FOUND', message: '...' }`

#### Scenario: Node 不存在
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/approve，nodeId 在 Run 中不存在
- **THEN** 伺服器回應 404，body 為 `{ error: 'NODE_NOT_FOUND', message: '...' }`

### Requirement: Rerun Node API
伺服器 SHALL 提供 `POST /api/v1/runs/:runId/nodes/:nodeId/rerun` endpoint。此 endpoint SHALL 重新執行 ERROR 或 COMPLETE 狀態的節點，並將後續所有節點重設為 PENDING。回應 200 狀態碼，body 為 `{ run: Run }`。

#### Scenario: 成功 rerun ERROR 節點
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/rerun，節點狀態為 ERROR
- **THEN** 伺服器回應 200，節點狀態轉為 RUNNING，後續節點重設為 PENDING，Run 狀態為 RUNNING

#### Scenario: 成功 rerun COMPLETE 節點
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/rerun，節點狀態為 COMPLETE
- **THEN** 伺服器回應 200，節點狀態轉為 RUNNING，後續節點重設為 PENDING

#### Scenario: Rerun PAUSED_FOR_REVIEW 節點
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/rerun，節點狀態為 PAUSED_FOR_REVIEW
- **THEN** 伺服器回應 200，節點狀態轉為 RUNNING，重新 spawn PTY 行程

#### Scenario: 非法狀態 rerun
- **WHEN** 發送 POST /api/v1/runs/:runId/nodes/:nodeId/rerun，節點狀態為 PENDING
- **THEN** 伺服器回應 400，body 為 `{ error: 'INVALID_NODE_STATE', message: '...' }`

### Requirement: Cancel Run API
伺服器 SHALL 提供 `POST /api/v1/runs/:runId/cancel` endpoint。此 endpoint SHALL 終止當前執行中的節點（SIGTERM）、將所有 PENDING 節點標記為 SKIPPED、將 Run 狀態設為 CANCELLED。回應 200 狀態碼，body 為 `{ run: Run }`。

#### Scenario: 成功 cancel 執行中的 Run
- **WHEN** 發送 POST /api/v1/runs/:runId/cancel，Run 狀態為 RUNNING，node-B 為 RUNNING，node-C/D 為 PENDING
- **THEN** 伺服器回應 200，node-B 收到 SIGTERM 後轉為 ERROR，node-C/D 轉為 SKIPPED，Run 狀態為 CANCELLED

#### Scenario: Cancel PAUSED 的 Run
- **WHEN** 發送 POST /api/v1/runs/:runId/cancel，Run 狀態為 PAUSED
- **THEN** 伺服器回應 200，PAUSED_FOR_REVIEW/ERROR 節點保持原狀態，PENDING 節點轉為 SKIPPED，Run 狀態為 CANCELLED

#### Scenario: Cancel 已完成的 Run
- **WHEN** 發送 POST /api/v1/runs/:runId/cancel，Run 狀態為 COMPLETE
- **THEN** 伺服器回應 400，body 為 `{ error: 'RUN_NOT_ACTIVE', message: '...' }`

### Requirement: Log 查詢 API
伺服器 SHALL 提供 `GET /api/v1/runs/:runId/nodes/:nodeId/log` endpoint。支援 query parameters：`type`（'clean' | 'raw'，預設 'clean'）、`offset`（起始字元位置，預設 0）、`limit`（讀取字元數，預設 10000）。回應 200 狀態碼，body 為 `{ content: string, totalBytes: number, offset: number }`。

#### Scenario: 查詢 clean log
- **WHEN** 發送 GET /api/v1/runs/:runId/nodes/:nodeId/log?type=clean
- **THEN** 伺服器回應 200，content 為不含 ANSI codes 的純文字 log 內容

#### Scenario: 查詢 raw log
- **WHEN** 發送 GET /api/v1/runs/:runId/nodes/:nodeId/log?type=raw
- **THEN** 伺服器回應 200，content 為包含 ANSI codes 的原始 log 內容

#### Scenario: 分頁查詢
- **WHEN** 發送 GET /api/v1/runs/:runId/nodes/:nodeId/log?offset=5000&limit=5000
- **THEN** 伺服器回應 200，content 為從第 5000 字元開始的 5000 字元內容，totalBytes 為 log 檔案總大小

#### Scenario: Log 檔案不存在
- **WHEN** 發送 GET /api/v1/runs/:runId/nodes/:nodeId/log，但 log 檔案尚未建立（節點未執行）
- **THEN** 伺服器回應 200，content 為空字串，totalBytes 為 0

### Requirement: 前端 Approve 按鈕
前端 SHALL 在節點狀態為 PAUSED_FOR_REVIEW 時顯示 Approve 按鈕。點擊後 SHALL 呼叫 POST /runs/:runId/nodes/:nodeId/approve API。按鈕 SHALL 在 API 呼叫進行中顯示 loading 狀態。

#### Scenario: Approve 按鈕顯示時機
- **WHEN** 節點狀態為 PAUSED_FOR_REVIEW
- **THEN** ExecutionPanel 或節點 overlay 中顯示 Approve 按鈕

#### Scenario: 非 PAUSED_FOR_REVIEW 狀態不顯示 Approve
- **WHEN** 節點狀態為 RUNNING 或 COMPLETE
- **THEN** 不顯示 Approve 按鈕

### Requirement: 前端 Rerun 按鈕
前端 SHALL 在節點狀態為 ERROR 或 COMPLETE 時顯示 Rerun 按鈕。點擊後 SHALL 呼叫 POST /runs/:runId/nodes/:nodeId/rerun API。

#### Scenario: Rerun 按鈕在 ERROR 節點顯示
- **WHEN** 節點狀態為 ERROR
- **THEN** ExecutionPanel 或節點 overlay 中顯示 Rerun 按鈕

#### Scenario: Rerun 按鈕在 COMPLETE 節點顯示
- **WHEN** 節點狀態為 COMPLETE 且 Run 尚未結束
- **THEN** 顯示 Rerun 按鈕，允許用戶重新執行該節點

### Requirement: 前端 Cancel 按鈕
前端 SHALL 在 Run 狀態為 RUNNING 或 PAUSED 時顯示 Cancel 按鈕。點擊後 SHALL 呼叫 POST /runs/:runId/cancel API。Cancel 操作 SHALL 要求用戶確認（confirmation dialog）。

#### Scenario: Cancel 需要確認
- **WHEN** 用戶點擊 Cancel 按鈕
- **THEN** 顯示確認對話框，用戶確認後才呼叫 cancel API

#### Scenario: Run 完成後 Cancel 按鈕消失
- **WHEN** Run 狀態為 COMPLETE 或 CANCELLED
- **THEN** 不顯示 Cancel 按鈕
