## 1. Shared Types 擴展

- [ ] 1.1 擴展 PtyOutputEvent 介面增加 `source: 'pty' | 'chat'` 欄位（packages/shared/src/types/events.ts）
- [ ] 1.2 新增 ChatMessageRequest 介面 `{ message: string }` 和 ChatMessageResponse 介面 `{ sent: true }`（packages/shared/src/types/api.ts）
- [ ] 1.3 新增 ChatReadyEvent 介面 `{ event: 'chat:ready', runId: string, nodeId: string }`（packages/shared/src/types/events.ts）

## 2. Context 生成服務

- [ ] 2.1 建立 packages/server/src/services/chat-context-generator.ts — generateChatContext(run, node, workspacePath) 函式
- [ ] 2.2 實作 clean.log 最後 5000 字元讀取邏輯（fs.stat + fs.read with offset）
- [ ] 2.3 實作 workspace 目錄樹生成（最深 3 層，tree 格式，使用 fs.readdir recursive）
- [ ] 2.4 實作 context markdown 模板組裝（node info + log summary + workspace tree + instructions）
- [ ] 2.5 寫入 `{workspace}/.chat-context-{nodeId}.md` 檔案
- [ ] 2.6 撰寫 chat-context-generator 單元測試（正常生成、log 不足 5000 字元、log 不存在、目錄樹深度限制）

## 3. Chat PTY 管理

- [ ] 3.1 擴展 NodePtySession 介面增加 `chatPty?: IPty` 和 `chatBuffer?: string` 和 `chatFlushInterval?: NodeJS.Timeout` 欄位
- [ ] 3.2 建立 packages/server/src/runner/chat-pty-manager.ts — spawnChatPty(session, node, workspacePath) 函式
- [ ] 3.3 實作 chatPty spawn 邏輯（使用 node.config.command、cwd 為 workspace、繼承環境變數）
- [ ] 3.4 實作 chatPty 80ms batch flush 輸出串流（獨立於主 PTY buffer）
- [ ] 3.5 實作 chatPty 輸出透過 Socket.IO 推送（source: 'chat'）
- [ ] 3.6 實作 chatPty.write(message) 訊息寫入功能
- [ ] 3.7 實作 chatPty 終止邏輯（SIGTERM → 5 秒 grace → SIGKILL，使用 tree-kill）
- [ ] 3.8 撰寫 chat-pty-manager 單元測試（spawn、write、terminate、spawn 失敗處理）

## 4. Chat 生命週期整合

- [ ] 4.1 修改 WorkflowRunner.pauseForReview() — 在節點轉為 PAUSED_FOR_REVIEW 後觸發 chat 啟動流程
- [ ] 4.2 實作 chat 啟動流程：generateChatContext → spawnChatPty → emit chat:ready 事件
- [ ] 4.3 修改 WorkflowRunner.approveNode() — approve 前先終止 chatPty 並清理暫存檔
- [ ] 4.4 修改 WorkflowRunner.rerunNode() — rerun 前先終止 chatPty 並清理暫存檔
- [ ] 4.5 修改 WorkflowRunner.cancel() — cancel 時終止所有活躍的 chatPty
- [ ] 4.6 實作 chatPty process exit handler — 清理資源但保持 PAUSED_FOR_REVIEW 狀態
- [ ] 4.7 實作 `.chat-context-{nodeId}.md` 清理邏輯（try/finally 確保必定執行）
- [ ] 4.8 撰寫 chat 生命週期整合測試（啟動流程、approve 終止、rerun 終止、cancel 終止、process 自行退出）

## 5. Chat API Route

- [ ] 5.1 建立 packages/server/src/api/chat.router.ts — POST /runs/:runId/nodes/:nodeId/chat route
- [ ] 5.2 實作 request validation（message 非空、最大 10000 字元、使用 express-validator）
- [ ] 5.3 實作 `/approve` 特殊訊息攔截（trim 後比對，觸發 approveNode）
- [ ] 5.4 實作一般訊息轉發至 WorkflowRunner.sendChat()
- [ ] 5.5 實作錯誤處理（RUN_NOT_FOUND、NODE_NOT_FOUND、NODE_NOT_PAUSED、CHAT_NOT_ACTIVE）
- [ ] 5.6 掛載 chat router 至 Express app（server index.ts）
- [ ] 5.7 撰寫 chat API 整合測試（成功送出、/approve 觸發、驗證失敗、狀態錯誤、chat 不存在）

## 6. Chat 前端 UI 元件

- [ ] 6.1 建立 packages/client/src/components/chat/ChatBubble.tsx — 訊息氣泡元件（role: 'user' | 'assistant'，對齊方向、角色指示器）
- [ ] 6.2 建立 packages/client/src/components/chat/ChatBubble.module.css — Graffiti 風格氣泡樣式
- [ ] 6.3 建立 packages/client/src/components/chat/ChatMessageList.tsx — 訊息列表元件（可捲動、自動捲動至底部、streaming 追加）
- [ ] 6.4 建立 packages/client/src/components/chat/ChatInput.tsx — 輸入框元件（Enter 送出、Shift+Enter 換行、disabled 狀態）
- [ ] 6.5 建立 packages/client/src/components/chat/ChatInput.module.css — 輸入框 Graffiti 樣式
- [ ] 6.6 建立 packages/client/src/components/chat/ChatTab.tsx — Chat tab 主元件（組合 ChatMessageList + ChatInput + Approve 按鈕）
- [ ] 6.7 建立 packages/client/src/components/chat/ChatTab.module.css — ChatTab 佈局樣式

## 7. Chat 前端整合

- [ ] 7.1 修改 ExecutionPanel TabBar — 增加 Chat tab（條件式顯示，僅 PAUSED_FOR_REVIEW）
- [ ] 7.2 修改 Socket.IO pty:output handler — 根據 source 欄位分流至 TerminalTab 或 ChatTab
- [ ] 7.3 建立 packages/client/src/hooks/useChat.ts — Chat 狀態管理 hook（messages 陣列、sendMessage、streaming 狀態）
- [ ] 7.4 實作 POST /chat API 呼叫（packages/client/src/api/chat-api.ts）
- [ ] 7.5 實作用戶訊息本地即時顯示（POST 送出時立即加入 messages 陣列）
- [ ] 7.6 實作 AI 回應 streaming 追加（收到 source: 'chat' 事件時追加至當前 assistant 氣泡）
- [ ] 7.7 實作 Approve 按鈕點擊觸發 approveNode store action + chatPty 終止
- [ ] 7.8 實作節點狀態變更時自動切換 tab（PAUSED_FOR_REVIEW → 顯示 Chat tab；approve 後 → 切回 Terminal tab）

## 8. 驗證

- [ ] 8.1 執行所有新增單元測試，確認通過
- [ ] 8.2 執行所有新增整合測試，確認通過
- [ ] 8.3 手動測試完整 chat 流程：節點 PAUSED_FOR_REVIEW → Chat tab 出現 → 送出訊息 → 收到 AI 回應 → Approve → Chat tab 消失
- [ ] 8.4 手動測試 `/approve` 訊息觸發 approve
- [ ] 8.5 驗證 `.chat-context-*` 暫存檔在 chat 結束後被刪除
- [ ] 8.6 測試覆蓋率達到 80% 以上
