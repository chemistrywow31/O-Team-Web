## Context

Phase 4 實作了單節點執行（PTY spawn → Socket.IO 串流 → xterm.js 顯示）。Phase 5 在此基礎上擴展為完整的多節點線性 Pipeline，加入狀態機、自動串接、人工審核、timeout、和 process lifecycle 管理。

v1 限制為線性串行——同一時間最多 1 個節點在執行。Pipeline 中的節點按 edges 定義的拓撲順序依序執行。

## Goals / Non-Goals

**Goals:**

- 完整節點狀態機涵蓋所有合法轉換（含 CHECKING 中間狀態）
- Pipeline Runner 依序執行多節點，autoProceed=true 時自動開始下一節點
- 用戶可 approve PAUSED_FOR_REVIEW 節點，觸發下一節點執行
- 用戶可 rerun ERROR 或 COMPLETE 節點，後續節點重設為 PENDING
- 用戶可 cancel 進行中的 Run（kill 當前節點、skip 剩餘節點）
- 每節點可設定 timeout，超時觸發兩段終止（SIGTERM → 5s → SIGKILL）
- tree-kill 確保遞迴終止所有子行程
- Log 查詢 API 支援 raw/clean 選擇和分頁

**Non-Goals:**

- 不實作 DAG 並行執行（v1 為線性串行）
- 不實作跨 Run 的 workspace 共享
- 不實作 Chat Mode 人機即時互動（Phase 8）
- 不實作 Run 歷史列表（Phase 9）
- 不實作 crash recovery / server restart 後自動恢復（Phase 6）
- 不實作 node skip（跳過特定節點繼續執行）

## Decisions

### D1: CHECKING 中間狀態

**選擇**: CLI 行程 exit 後先進入 CHECKING 狀態，再根據 exit code 和 autoProceed 決定最終狀態
**替代方案**: 直接從 RUNNING 轉為最終狀態（COMPLETE/ERROR/PAUSED_FOR_REVIEW）
**理由**: CHECKING 狀態提供一個明確的判斷視窗——CLI 已結束但最終狀態尚未決定。這讓狀態機更容易追蹤和除錯，也為未來可能的「自動檢查」步驟（例如驗證輸出、跑 test）保留擴展點。CHECKING 為瞬態（毫秒級），不影響用戶感知。

### D2: Rerun 重設後續節點

**選擇**: rerun 某節點時，該節點之後的所有節點重設為 PENDING
**替代方案**: 只重設 rerun 的那個節點、或只重設有 dependency 的下一個節點
**理由**: Pipeline 是線性串行的，後續節點的 workspace 狀態可能已被修改。為確保資料一致性，重設所有後續節點是最安全的做法。用戶可以在 rerun 後選擇逐步或全自動重新執行。

### D3: Cancel 行為 — SIGTERM + SKIPPED

**選擇**: cancel 時 kill 當前 RUNNING 節點（SIGTERM → ERROR），剩餘 PENDING 節點標記 SKIPPED，Run 狀態設為 CANCELLED
**替代方案**: 僅暫停而非終止、允許 resume cancelled run
**理由**: Cancel 語義明確為「放棄此次執行」。v1 不需要暫停/恢復功能（需求是 cancel 而非 pause）。SKIPPED 狀態區分「從未執行」和「執行失敗」，讓 Run 歷史記錄更清晰。

### D4: Timeout 兩段終止策略

**選擇**: timeout 觸發後先 SIGTERM（允許 graceful shutdown），5 秒寬限期後若行程仍在則 SIGKILL 強制終止
**替代方案**: 直接 SIGKILL（簡單但粗暴）、更長寬限期
**理由**: SIGTERM 允許行程清理資源（關閉檔案、儲存狀態）。5 秒是多數 CLI 工具合理的 graceful shutdown 時間。若 5 秒後仍在，SIGKILL 確保行程一定被終止，避免 zombie process。tree-kill 確保子行程也收到信號。

### D5: tree-kill 遞迴終止

**選擇**: 使用 tree-kill 1.x 而非僅對 PID 發送 signal
**替代方案**: 直接 process.kill(pid)、使用 process group
**理由**: CLI 行程（特別是 Claude CLI、npm scripts）通常會 spawn 子行程。僅 kill 父行程會留下 orphan 子行程。tree-kill 透過 `ps` 查找 process tree 後遞迴 kill，確保整棵 process tree 都被清理。

### D6: Log API 分頁用 offset + limit（字元數）

**選擇**: GET /runs/:runId/nodes/:nodeId/log 使用 `?type=clean|raw&offset=0&limit=10000`，offset 和 limit 為字元數
**替代方案**: 行數分頁、streaming API、一次性回傳全部
**理由**: 字元數分頁對於大型 log 更精確可控（行長度不固定）。offset 允許前端實作 lazy loading。limit 預設 10000 字元確保單次回應不會過大。totalBytes 欄位讓前端知道總大小以計算進度。

### D7: 狀態機驅動而非 event sourcing

**選擇**: WorkflowRunner 以狀態機驅動（明確 state transition functions），狀態寫入 MongoDB
**替代方案**: Event sourcing（只寫事件，狀態由事件重算）
**理由**: v1 的狀態轉換數量有限（7 種 NodeState），明確的狀態機更易理解和除錯。Event sourcing 在 v1 的規模下是 over-engineering。MongoDB 寫入每次狀態轉換確保資料持久化。

## Risks / Trade-offs

- **Race condition: approve/rerun 與 timeout 競爭** → 用戶點擊 approve 的同時 timeout 觸發。Mitigation: 所有狀態轉換先檢查當前 state 是否合法，使用 MongoDB findOneAndUpdate 帶 state 條件確保原子性。
- **tree-kill 在 macOS 與 Linux 行為差異** → 不同平台 `ps` 命令輸出格式不同。Mitigation: tree-kill 1.x 已處理跨平台相容性，加入 unit test 驗證。
- **Rerun 後 workspace 狀態不一致** → 前節點的輸出已被後續節點修改。Mitigation: v1 不做 workspace snapshot/rollback，文件中告知用戶 rerun 可能需要手動清理 workspace。未來可考慮 snapshot 機制。
- **大量 log 記憶體壓力** → 長時間執行的節點產生 GB 級 log。Mitigation: log API 使用 offset/limit 分頁，前端不一次載入全部。WriteStream append 模式避免在記憶體中累積。
- **Cancel 後 PTY 行程殘留** → SIGTERM 未被子行程正確處理。Mitigation: SIGTERM 後 5 秒 SIGKILL 確保清理；tree-kill 遞迴清理整棵 process tree。
