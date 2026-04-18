## ADDED Requirements

### Requirement: PAUSED_FOR_REVIEW 時 spawn chatPty
當節點進入 PAUSED_FOR_REVIEW 狀態時，系統 SHALL 在該節點對應的 office team 目錄下 spawn 第二個 CLI PTY（chatPty）。chatPty SHALL 使用與主節點相同的 `node.config.command`（繼承節點 CLI 設定）。chatPty 的 `cwd` SHALL 設為該 Run 的 workspace 目錄。chatPty SHALL 繼承主節點的環境變數設定（包含 `ANTHROPIC_API_KEY` 等）。

#### Scenario: 節點進入 PAUSED_FOR_REVIEW 自動 spawn chatPty
- **WHEN** 節點執行完成（exit code = 0）且 autoProceed = false，狀態轉為 PAUSED_FOR_REVIEW
- **THEN** 系統自動 spawn chatPty，使用與該節點相同的 command 和環境變數，cwd 為 workspace 目錄

#### Scenario: chatPty spawn 使用正確的 command
- **WHEN** 節點的 `node.config.command` 為 `claude --dangerously-skip-permissions`
- **THEN** chatPty 以相同 command spawn，確保 AI Agent 類型一致

#### Scenario: chatPty spawn 失敗
- **WHEN** chatPty spawn 時 CLI 工具不存在或權限不足
- **THEN** 系統記錄錯誤 log，節點保持 PAUSED_FOR_REVIEW 狀態，用戶仍可透過 Approve/Rerun 操作

### Requirement: 自動生成 .chat-context-{nodeId}.md
系統 SHALL 在 spawn chatPty 之前，於 workspace 目錄自動生成 `{workspace}/.chat-context-{nodeId}.md` 檔案。此檔案 SHALL 包含：節點標籤（label）、團隊 slug、PAUSED_FOR_REVIEW 狀態、clean.log 最後 5000 字元（若 log 小於 5000 字元則全文）、workspace 目錄樹（最深 3 層，tree 格式）、以及 Instructions 段落。

#### Scenario: 正常生成 context 檔案
- **WHEN** 節點 "Data Processor"（teamSlug: data-team）進入 PAUSED_FOR_REVIEW，clean.log 有 8000 字元
- **THEN** 系統在 workspace 目錄生成 `.chat-context-{nodeId}.md`，包含節點資訊、clean.log 最後 5000 字元、workspace 3 層目錄樹

#### Scenario: clean.log 不足 5000 字元
- **WHEN** 節點的 clean.log 只有 2000 字元
- **THEN** context 檔案包含 clean.log 全文（2000 字元）

#### Scenario: clean.log 不存在
- **WHEN** 節點的 clean.log 檔案不存在（可能被清理或執行過短）
- **THEN** context 檔案的 "Previous Execution Summary" 段落顯示 "(No execution log available)"

#### Scenario: workspace 目錄樹深度限制
- **WHEN** workspace 目錄結構超過 3 層
- **THEN** 目錄樹在第 3 層後以 `...` 省略

### Requirement: chatPty 輸出串流至 Socket.IO
chatPty 的 stdout 輸出 SHALL 串流至相同的 Socket.IO room（`run:{runId}:node:{nodeId}`）。輸出事件 SHALL 使用 PtyOutputEvent 格式，並附加 `source: 'chat'` 欄位以區分主執行輸出。chatPty 輸出 SHALL 使用與主 PTY 相同的 80ms batch flush 機制。

#### Scenario: chatPty 輸出推送至 Socket.IO
- **WHEN** chatPty 產生 stdout 輸出
- **THEN** 系統透過 Socket.IO 發送 `{ event: 'pty:output', nodeId, source: 'chat', data }` 至 `run:{runId}:node:{nodeId}` room

#### Scenario: 前端區分 pty 與 chat 來源
- **WHEN** 前端收到 PtyOutputEvent，source 為 'chat'
- **THEN** 前端將輸出路由至 ChatTab（而非 TerminalTab）

### Requirement: 寫入訊息至 chatPty
系統 SHALL 支援將用戶訊息寫入 chatPty 的 stdin。寫入時 SHALL 在訊息末尾自動附加換行符（`\n`）。若 chatPty 不存在或已終止，SHALL 回傳錯誤。

#### Scenario: 成功寫入訊息至 chatPty
- **WHEN** 用戶送出訊息 "Please review the output file"，chatPty 正在運行
- **THEN** 系統將 "Please review the output file\n" 寫入 chatPty.write()

#### Scenario: chatPty 已終止時寫入
- **WHEN** 用戶嘗試送出訊息，但 chatPty 已不存在
- **THEN** 系統回傳 400 `{ error: "CHAT_NOT_ACTIVE", message: "No active chat session for this node" }`

### Requirement: NodePtySession 擴展 chatPty 欄位
NodePtySession 介面 SHALL 擴展 `chatPty?: IPty` 可選欄位，用於儲存 chat mode 的第二個 PTY instance。chatPty 的 buffer 和 flush 機制 SHALL 獨立於主 PTY。

#### Scenario: NodePtySession 同時持有 pty 和 chatPty
- **WHEN** 節點主執行完成（主 pty 已結束）且進入 PAUSED_FOR_REVIEW
- **THEN** NodePtySession 的 pty 已關閉，chatPty 被指派為新的 IPty instance
