## ADDED Requirements

### Requirement: Chat 訊息氣泡式介面
前端 SHALL 以訊息氣泡式介面（message-bubble interface）呈現 Chat 對話，而非 terminal。用戶訊息 SHALL 右對齊顯示，AI 回應 SHALL 左對齊顯示。每則訊息 SHALL 包含角色指示器（role indicator）。氣泡樣式 SHALL 符合 Graffiti 視覺風格（Dark Concrete 背景、Rust 邊框、Off-White 文字）。

#### Scenario: 用戶訊息右對齊
- **WHEN** 用戶透過 ChatInput 送出訊息
- **THEN** 前端立即在對話區域右側顯示用戶訊息氣泡，標示 "You" 角色

#### Scenario: AI 回應左對齊
- **WHEN** 前端收到 source: 'chat' 的 PtyOutputEvent
- **THEN** 前端在對話區域左側顯示 AI 回應氣泡，標示 "Agent" 角色

#### Scenario: Graffiti 視覺風格
- **WHEN** Chat 介面渲染
- **THEN** 氣泡使用 Dark Concrete (#1A1A1A) 背景、Rust (#2E2E2E) 邊框，文字為 Off-White (#E0E0E0)，字型為 Inter（一般文字）和 JetBrains Mono（程式碼區段）

### Requirement: AI 回應 streaming 顯示
AI 回應 SHALL 以 streaming 方式逐步顯示。當 chatPty 持續產生輸出時，前端 SHALL 將輸出追加至當前 AI 回應氣泡（而非建立新氣泡）。當 chatPty 輸出停頓超過一定時間後再產生新輸出時，SHALL 建立新的 AI 回應氣泡。

#### Scenario: AI 回應逐步 streaming
- **WHEN** chatPty 持續產生輸出（80ms batch 間隔）
- **THEN** 前端將每次收到的 data 追加至當前 AI 回應氣泡的內容末尾

#### Scenario: 新的 AI 回應建立新氣泡
- **WHEN** 用戶送出新訊息後，chatPty 開始產生新的回應
- **THEN** 前端建立新的 AI 回應氣泡（而非追加至前一個回應氣泡）

### Requirement: Chat 對話區域自動捲動
Chat 訊息列表 SHALL 在新訊息出現時自動捲動至底部。若用戶已向上捲動查看歷史訊息，SHALL 暫停自動捲動直到用戶捲回底部。

#### Scenario: 新訊息自動捲動
- **WHEN** AI 回應持續 streaming，用戶未向上捲動
- **THEN** 對話區域自動保持在最新訊息位置

#### Scenario: 用戶查看歷史時停止捲動
- **WHEN** 用戶向上捲動查看先前訊息
- **THEN** 停止自動捲動，不強制跳回底部

### Requirement: ChatInput 輸入元件
Chat 介面 SHALL 提供文字輸入框，支援 Enter 鍵送出訊息（Shift+Enter 換行）。輸入框 SHALL 在訊息送出後自動清空。輸入框 SHALL 在 chatPty 未啟動或節點非 PAUSED_FOR_REVIEW 時 disabled。

#### Scenario: Enter 送出訊息
- **WHEN** 用戶在 ChatInput 輸入文字後按 Enter
- **THEN** 訊息透過 POST /chat 送出，輸入框清空，用戶氣泡立即顯示

#### Scenario: Shift+Enter 換行
- **WHEN** 用戶在 ChatInput 按 Shift+Enter
- **THEN** 輸入框插入換行，不送出訊息

#### Scenario: 送出中 disabled
- **WHEN** 訊息正在送出（POST /chat 請求進行中）
- **THEN** 輸入框暫時 disabled 防止重複送出

### Requirement: Approve 按鈕與快捷操作
Chat 介面 SHALL 在輸入框旁提供 Approve 按鈕。點擊 Approve 按鈕 SHALL 觸發 approveNode() 並終止 chatPty。Approve 按鈕 SHALL 使用 Acid Yellow-Green (#C8FF00) 作為主色調。Chat 介面 SHALL 亦支援輸入 `/approve` 訊息觸發相同行為。

#### Scenario: 點擊 Approve 按鈕
- **WHEN** 用戶點擊 Chat 介面的 Approve 按鈕
- **THEN** 觸發 POST /runs/:runId/nodes/:nodeId/approve，節點轉為 COMPLETE，chatPty 終止，Chat tab 隱藏

#### Scenario: 輸入 /approve 訊息
- **WHEN** 用戶在 ChatInput 輸入 `/approve` 並按 Enter
- **THEN** 觸發 POST /runs/:runId/nodes/:nodeId/chat（message: "/approve"），後端觸發 approve，效果與點擊 Approve 按鈕相同

### Requirement: ChatTab 整合於 ExecutionPanel
ChatTab SHALL 整合於 ExecutionPanel 的 TabBar 中，位於 Terminal 和 Preview tab 之後。ChatTab SHALL 僅在當前選中節點的 state 為 PAUSED_FOR_REVIEW 時顯示。當節點狀態從 PAUSED_FOR_REVIEW 轉為 COMPLETE 或其他狀態時，ChatTab SHALL 自動隱藏。

#### Scenario: PAUSED_FOR_REVIEW 時 ChatTab 顯示
- **WHEN** 選中的節點進入 PAUSED_FOR_REVIEW 狀態
- **THEN** ExecutionPanel 的 TabBar 出現 "Chat" tab

#### Scenario: 節點非 PAUSED_FOR_REVIEW 時 ChatTab 隱藏
- **WHEN** 選中的節點狀態為 RUNNING、COMPLETE、ERROR 或 PENDING
- **THEN** ExecutionPanel 的 TabBar 不顯示 "Chat" tab

#### Scenario: Approve 後 ChatTab 消失
- **WHEN** 用戶 approve 當前 PAUSED_FOR_REVIEW 節點
- **THEN** ChatTab 立即從 TabBar 消失，自動切換至 Terminal tab

#### Scenario: ChatTab 內容結構
- **WHEN** 用戶切換至 ChatTab
- **THEN** 顯示訊息列表區域（上方，可捲動）+ ChatInput 輸入框（底部固定）+ Approve 按鈕（底部固定）
