## ADDED Requirements

### Requirement: Primitive CSS custom properties（色票）
系統 SHALL 在 `:root` 中定義以下九個 primitive color tokens 作為全局 CSS custom properties：`--color-asphalt: #0D0D0D`（背景）、`--color-concrete: #1A1A1A`（Surface）、`--color-rust: #2E2E2E`（邊框）、`--color-acid: #C8FF00`（主色）、`--color-magenta: #FF2D78`（強調色 1）、`--color-cyan: #00E5FF`（強調色 2）、`--color-orange: #FF6B00`（強調色 3）、`--color-text: #E0E0E0`（主文字）、`--color-text-secondary: #888888`（次要文字）。

#### Scenario: 所有色票變數可用
- **WHEN** 任何元件使用 `var(--color-acid)`
- **THEN** 解析值為 `#C8FF00`

#### Scenario: 色票完整覆蓋九色
- **WHEN** 檢視 `:root` CSS 變數
- **THEN** 九個 `--color-*` primitive token 全部存在且值符合規格

### Requirement: Semantic CSS custom properties（語義化 token）
系統 SHALL 在 `:root` 中定義語義化 CSS tokens，映射至 primitive tokens：`--color-bg: var(--color-asphalt)`、`--color-surface: var(--color-concrete)`、`--color-border: var(--color-rust)`、`--color-primary: var(--color-acid)`、`--color-error: var(--color-magenta)`、`--color-success: var(--color-cyan)`、`--color-warning: var(--color-orange)`、`--color-info: var(--color-cyan)`。NodeState 語義化 tokens：`--color-state-running: var(--color-acid)`、`--color-state-checking: var(--color-orange)`、`--color-state-paused: var(--color-magenta)`、`--color-state-complete: var(--color-cyan)`、`--color-state-error: var(--color-magenta)`。

#### Scenario: 語義化 token 引用 primitive
- **WHEN** 元件使用 `var(--color-primary)`
- **THEN** 解析值等同於 `var(--color-acid)` 即 `#C8FF00`

#### Scenario: NodeState 語義化 token
- **WHEN** 元件使用 `var(--color-state-running)`
- **THEN** 解析值為 Acid Yellow-Green `#C8FF00`

### Requirement: 字型系統
系統 SHALL 定義三個字型 CSS custom properties：`--font-heading: 'Bebas Neue', sans-serif`（標題、節點名稱，weight 400，size 20-32px）、`--font-mono: 'JetBrains Mono', monospace`（程式碼、Terminal，weight 400/500，size 13-14px）、`--font-body: 'Inter', sans-serif`（正文、UI，weight 400/500，size 13-15px）。Google Fonts SHALL 透過 `<link>` 標籤載入，使用 `font-display: swap`。

#### Scenario: 標題使用 Bebas Neue
- **WHEN** 元素套用 `font-family: var(--font-heading)`
- **THEN** 渲染字型為 Bebas Neue（或 sans-serif fallback）

#### Scenario: 字型載入失敗降級
- **WHEN** 無網路連線導致 Google Fonts 載入失敗
- **THEN** 使用 `font-display: swap` 降級至系統 fallback 字型，不阻塞渲染

### Requirement: Spacing scale
系統 SHALL 定義 spacing CSS custom properties：`--space-xs: 4px`、`--space-sm: 8px`、`--space-md: 16px`、`--space-lg: 24px`、`--space-xl: 32px`、`--space-2xl: 48px`。

#### Scenario: 間距變數可用
- **WHEN** 元件使用 `var(--space-md)`
- **THEN** 解析值為 `16px`

### Requirement: 全局樣式重置
系統 SHALL 在全局 CSS 中設定：`html, body` 背景色為 `var(--color-bg)`、文字色為 `var(--color-text)`、字型為 `var(--font-body)`。`*` box-sizing 為 `border-box`。滾動條 SHALL 套用深色主題（`scrollbar-color` 或 `::-webkit-scrollbar` 定義）。

#### Scenario: 頁面背景為深色
- **WHEN** 應用程式載入
- **THEN** 背景色為 `#0D0D0D`（Asphalt），文字色為 `#E0E0E0`（Off-White）

### Requirement: 桌面斷點相容性
設計系統 SHALL 確保在三個桌面斷點（1280px、1440px、1920px）無佈局破壞。所有面板和 Canvas 區域 SHALL 在這三個寬度下正常顯示，不出現水平滾動或元素重疊。

#### Scenario: 1280px 最小桌面寬度
- **WHEN** 瀏覽器視窗寬度為 1280px
- **THEN** 所有面板正常顯示，Canvas 區域可用，無水平滾動

#### Scenario: 1920px 最大桌面寬度
- **WHEN** 瀏覽器視窗寬度為 1920px
- **THEN** 佈局正常延展，無異常空白或元素位移
