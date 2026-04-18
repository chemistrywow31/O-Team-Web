## ADDED Requirements

### Requirement: AgentNode 狀態色彩映射
自訂 AgentNode 元件 SHALL 根據 NodeState 套用對應的 border 色彩：`PENDING` → `#444`、`RUNNING` → `#C8FF00`（Acid Yellow-Green）、`CHECKING` → `#FF6B00`（Spray Orange）、`PAUSED_FOR_REVIEW` → `#FF2D78`（Neon Magenta）、`COMPLETE` → `#00E5FF`（Electric Cyan）、`ERROR` → `#FF2D78`（Neon Magenta，opacity 0.8）、`SKIPPED` → `#444`（opacity 0.4）。

#### Scenario: RUNNING 節點顯示 Acid 邊框
- **WHEN** 節點狀態為 `RUNNING`
- **THEN** 節點 border 色彩為 `#C8FF00`

#### Scenario: ERROR 節點顯示半透明
- **WHEN** 節點狀態為 `ERROR`
- **THEN** 節點 border 色彩為 `#FF2D78` 且 opacity 為 0.8

#### Scenario: SKIPPED 節點顯示淡化
- **WHEN** 節點狀態為 `SKIPPED`
- **THEN** 節點 border 色彩為 `#444` 且 opacity 為 0.4

### Requirement: jitter 動畫（RUNNING 狀態）
RUNNING 狀態的 AgentNode SHALL 播放 `jitter` CSS 動畫：150ms infinite 循環，使用 `transform: translate() rotate()` 產生微幅抖動效果（位移 ±1px，旋轉 ±0.3deg）。動畫 SHALL 使用 GPU 加速（`will-change: transform`）。

#### Scenario: RUNNING 節點持續抖動
- **WHEN** 節點狀態為 `RUNNING`
- **THEN** 節點播放 jitter 動畫（150ms 循環），視覺上呈現輕微抖動

#### Scenario: 狀態從 RUNNING 變為 COMPLETE
- **WHEN** 節點狀態從 `RUNNING` 轉為 `COMPLETE`
- **THEN** jitter 動畫停止，border 色彩變為 `#00E5FF`

### Requirement: pulse 動畫（PAUSED_FOR_REVIEW 狀態）
PAUSED_FOR_REVIEW 狀態的 AgentNode SHALL 播放 `pulse` CSS 動畫：1s infinite 循環，box-shadow 在 `0 0 6px #FF2D78` 和 `0 0 18px #FF2D78, 0 0 32px #FF2D7844` 之間脈動。

#### Scenario: PAUSED_FOR_REVIEW 節點脈動發光
- **WHEN** 節點狀態為 `PAUSED_FOR_REVIEW`
- **THEN** 節點播放 pulse 動畫（1s 循環），box-shadow 呈現呼吸式發光效果

### Requirement: AgentEdge 自訂樣式
自訂 AgentEdge 元件 SHALL 使用深色線條（`#444`）作為預設樣式。當 edge 連接的 source node 狀態為 `RUNNING` 時，edge SHALL 變為 Acid Yellow-Green（`#C8FF00`）highlight。當 source node 為 `COMPLETE` 時，edge SHALL 變為 Electric Cyan（`#00E5FF`）。

#### Scenario: 預設 edge 為深色
- **WHEN** pipeline 未執行，所有節點為 `PENDING`
- **THEN** 所有 edge 線條色彩為 `#444`

#### Scenario: 執行中 edge 高亮
- **WHEN** source node 狀態為 `RUNNING`
- **THEN** 該 edge 線條色彩為 `#C8FF00`（Acid Yellow-Green）

#### Scenario: 已完成 edge 色彩
- **WHEN** source node 狀態為 `COMPLETE`
- **THEN** 該 edge 線條色彩為 `#00E5FF`（Electric Cyan）

### Requirement: 節點狀態 transition
AgentNode 的 border-color 和 opacity 變化 SHALL 使用 CSS transition（200ms ease-out），讓狀態切換有平滑的視覺過渡。

#### Scenario: 狀態切換有過渡動畫
- **WHEN** 節點從 `PENDING` 變為 `RUNNING`
- **THEN** border-color 在 200ms 內平滑過渡至新色彩
