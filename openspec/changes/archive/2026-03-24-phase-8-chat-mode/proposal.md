## Why

O-Team 的 Pipeline 執行引擎（Phase 4-5）已實作節點執行、狀態機、與 PAUSED_FOR_REVIEW 審核機制，但目前用戶在審核節點時只能選擇 Approve 或 Rerun——無法與 AI Agent 進行對話式互動來釐清問題、要求修改、或討論輸出內容。Phase 8 實作 Chat Mode，在節點進入 PAUSED_FOR_REVIEW 時 spawn 第二個 CLI PTY（chatPty），讓用戶可以透過訊息氣泡式介面與 AI 進行即時對話，審核並調整工作成果後再決定 Approve 或 Rerun，實現真正的 Human-in-the-Loop 互動體驗。

## What Changes

- 建立 ChatService：PAUSED_FOR_REVIEW 時 spawn chatPty，管理 chat PTY 生命週期
- 實作 `.chat-context-{nodeId}.md` 自動生成（節點資訊 + 最後 5000 字元 log + workspace 目錄樹 3 層）
- 擴展 PtyOutputEvent 以 `source: 'pty' | 'chat'` 區分主執行輸出與 chat 輸出
- 實作 POST /runs/:runId/nodes/:nodeId/chat API endpoint，將用戶訊息寫入 chatPty
- 實作 `/approve` 特殊訊息觸發 approveNode() 並終止 chatPty
- 建立 Chat UI 訊息氣泡式介面（非 terminal），符合 Graffiti 視覺風格
- 建立 ChatTab 整合於 ExecutionPanel（PAUSED_FOR_REVIEW 時才顯示）
- 實作 chat 結束後 `.chat-context-*` 暫存檔清理

## Capabilities

### New Capabilities

- `chat-pty`: Chat PTY spawning 與管理，自動生成 `.chat-context-{nodeId}.md` context 檔案，chatPty 輸出透過 Socket.IO 串流（source: 'chat'），訊息寫入 chatPty
- `chat-api`: POST /runs/:runId/nodes/:nodeId/chat endpoint，訊息驗證（非空、最大 10000 字元），`/approve` 特殊訊息處理
- `chat-ui`: Chat 訊息氣泡式介面（用戶右對齊、AI 左對齊），streaming 顯示，Approve 按鈕與快捷操作，Graffiti 視覺風格
- `chat-lifecycle`: Chat 在 PAUSED_FOR_REVIEW 時啟動，Approve 或 chat 終止時清理 chatPty 與暫存檔

### Modified Capabilities

- `pty-execution`: NodePtySession 擴展 chatPty 欄位
- `execution-streaming`: PtyOutputEvent 增加 source 欄位分流
- `execution-mode-ui`: ExecutionPanel TabBar 增加 Chat tab（條件式顯示）

## Impact

- **Code**: packages/server 新增約 5-8 個檔案（chat service, context generator, route handler），packages/client 新增約 5-7 個元件檔案（ChatTab, ChatBubble, ChatInput）
- **Dependencies**: 無新增依賴，使用已有的 node-pty、Socket.IO、strip-ansi
- **Database**: 無 schema 變更，chat 為 PTY session 層級，不持久化對話記錄
- **Filesystem**: 暫存 `.chat-context-{nodeId}.md` 於 workspace 目錄，chat 結束後清理
- **Socket.IO**: 擴展 pty:output 事件增加 source 欄位
