## ADDED Requirements

### Requirement: prefers-reduced-motion 全局支援
系統 SHALL 在全局 CSS 中定義 `@media (prefers-reduced-motion: reduce)` 規則，將所有元素的 `animation` 設為 `none !important`，`transition` 設為 `none !important`。此規則 SHALL 影響所有 CSS 動畫，包括 jitter、pulse、slide-in、Toast 進出動畫。

#### Scenario: 系統偏好減少動態時停止所有動畫
- **WHEN** 使用者作業系統設定 `prefers-reduced-motion: reduce`
- **THEN** jitter 動畫停止，pulse 動畫停止，NodeConfigPanel 無 slide-in 動畫（直接顯示），Toast 無進出動畫

#### Scenario: 正常模式動畫運作
- **WHEN** 使用者未設定 `prefers-reduced-motion`
- **THEN** 所有動畫正常播放

#### Scenario: @xyflow/react 核心功能不受影響
- **WHEN** prefers-reduced-motion 啟用
- **THEN** Canvas 的 zoom、pan、node drag 功能仍然正常運作

### Requirement: Lighthouse 可訪問性評分
應用程式 SHALL 在 Lighthouse Accessibility audit 中達到 >= 85 分。

#### Scenario: Lighthouse 審計通過
- **WHEN** 對主要頁面（/teams, /canvas, /runs）執行 Lighthouse Accessibility audit
- **THEN** 每頁分數 >= 85

### Requirement: 色彩對比度
所有文字色彩 SHALL 符合 WCAG 2.1 AA 標準的對比度要求：一般文字 >= 4.5:1、大型文字 >= 3:1。主要組合：`#E0E0E0`（Off-White）在 `#0D0D0D`（Asphalt）背景上、`#E0E0E0` 在 `#1A1A1A`（Dark Concrete）背景上、`#888888`（Gravel）在 `#1A1A1A` 背景上。

#### Scenario: 主文字對比度充足
- **WHEN** Off-White 文字（`#E0E0E0`）顯示在 Asphalt 背景（`#0D0D0D`）上
- **THEN** 對比度 >= 4.5:1

#### Scenario: 次要文字對比度充足
- **WHEN** Gravel 文字（`#888888`）顯示在 Dark Concrete 背景（`#1A1A1A`）上
- **THEN** 對比度 >= 4.5:1

### Requirement: 鍵盤導航
所有互動元素（按鈕、連結、面板控制、Toast dismiss）SHALL 可透過 Tab 鍵導航存取。Focus 狀態 SHALL 有可見的 focus indicator（outline 使用 `--color-acid` 或 `--color-cyan`）。拖拽 handle（面板大小調整）SHALL 支援鍵盤操作（箭頭鍵調整大小）。

#### Scenario: Tab 導航至 Toast dismiss 按鈕
- **WHEN** 使用者按 Tab 鍵在互動元素間導航
- **THEN** Toast 的 dismiss 按鈕可被 focus 且有可見的 focus indicator

#### Scenario: 鍵盤調整面板大小
- **WHEN** 拖拽 handle 被 focus 後按方向鍵
- **THEN** 面板大小根據方向調整（上/下或左/右各 10px 增量）

### Requirement: ARIA 標記
動態狀態變化 SHALL 使用適當的 ARIA 標記：Toast 容器 SHALL 有 `role="alert"` 或 `aria-live="polite"`。Socket 斷線 banner SHALL 有 `role="alert"`。AgentNode 的狀態 SHALL 透過 `aria-label` 描述當前狀態。面板的開合狀態 SHALL 透過 `aria-expanded` 標記。

#### Scenario: Toast 通知的螢幕閱讀器支援
- **WHEN** 新 Toast 出現
- **THEN** 螢幕閱讀器自動朗讀 Toast 訊息（透過 `aria-live` region）

#### Scenario: 節點狀態可被螢幕閱讀器讀取
- **WHEN** AgentNode 狀態為 `RUNNING`
- **THEN** 節點的 `aria-label` 包含狀態描述，如 "Agent node: team-name, status: running"
