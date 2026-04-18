## Context

Phase 4-5 已建立完整的 Pipeline 執行引擎，包含 node-pty spawn、Socket.IO 串流、狀態機（含 PAUSED_FOR_REVIEW）、以及 ExecutionPanel UI（Terminal tab + Preview tab）。Phase 7 已建立 WorkspaceViewer（FileTree + FilePreview）。Chat Mode 需要在此基礎上增加第二個 PTY session（chatPty）與前端訊息氣泡 UI，讓用戶在審核節點時能與 AI 對話。

技術規格已定義：chatPty 使用與主節點相同的 `node.config.command`，cwd 設為 workspace 目錄。PtyOutputEvent 以 `source: 'pty' | 'chat'` 區分。NodePtySession 已預留 `chatPty?: IPty` 欄位。

## Goals / Non-Goals

**Goals:**

- PAUSED_FOR_REVIEW 時自動 spawn chatPty，用戶可立即開始對話
- 自動生成 `.chat-context-{nodeId}.md` 提供 AI 完整上下文
- 後端解析 chatPty 輸出，透過 Socket.IO 以結構化格式推送至前端
- 前端以訊息氣泡介面呈現對話（非 terminal），符合 Graffiti 視覺風格
- 用戶輸入透過 POST /chat 寫入 chatPty，前端即時顯示 AI 回應
- Chat 介面提供 Approve 按鈕與快捷操作
- Chat tab 僅在 PAUSED_FOR_REVIEW 時顯示
- Chat 結束後清理所有暫存檔

**Non-Goals:**

- 不持久化對話記錄至資料庫（chat 為 ephemeral session）
- 不實作多輪 context 管理或對話摘要
- 不實作 chat 歷史回溯或搜尋
- 不支援同時與多個節點 chat
- 不做 chatPty crash recovery（server 重啟後需用戶重新開啟 chat）
- 不做 AI 回應的 markdown 渲染（v1 為純文字氣泡）

## Decisions

### D1: Chat PTY spawn 時機 — PAUSED_FOR_REVIEW 自動觸發

**選擇**: 節點進入 PAUSED_FOR_REVIEW 時由 Runner 自動 spawn chatPty
**替代方案**: 用戶手動點擊「Start Chat」按鈕才 spawn
**理由**: 自動 spawn 減少用戶操作步驟。chatPty spawn 成本低（一個 CLI 行程），且 PAUSED_FOR_REVIEW 的主要用途就是審核互動。若用戶不需要 chat，直接 Approve 即可，chatPty 會隨之終止。

### D2: Chat 輸出解析策略 — 後端行分割 + 角色推斷

**選擇**: 後端按換行分割 chatPty 輸出，根據輸出模式推斷 AI 回應區段，以結構化訊息格式（`{ role: 'assistant', content: string }`）推送至前端
**替代方案**: 前端直接接收 raw PTY 輸出自行解析、使用 xterm.js 顯示 raw output
**理由**: 後端解析可確保跨 CLI 工具的一致性。結構化格式讓前端可以用訊息氣泡而非 terminal 呈現。但 v1 實作中，由於 CLI 輸出格式多變，實際採用簡化方案：chatPty 輸出直接作為 AI 回應串流推送，前端根據 source 欄位分流至 ChatTab 顯示。用戶輸入由前端本地記錄（POST /chat 時即顯示用戶氣泡）。

### D3: Chat UI 呈現方式 — 訊息氣泡（非 terminal）

**選擇**: 訊息氣泡式介面，用戶訊息右對齊，AI 回應左對齊，streaming 逐字顯示
**替代方案**: 第二個 xterm.js terminal 顯示 raw output
**理由**: 技術規格明確要求「message-bubble interface (NOT terminal)」。氣泡式介面更符合對話互動的心智模型，且 Graffiti 視覺風格可在氣泡上施加更多設計元素。streaming 顯示讓用戶感受到 AI 正在回應。

### D4: `/approve` 特殊訊息處理 — 後端 intercept

**選擇**: POST /chat 的 message 為 `/approve` 時，後端直接呼叫 approveNode() 並終止 chatPty，不將訊息寫入 chatPty
**替代方案**: 將 `/approve` 寫入 chatPty 讓 CLI 工具處理、前端攔截不送至後端
**理由**: 後端 intercept 確保 approve 動作的可靠性，不依賴 CLI 工具是否能識別 `/approve` 指令。與既有的 POST /approve endpoint 行為一致。

### D5: Context 檔案策略 — workspace 目錄內暫存

**選擇**: `.chat-context-{nodeId}.md` 寫入 workspace 目錄，chat 結束後刪除
**替代方案**: 寫入 temp 目錄、寫入 run logs 目錄
**理由**: workspace 目錄是 chatPty 的 cwd，CLI 工具可直接讀取。使用 `.` 前綴避免與工作產出混淆。nodeId 後綴確保多節點情境下不衝突。暫存檔在 chat 結束後清理，不影響 workspace 最終狀態。

### D6: ChatTab 顯示條件 — 僅 PAUSED_FOR_REVIEW

**選擇**: Chat tab 在 TabBar 中僅當選中節點的 state 為 PAUSED_FOR_REVIEW 時顯示
**替代方案**: 永遠顯示但 disabled、所有非 PENDING 狀態都顯示
**理由**: 技術規格明確要求「PAUSED_FOR_REVIEW 才顯示」。其他狀態下 chatPty 不存在，顯示空 tab 會造成混淆。

## Risks / Trade-offs

- **CLI 輸出格式多變** → 不同 CLI 工具（Claude, GPT, 自訂 script）的輸出格式差異大，難以統一解析為結構化訊息。Mitigation: v1 採用簡化方案——chatPty 所有輸出視為 AI 回應，用戶輸入由前端本地記錄。後續版本可增加 CLI 特定的 output parser。
- **chatPty 與主 PTY 資源競爭** → 同一台機器同時運行兩個 CLI 行程。Mitigation: chatPty 僅在 PAUSED_FOR_REVIEW 時存在，此時主 PTY 已結束，無資源競爭。
- **Context 檔案大小** → clean.log 可能很大（5000 字元截斷），workspace tree 可能很深。Mitigation: log 截斷至最後 5000 字元，tree 限制 3 層深度。
- **Chat 結束時序** → Approve 時需同時終止 chatPty 和刪除暫存檔，時序不當可能遺漏清理。Mitigation: 使用 try/finally 確保清理邏輯必定執行，即使 chatPty kill 失敗也刪除暫存檔。
- **Server crash 時 chatPty 遺失** → chatPty session 隨 server crash 消失，無法恢復。Mitigation: 技術規格已定義此行為——用戶重連後可重新開啟 chat（spawn 新 chatPty）或直接 approve/rerun。
