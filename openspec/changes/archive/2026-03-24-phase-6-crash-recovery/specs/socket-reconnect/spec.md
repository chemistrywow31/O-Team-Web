## ADDED Requirements

### Requirement: Socket.IO 自動重連
Client 端 Socket.IO SHALL 使用內建的 exponential backoff 自動重連機制。SHALL 使用 Socket.IO 預設重連設定（initialDelay: 1000ms, maxDelay: 5000ms, factor: 2）。

#### Scenario: Server 重啟後 client 自動重連
- **WHEN** server 重啟導致 Socket.IO 連線中斷
- **THEN** client SHALL 自動嘗試重新連線，使用 exponential backoff（1s → 2s → 4s → 5s cap）
- **AND** 重連成功後 client SHALL 重新 emit `join` 事件加入之前的 run room

#### Scenario: 多次重連失敗
- **WHEN** server 長時間無法連線
- **THEN** client SHALL 持續嘗試重連，重連間隔不超過 5 秒上限
- **AND** disconnection banner SHALL 持續顯示直到連線恢復

### Requirement: catchup:required 事件
Server SHALL 在 client 重連並 join run room 後，檢查該 run 中每個非 PENDING 節點的 log 檔案大小，並 emit `catchup:required` 事件。事件 payload SHALL 包含 `nodeId`（string）和 `logOffset`（number，單位為 bytes）。

#### Scenario: Client 重連後收到 catch-up 通知
- **WHEN** client 重連並 join 一個正在執行（或已暫停）的 run room
- **THEN** server SHALL emit `catchup:required` 事件，包含每個有 log 的節點的 `{ nodeId, logOffset }`
- **AND** client SHALL 使用此資訊補齊遺失的 PTY 輸出

#### Scenario: 無需 catch-up 的 run
- **WHEN** client join 一個所有節點都是 PENDING 的 run room
- **THEN** server SHALL 不 emit `catchup:required` 事件

### Requirement: REST log API offset 查詢
`GET /api/v1/runs/:runId/nodes/:nodeId/log` SHALL 支援 `offset` query parameter（number，單位為 bytes）。當提供 offset 時，SHALL 從 log 檔案的該位置開始讀取，僅返回 offset 之後的內容。

#### Scenario: Client 使用 offset 補齊遺失 log
- **WHEN** client 呼叫 `GET /api/v1/runs/:runId/nodes/:nodeId/log?type=raw&offset=1024`
- **THEN** server SHALL 從 `.raw.log` 檔案的 byte 1024 位置開始讀取
- **AND** 返回 offset 之後的所有內容

#### Scenario: Offset 超過檔案大小
- **WHEN** client 提供的 offset 大於或等於 log 檔案大小
- **THEN** server SHALL 返回空內容（content: ""），不報錯

#### Scenario: 未提供 offset 參數
- **WHEN** client 呼叫 log API 未提供 offset 參數
- **THEN** server SHALL 返回完整的 log 內容（從 byte 0 開始）

### Requirement: Client 端 log catch-up 邏輯
Client SHALL 在收到 `catchup:required` 事件後，對每個需要 catch-up 的節點呼叫 REST log API 並將取得的內容寫入對應的 xterm.js terminal。

#### Scenario: catch-up 內容寫入 terminal
- **WHEN** client 收到 `catchup:required` 且呼叫 REST API 取得遺失的 log 內容
- **THEN** client SHALL 使用 `terminal.write(content)` 將 catch-up 內容寫入對應節點的 xterm.js terminal
- **AND** 後續的 Socket.IO `pty:output` 事件 SHALL 繼續正常寫入 terminal

#### Scenario: Client 記錄 last received offset
- **WHEN** client 接收每一筆 `pty:output` Socket.IO 事件
- **THEN** client SHALL 累加已接收的 byte 數作為 lastReceivedOffset
- **AND** 在重連時 SHALL 使用此 offset 向 REST API 請求遺失的內容

### Requirement: 重連後狀態同步
Client SHALL 在重連後除了 catch-up log 外，也透過 REST API 重新取得 run 的最新狀態（run state、所有節點 states），確保 UI 反映最新狀態。

#### Scenario: 重連後 UI 狀態一致
- **WHEN** client 重連成功
- **THEN** client SHALL 呼叫 `GET /api/v1/runs/:runId` 取得最新 run 狀態
- **AND** 更新 Zustand runStore 中所有節點的狀態
- **AND** UI SHALL 反映恢復後的正確狀態（例如 RUNNING→ERROR、PAUSED）
