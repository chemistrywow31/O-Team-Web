## ADDED Requirements

### Requirement: RunDetailPanel 顯示 Run metadata
RunDetailPanel SHALL 顯示 Run 的完整 metadata：runId、workflow 名稱（從 workflowSnapshot.name 取得）、state badge（使用與 RunList 相同的狀態圖示與顏色）、總執行時長（從 startedAt 到 finishedAt 計算）、建立時間（createdAt）、開始時間（startedAt）、完成時間（finishedAt）。

#### Scenario: 顯示完整 metadata
- **WHEN** 用戶選中一個 COMPLETE 的 Run（runId: 2026-03-23-001）
- **THEN** RunDetailPanel 上方顯示 runId "2026-03-23-001"、workflow 名稱、綠色 COMPLETE badge、總時長（如 "5m 32s"）、起止時間

#### Scenario: 顯示 RUNNING 中的 Run
- **WHEN** 用戶選中一個 state 為 RUNNING 的 Run
- **THEN** state badge 顯示黃色 RUNNING，finishedAt 顯示 "-"（尚未完成），總時長顯示經過時間

#### Scenario: 顯示 ERROR 的 Run
- **WHEN** 用戶選中一個 state 為 ERROR 的 Run
- **THEN** state badge 顯示紅色 ERROR

### Requirement: NodeStateList 顯示節點執行狀態
RunDetailPanel SHALL 包含 NodeStateList，依執行順序顯示每個 RunNode 的狀態。每個節點項目 SHALL 顯示：節點 label、狀態圖示（使用 NodeState 對應圖示與顏色）、節點耗時（startedAt 到 finishedAt）。ERROR 狀態的節點 SHALL 可展開顯示 errorMessage。

#### Scenario: 顯示所有節點狀態
- **WHEN** Run 有 3 個節點：A (COMPLETE)、B (COMPLETE)、C (ERROR)
- **THEN** NodeStateList 依序顯示 A（綠色勾號）、B（綠色勾號）、C（紅色叉號）

#### Scenario: 節點耗時顯示
- **WHEN** 節點 A 的 startedAt 為 10:00:00，finishedAt 為 10:02:30
- **THEN** 節點 A 顯示耗時 "2m 30s"

#### Scenario: ERROR 節點展開錯誤訊息
- **WHEN** 用戶點擊 ERROR 狀態的節點 C
- **THEN** 展開顯示 errorMessage 詳細內容（如 "Process exited with code 1"）

#### Scenario: PENDING 節點不顯示耗時
- **WHEN** 節點 D 的 state 為 PENDING（尚未執行）
- **THEN** 節點 D 顯示灰色狀態圖示，耗時欄位顯示 "-"

#### Scenario: SKIPPED 節點
- **WHEN** 節點 E 的 state 為 SKIPPED
- **THEN** 節點 E 顯示半透明灰色圖示，表示被跳過

### Requirement: NodeStateList 節點狀態圖示映射
NodeStateList 的節點狀態圖示 SHALL 與 Canvas 中的 AgentNode 狀態映射一致：PENDING 為灰色（#444）、RUNNING 為 Acid Yellow-Green（#C8FF00）、CHECKING 為 Spray Orange（#FF6B00）、PAUSED_FOR_REVIEW 為 Neon Magenta（#FF2D78）、COMPLETE 為 Electric Cyan（#00E5FF）、ERROR 為 Neon Magenta（#FF2D78）、SKIPPED 為半透明灰色（#444, opacity 0.4）。

#### Scenario: 各狀態顏色正確
- **WHEN** NodeStateList 渲染包含所有狀態類型的節點
- **THEN** 每個節點的狀態圖示顏色與 Graffiti 設計系統色票一致

### Requirement: RunDetailPanel 整合 WorkspaceViewer
RunDetailPanel SHALL 在 NodeStateList 下方整合 WorkspaceViewer 元件（復用 Phase 7 的 FileTree + FilePreview）。WorkspaceViewer SHALL 使用當前 Run 的 runId 查詢 workspace API。若 workspace 不存在（已清理），SHALL 顯示 "Workspace not available" 提示。

#### Scenario: 顯示 Run workspace 檔案
- **WHEN** 用戶選中一個有 workspace 的 Run
- **THEN** RunDetailPanel 下方顯示 WorkspaceViewer，左側為目錄樹，右側為檔案預覽

#### Scenario: workspace 不存在
- **WHEN** 用戶選中一個 workspace 已被清理的 Run
- **THEN** WorkspaceViewer 區域顯示 "Workspace not available" 提示

#### Scenario: workspace 檔案預覽
- **WHEN** 用戶在 WorkspaceViewer 的 FileTree 中點擊 report.md
- **THEN** FilePreview 區域顯示 report.md 的內容（markdown 渲染）

### Requirement: RunDetailPanel 載入狀態
RunDetailPanel SHALL 在載入 Run 資料時顯示 loading 狀態。若 Run 不存在（404），SHALL 顯示 "Run not found" 錯誤訊息。

#### Scenario: 載入中狀態
- **WHEN** 用戶點擊 Run item，API 請求進行中
- **THEN** RunDetailPanel 顯示 loading indicator

#### Scenario: Run 不存在
- **WHEN** 用戶直接訪問 /runs/non-existent-id
- **THEN** RunDetailPanel 顯示 "Run not found" 錯誤訊息
