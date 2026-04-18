## ADDED Requirements

### Requirement: ExecutionPanel 高度拖拽調整
ExecutionPanel SHALL 支援透過拖拽上邊緣調整高度。最小高度為 20vh，最大高度為 70vh。拖拽 handle SHALL 為 4-8px 高度的水平條，cursor 顯示為 `ns-resize`。調整後的高度 SHALL 持久化至 uiStore 的 `executionPanelHeight` 欄位。

#### Scenario: 拖拽增加面板高度
- **WHEN** 使用者在 ExecutionPanel 上邊緣按住滑鼠並向上拖拽
- **THEN** 面板高度增加，最大不超過 70vh

#### Scenario: 拖拽減少面板高度
- **WHEN** 使用者在 ExecutionPanel 上邊緣按住滑鼠並向下拖拽
- **THEN** 面板高度減少，最小不低於 20vh

#### Scenario: 高度限制夾持
- **WHEN** 使用者拖拽超過最大高度（70vh）
- **THEN** 高度被 clamp 在 70vh，不繼續增加

#### Scenario: 拖拽期間防止事件穿透
- **WHEN** 使用者正在拖拽 ExecutionPanel 上邊緣
- **THEN** pointer 事件不穿透至下方 Canvas 元件

### Requirement: TeamLibraryPanel 寬度拖拽調整
TeamLibraryPanel SHALL 支援透過拖拽右邊緣調整寬度。拖拽 handle SHALL 為 4-8px 寬度的垂直條，cursor 顯示為 `ew-resize`。調整後的寬度 SHALL 持久化至 uiStore 的 `libraryPanelWidth` 欄位。

#### Scenario: 拖拽增加面板寬度
- **WHEN** 使用者在 TeamLibraryPanel 右邊緣按住滑鼠並向右拖拽
- **THEN** 面板寬度增加

#### Scenario: 寬度有合理限制
- **WHEN** 使用者拖拽面板寬度
- **THEN** 寬度被限制在合理範圍內，不遮蓋 Canvas 主區域

### Requirement: NodeConfigPanel slide-in 動畫
NodeConfigPanel SHALL 從畫面右側以 slide-in 動畫進入，寬度為 320px。動畫使用 CSS `transform: translateX(100%)` → `translateX(0)` transition，持續 320ms，timing function 為 `ease-out`。關閉時 SHALL 以相反方向 slide-out。面板 SHALL 始終存在於 DOM 中，透過 transform 控制可見性。

#### Scenario: 開啟 NodeConfigPanel
- **WHEN** 使用者點擊節點開啟配置面板
- **THEN** NodeConfigPanel 從右側滑入（320ms ease-out），最終寬度 320px

#### Scenario: 關閉 NodeConfigPanel
- **WHEN** 使用者關閉 NodeConfigPanel
- **THEN** 面板向右側 slide-out（320ms ease-out）

#### Scenario: reduced-motion 時無動畫
- **WHEN** prefers-reduced-motion 啟用且使用者開啟 NodeConfigPanel
- **THEN** 面板直接顯示，無 slide-in 動畫

### Requirement: 拖拽 handle 鍵盤支援
拖拽 handle SHALL 可透過鍵盤操作：handle 可被 Tab 鍵 focus，focus 時顯示可見的 focus indicator。按方向鍵（上/下或左/右，取決於調整方向）SHALL 以 10px 增量調整面板大小。

#### Scenario: 鍵盤調整 ExecutionPanel 高度
- **WHEN** ExecutionPanel 拖拽 handle 被 focus 後按上方向鍵
- **THEN** 面板高度增加 10px

#### Scenario: 鍵盤調整 TeamLibraryPanel 寬度
- **WHEN** TeamLibraryPanel 拖拽 handle 被 focus 後按右方向鍵
- **THEN** 面板寬度增加 10px

### Requirement: useResizeHandle 自訂 hook
系統 SHALL 提供 `useResizeHandle` React hook 封裝拖拽邏輯。Hook 接受參數：`direction`（`'horizontal' | 'vertical'`）、`min`（最小值 px）、`max`（最大值 px）、`initial`（初始值 px）、`onResize`（callback function）。Hook SHALL 回傳：`handleRef`（attach 至 handle 元素）、`size`（當前值 px）、`isResizing`（boolean）。

#### Scenario: hook 基本使用
- **WHEN** 元件呼叫 `useResizeHandle({ direction: 'vertical', min: 200, max: 700, initial: 300, onResize: setHeight })`
- **THEN** 回傳 `handleRef`、`size`（初始 300）、`isResizing`（初始 false）

#### Scenario: 拖拽中狀態
- **WHEN** 使用者按住 handle 開始拖拽
- **THEN** `isResizing` 變為 true，拖拽結束後恢復為 false
