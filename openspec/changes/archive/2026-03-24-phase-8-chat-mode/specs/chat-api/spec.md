## ADDED Requirements

### Requirement: POST /runs/:runId/nodes/:nodeId/chat endpoint
系統 SHALL 提供 `POST /api/v1/runs/:runId/nodes/:nodeId/chat` endpoint。Request body SHALL 為 `{ message: string }`。成功時 SHALL 回傳 200 `{ sent: true }`。系統 SHALL 將 message 寫入該節點的 chatPty stdin。

#### Scenario: 成功送出 chat 訊息
- **WHEN** 用戶對 PAUSED_FOR_REVIEW 狀態的節點 POST `{ message: "Check the output format" }`
- **THEN** 系統將訊息寫入 chatPty，回傳 200 `{ sent: true }`

#### Scenario: 節點不在 PAUSED_FOR_REVIEW 狀態
- **WHEN** 用戶對 RUNNING 或 COMPLETE 狀態的節點 POST chat 訊息
- **THEN** 系統回傳 400 `{ error: "NODE_NOT_PAUSED", message: "Node is not in PAUSED_FOR_REVIEW state" }`

#### Scenario: Run 不存在
- **WHEN** 用戶 POST chat 訊息至不存在的 runId
- **THEN** 系統回傳 404 `{ error: "RUN_NOT_FOUND", message: "Run not found" }`

#### Scenario: Node 不存在
- **WHEN** 用戶 POST chat 訊息至不存在的 nodeId
- **THEN** 系統回傳 404 `{ error: "NODE_NOT_FOUND", message: "Node not found in this run" }`

### Requirement: Chat 訊息輸入驗證
系統 SHALL 驗證 chat 訊息：message 欄位 SHALL 為非空字串，最大長度 SHALL 為 10000 字元。不符合驗證規則時 SHALL 回傳 400 錯誤。

#### Scenario: 空訊息被拒絕
- **WHEN** 用戶 POST `{ message: "" }`
- **THEN** 系統回傳 400 `{ error: "VALIDATION_ERROR", message: "Message must not be empty" }`

#### Scenario: 訊息超過長度限制
- **WHEN** 用戶 POST 一個超過 10000 字元的 message
- **THEN** 系統回傳 400 `{ error: "VALIDATION_ERROR", message: "Message must not exceed 10000 characters" }`

#### Scenario: 缺少 message 欄位
- **WHEN** 用戶 POST `{}` 或 `{ msg: "hello" }`（欄位名稱錯誤）
- **THEN** 系統回傳 400 `{ error: "VALIDATION_ERROR", message: "Message is required" }`

### Requirement: `/approve` 特殊訊息處理
當 chat 訊息內容為 `/approve` 時，系統 SHALL 視為等同呼叫 `POST /runs/:runId/nodes/:nodeId/approve` endpoint。系統 SHALL 呼叫 approveNode() 觸發節點狀態轉為 COMPLETE，並終止 chatPty。系統 SHALL NOT 將 `/approve` 訊息寫入 chatPty stdin。

#### Scenario: `/approve` 觸發 approve 動作
- **WHEN** 用戶 POST `{ message: "/approve" }`
- **THEN** 系統呼叫 approveNode()，節點狀態轉為 COMPLETE，chatPty 被終止，回傳 200 `{ sent: true }`

#### Scenario: `/approve` 大小寫敏感
- **WHEN** 用戶 POST `{ message: "/Approve" }` 或 `{ message: "/APPROVE" }`
- **THEN** 系統將訊息視為一般 chat 訊息寫入 chatPty（僅小寫 `/approve` 觸發 approve）

#### Scenario: `/approve` 前後有空白
- **WHEN** 用戶 POST `{ message: "  /approve  " }`
- **THEN** 系統 trim 後比對，觸發 approve 動作

### Requirement: Chat 不存在時的 API 行為
當 chatPty 尚未 spawn 或已終止時，POST /chat SHALL 回傳 400 錯誤碼 `CHAT_NOT_ACTIVE`。

#### Scenario: chatPty 尚未 spawn
- **WHEN** 節點剛進入 PAUSED_FOR_REVIEW，chatPty spawn 尚未完成，用戶立即 POST chat 訊息
- **THEN** 系統回傳 400 `{ error: "CHAT_NOT_ACTIVE", message: "No active chat session for this node" }`

#### Scenario: chatPty 已因 approve 而終止
- **WHEN** 用戶已 approve 節點，chatPty 已終止，再次 POST chat 訊息
- **THEN** 系統回傳 400 `{ error: "CHAT_NOT_ACTIVE", message: "No active chat session for this node" }`
