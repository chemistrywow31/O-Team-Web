## Context

Phase 4 與 Phase 5 已實作完整的 Pipeline 執行引擎，包括 node-pty 行程管理、狀態機、dual-track logging、以及 human review 機制。然而，當 server 非預期重啟時，所有 in-memory 的 PTY session 會遺失，MongoDB 中的 run/node 狀態仍然停留在 RUNNING，造成資料不一致。

Socket.IO 連線在 server 重啟時會中斷，client 雖然能自動重連，但重連期間的 PTY 輸出會遺失。需要一個 catch-up 機制讓 client 在重連後補齊遺失的部分。

技術棧已確定：Express 4.x、Socket.IO 4.x（內建 exponential backoff）、Mongoose 8.x、node-pty 1.x。Run/Node log 已有 `.raw.log` 持久化檔案（Phase 5 dual-track logging）。

## Goals / Non-Goals

**Goals:**

- Server 重啟後自動恢復所有 RUNNING/PAUSED runs 至安全狀態
- RUNNING 節點標記為 ERROR，Run 狀態設為 PAUSED
- PAUSED_FOR_REVIEW 節點保持原狀態，可繼續人工審核操作
- Socket.IO 自動重連使用內建 exponential backoff
- 重連後 client 能完整補齊遺失的 PTY 輸出
- 前端提供清楚的斷線/重連狀態提示
- 所有恢復邏輯有對應的測試

**Non-Goals:**

- 不實作 PTY session 的 hot recovery（node-pty process 無法跨 server restart 保活）
- 不實作 chatPty session 恢復（Chat PTY 本質上是互動式 session，無法重建）
- 不實作 run 的自動重新執行（恢復後需用戶手動決定 rerun / approve / skip）
- 不實作 server cluster 或 HA 機制
- 不做跨 server 的 run 遷移

## Decisions

### D1: Recovery 策略 — 保守標記 + 人工決策

**選擇**: RUNNING 節點一律標記為 ERROR，Run 設為 PAUSED，由用戶決定後續操作
**替代方案**: 自動 rerun RUNNING 節點、嘗試恢復行程狀態
**理由**: server crash 時 CLI 行程已經中斷，其執行狀態不確定（可能已完成部分工作、可能寫了不完整的檔案）。自動 rerun 可能造成副作用（重複執行命令、覆蓋已有輸出）。保守策略讓用戶評估情況後手動決定 /rerun 或 /approve，符合 Human-in-the-Loop 核心設計原則。

### D2: Log catch-up 機制 — REST API offset 查詢

**選擇**: client 記錄 lastReceivedOffset，重連後透過 `GET /runs/:runId/nodes/:nodeId/log?offset=N` 取得遺失的部分
**替代方案**: server 端 replay Socket.IO 事件、使用 Redis Streams 緩衝、WebSocket binary 傳輸
**理由**: Phase 5 的 dual-track logging 已將所有 PTY 輸出持久化至 `.raw.log` 檔案。直接從檔案讀取 offset 之後的內容是最簡單且可靠的方案，無需額外基礎設施。REST API 比 Socket.IO 更適合一次性資料傳輸（大量 catch-up 資料不適合走 event stream）。

### D3: Disconnection UI — 全寬 top banner

**選擇**: 連線中斷時顯示固定於頂部的全寬 banner，文字為「連線中斷，重新連線中…」
**替代方案**: Toast 通知、modal dialog、狀態列圖示
**理由**: 全寬 banner 確保用戶不會錯過連線中斷的重要訊息。Toast 可能被忽略，modal 阻擋操作。banner 使用非侵入式設計——用戶仍可查看（但不應操作）目前頁面內容。重連成功後自動消失，無需用戶手動關閉。

### D4: recoverRuns 執行時機 — server 啟動 MongoDB 連線後、接受 HTTP 前

**選擇**: 在 MongoDB connect 之後、Express listen 之前執行 recoverRuns()
**替代方案**: Express listen 之後異步執行、定期輪詢檢查
**理由**: 確保第一個 HTTP 請求到達時，所有 run 狀態已經一致。如果在 listen 之後異步執行，可能有 race condition——client 讀取到尚未恢復的 RUNNING 狀態。Phase 1 已確立啟動順序為 MongoDB connect → init → listen，recovery 邏輯自然嵌入 init 步驟。

### D5: catchup:required 事件時機 — client join room 後 server 主動推送

**選擇**: client 重連後 emit `join` 加入 run room，server 檢查該 run 是否有需要 catch-up 的節點，主動 emit `catchup:required`
**替代方案**: client 主動請求 catch-up、server 在 reconnect 時無差別推送全部狀態
**理由**: server 知道每個節點的 log 長度，可以精確告知 client 需要從哪個 offset 開始補齊。client 不需要記錄每個節點的 offset 後再逐一請求——server 統一推送 catch-up 資訊更有效率。

## Risks / Trade-offs

- **Recovery 期間的資料競爭** → 如果 recovery 執行中有 client 請求 run 狀態，可能讀到中間狀態。Mitigation: recovery 在 listen 之前完成，不會有 client 請求。
- **大量 active runs 的 recovery 效能** → 如果 crash 時有大量 RUNNING runs，recovery 需要批量更新。Mitigation: v1 為線性串行執行，同一時間最多 1 個節點 RUNNING，實際需要恢復的 runs 數量極少。
- **Log catch-up 資料量** → 長時間運行的節點可能產生大量 log，一次性 REST 取回可能很大。Mitigation: 前端使用 xterm.js 的 write() 方法漸進式寫入，瀏覽器可以處理大量文字。未來可加入分頁機制。
- **chatPty 不可恢復** → 用戶在 crash 後無法繼續之前的 chat session。Mitigation: UI 明確提示「Chat session 已因 server 重啟而中斷，請重新開啟」，用戶可以重新建立 chat。
