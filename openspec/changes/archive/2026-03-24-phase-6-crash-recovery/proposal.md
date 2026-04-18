## Why

O-Team 作為 AI 工作流調度平台，透過 node-pty 管理長時間運行的 CLI 行程。當 server 因任何原因重啟（crash、手動重啟、更新部署）時，所有 in-memory 的 PTY session 會遺失，RUNNING 和 PAUSED 狀態的 runs 會處於不一致狀態。同時，前端 Socket.IO 連線中斷後，用戶會遺失部分 PTY 輸出。Phase 6 實作 crash recovery 機制與 Socket.IO 重連補齊邏輯，確保系統在異常中斷後能安全恢復至可操作狀態，用戶不會遺失任何執行輸出。

## What Changes

- 實作 `recoverRuns()` 函式：server 啟動時掃描所有 RUNNING/PAUSED runs，將 RUNNING 節點標記為 ERROR，Run 狀態設為 PAUSED
- PAUSED_FOR_REVIEW 節點保持原狀態，重新 emit 狀態事件供重連 client 消費
- chatPty session 不可恢復（PTY 已隨 server crash 消失），用戶可在重連後重新操作
- Socket.IO 使用內建 exponential backoff 自動重連
- 重連後 server emit `catchup:required` 事件通知 client 需要補齊的 log offset
- Client 透過 REST API `GET /runs/:runId/nodes/:nodeId/log?type=raw&offset=N` 補齊遺失的 PTY 輸出
- 前端顯示全寬 disconnection banner，連線恢復後自動消失

## Capabilities

### New Capabilities

- `crash-recovery`: Server 重啟時恢復 RUNNING/PAUSED runs 至安全狀態（recoverRuns），含 RUNNING→ERROR 標記與 Run 狀態轉換
- `socket-reconnect`: Socket.IO 斷線重連與 log 補齊機制，含 `catchup:required` 事件與 REST log offset API
- `disconnection-ui`: 前端斷線提示 UI（全寬 banner），含自動重連狀態顯示與重連後自動消失

### Modified Capabilities

- `server-foundation`: server 啟動流程加入 recoverRuns() 步驟
- `shared-types`: 新增 `ReconnectCatchupEvent` 介面（已在 Phase 1 定義，此處確認使用）

## Impact

- **Code**: packages/server 新增 recovery 模組（約 2-3 個檔案），packages/client 新增 disconnection UI 元件與 reconnect 邏輯（約 3-4 個檔案）
- **Dependencies**: 無新增依賴（Socket.IO reconnect 為內建功能）
- **Database**: 啟動時更新 RUNNING runs 的狀態（寫操作）
- **API Surface**: 現有 log API 擴充 offset query parameter
- **Socket.IO Events**: 新增 `catchup:required` 事件
