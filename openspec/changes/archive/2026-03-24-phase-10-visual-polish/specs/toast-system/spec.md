## ADDED Requirements

### Requirement: Toast 資料模型
Toast 通知 SHALL 使用以下介面定義：`id`（unique string）、`type`（`'success' | 'error' | 'info' | 'warning'`）、`message`（顯示文字）、`action`（可選，包含 `label: string` 和 `onClick: () => void`，用於 undo 功能）、`autoDismiss`（number 毫秒或 false 表示不自動消失）。

#### Scenario: Toast 介面完整
- **WHEN** 建立一則 Toast 通知
- **THEN** 可指定 type、message、action、autoDismiss 所有欄位

### Requirement: Toast 自動消失時間規則
Toast 通知 SHALL 根據類型套用不同的 auto-dismiss 行為：`success` 類型 3000ms 後自動消失、`error` 類型不自動消失（persistent，需手動 dismiss）、`info` 類型 5000ms 後自動消失、`warning` 類型 5000ms 後自動消失。

#### Scenario: success Toast 3 秒後消失
- **WHEN** 一則 success Toast 被觸發
- **THEN** 該 Toast 在 3000ms 後自動從畫面移除

#### Scenario: error Toast 不自動消失
- **WHEN** 一則 error Toast 被觸發
- **THEN** 該 Toast 持續顯示，直到使用者手動點擊 dismiss 按鈕

#### Scenario: warning Toast 5 秒後消失
- **WHEN** 一則 warning Toast 被觸發
- **THEN** 該 Toast 在 5000ms 後自動從畫面移除

### Requirement: Toast 堆疊與最大數量
Toast 通知 SHALL 以堆疊方式顯示在畫面右下角。最多同時顯示 3 則 Toast。當新 Toast 進入且已達上限時，SHALL 移除最舊的非 error Toast。若所有 3 則都是 error，SHALL 移除最舊的 error Toast。

#### Scenario: 堆疊不超過 3 則
- **WHEN** 已有 3 則 Toast 顯示，第 4 則觸發
- **THEN** 最舊的非 error Toast 被移除，新 Toast 加入

#### Scenario: error Toast 優先保留
- **WHEN** 已有 2 則 error Toast 和 1 則 info Toast，新 Toast 觸發
- **THEN** info Toast 被移除（最舊的非 error），新 Toast 加入

### Requirement: Toast undo action
Toast 通知 SHALL 支援 undo action。當 `action` 欄位提供時，Toast SHALL 顯示一個可點擊的 action 按鈕（顯示 `action.label` 文字）。點擊 action 按鈕 SHALL 執行 `action.onClick` callback 並移除該 Toast。

#### Scenario: undo action 顯示與執行
- **WHEN** 一則帶有 `action: { label: '復原', onClick: undoFn }` 的 Toast 顯示
- **THEN** Toast 上顯示「復原」按鈕，點擊後執行 `undoFn` 並移除該 Toast

### Requirement: Toast 視覺樣式
Toast 通知 SHALL 使用 Graffiti 設計系統色彩：`success` 左邊框為 Electric Cyan（`#00E5FF`）、`error` 左邊框為 Neon Magenta（`#FF2D78`）、`info` 左邊框為 Electric Cyan（`#00E5FF`）、`warning` 左邊框為 Spray Orange（`#FF6B00`）。背景色為 Dark Concrete（`#1A1A1A`），文字色為 Off-White（`#E0E0E0`）。

#### Scenario: error Toast 紅色左邊框
- **WHEN** error Toast 顯示
- **THEN** 左邊框色彩為 `#FF2D78`（Neon Magenta）

### Requirement: Toast 進出動畫
Toast SHALL 以 slide-in 動畫從右側進入（300ms ease-out），以 fade-out 動畫消失（200ms ease-in）。動畫 SHALL 遵守 prefers-reduced-motion 設定。

#### Scenario: Toast 入場動畫
- **WHEN** 新 Toast 觸發
- **THEN** Toast 從右側滑入顯示（300ms）

#### Scenario: reduced-motion 時無動畫
- **WHEN** 使用者啟用 prefers-reduced-motion 且新 Toast 觸發
- **THEN** Toast 直接顯示，無滑入動畫

### Requirement: Toast helper function
系統 SHALL 提供全局可用的 `toast()` helper function，支援從 React 元件和非 React 模組（如 Socket.IO event handler）觸發 Toast。API 為：`toast.success(message)`、`toast.error(message)`、`toast.info(message)`、`toast.warning(message)`、`toast(options: ToastOptions)`。

#### Scenario: 從 Socket.IO handler 觸發 Toast
- **WHEN** Socket.IO event handler 呼叫 `toast.error('連線中斷')`
- **THEN** 畫面右下角顯示 error Toast

### Requirement: Socket 斷線 banner
系統 SHALL 在 Socket.IO 連線中斷時，於畫面頂部顯示全寬 banner，內容為「連線中斷，重新連線中…」。Banner 背景色為 Neon Magenta（`#FF2D78`），文字為 Off-White。Banner SHALL 有 `role="alert"` 屬性。Socket.IO 重新連線成功後，banner SHALL 自動消失。

#### Scenario: 斷線顯示 banner
- **WHEN** Socket.IO 連線中斷（`disconnect` 事件）
- **THEN** 頂部全寬 banner 顯示「連線中斷，重新連線中…」

#### Scenario: 重連後 banner 消失
- **WHEN** Socket.IO 重新連線成功（`connect` 事件）
- **THEN** 頂部 banner 自動消失

#### Scenario: banner 不影響佈局
- **WHEN** 斷線 banner 顯示
- **THEN** banner 使用 fixed positioning，不推移下方內容
