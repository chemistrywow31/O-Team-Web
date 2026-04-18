## ADDED Requirements

### Requirement: fs.watch Workspace 監控
Server SHALL 在 run 開始執行時使用 Node.js `fs.watch` 遞迴監控 workspace 目錄。SHALL 偵測三種事件類型：`add`（新增檔案）、`change`（檔案內容修改）、`unlink`（檔案刪除）。

#### Scenario: 偵測新增檔案
- **WHEN** Pipeline 節點在 workspace 中建立新檔案 `output/report.md`
- **THEN** fs.watch SHALL 偵測到檔案新增事件
- **AND** server SHALL 產生 changeType 為 `add` 的內部事件

#### Scenario: 偵測檔案修改
- **WHEN** Pipeline 節點修改 workspace 中的 `data.json` 檔案
- **THEN** fs.watch SHALL 偵測到檔案修改事件
- **AND** server SHALL 產生 changeType 為 `change` 的內部事件

#### Scenario: 偵測檔案刪除
- **WHEN** Pipeline 節點刪除 workspace 中的暫存檔案
- **THEN** fs.watch SHALL 偵測到檔案刪除事件
- **AND** server SHALL 產生 changeType 為 `unlink` 的內部事件

### Requirement: workspace:change Socket.IO 事件
Server SHALL 透過 Socket.IO 向 run room 廣播 `workspace:change` 事件。事件 payload SHALL 符合 `WorkspaceChangeEvent` 介面：`{ event: 'workspace:change', runId: string, path: string（相對於 workspace root）, changeType: 'add' | 'change' | 'unlink' }`。

#### Scenario: Client 收到檔案新增事件
- **WHEN** workspace 中有新檔案被建立
- **THEN** 所有加入該 run room 的 client SHALL 收到 `workspace:change` 事件
- **AND** 事件 payload SHALL 包含正確的 `path` 和 `changeType: 'add'`

#### Scenario: Event 包含相對路徑
- **WHEN** workspace root 為 `/data/runs/abc/workspace/`，新增檔案為 `/data/runs/abc/workspace/output/report.md`
- **THEN** workspace:change 事件的 path SHALL 為 `output/report.md`（相對路徑）

### Requirement: 事件 Debounce
Server SHALL 對 fs.watch 事件進行 debounce 處理（200ms），避免快速連續檔案操作產生大量 Socket.IO 事件。

#### Scenario: 快速連續寫入只產生一個事件
- **WHEN** 一個檔案在 100ms 內被寫入 3 次
- **THEN** server SHALL 僅 emit 1 次 `workspace:change` 事件（最後一次 change）

### Requirement: Client 端即時更新 FileTree
Client SHALL 監聽 `workspace:change` 事件並即時更新 FileTree。`add` 事件 SHALL 在 FileTree 中新增節點。`unlink` 事件 SHALL 從 FileTree 中移除節點。`change` 事件 SHALL 在當前預覽的檔案被修改時自動重新載入預覽內容。

#### Scenario: 新檔案即時出現在 FileTree
- **WHEN** client 收到 `workspace:change` 事件（changeType: 'add'）
- **THEN** FileTree SHALL 即時新增對應的檔案節點
- **AND** 不需要手動重新整理

#### Scenario: 修改的檔案自動重新載入
- **WHEN** client 正在預覽 `report.md` 且收到該檔案的 `change` 事件
- **THEN** FilePreview SHALL 自動重新呼叫 file API 並更新預覽內容

#### Scenario: 刪除的檔案從 FileTree 消失
- **WHEN** client 收到 `workspace:change` 事件（changeType: 'unlink'）
- **THEN** FileTree SHALL 移除對應的檔案節點
- **AND** 若該檔案正在預覽，SHALL 顯示「檔案已被刪除」訊息

### Requirement: Watcher 生命週期管理
Server SHALL 在 run 結束（COMPLETE、ERROR、CANCELLED）時停止 fs.watch 監控。SHALL 正確清理所有 watcher 資源，避免記憶體洩漏。

#### Scenario: Run 結束時停止監控
- **WHEN** run 狀態變為 COMPLETE
- **THEN** server SHALL 關閉該 run 的 fs.watch watcher
- **AND** 不再產生 `workspace:change` 事件

#### Scenario: Server 關閉時清理所有 watcher
- **WHEN** server 收到 shutdown 信號
- **THEN** server SHALL 關閉所有活躍的 fs.watch watchers
