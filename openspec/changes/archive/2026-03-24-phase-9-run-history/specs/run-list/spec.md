## ADDED Requirements

### Requirement: RunsPage 雙欄佈局
前端 SHALL 提供 /runs 頁面，採用雙欄佈局：左側為 RunList，右側為 RunDetailPanel。當未選中任何 Run 時（/runs 路由），RunList SHALL 佔據全寬。當選中 Run 時（/runs/:runId 路由），SHALL 顯示 RunList（左側固定寬度）+ RunDetailPanel（右側剩餘寬度）。

#### Scenario: /runs 路由顯示全寬列表
- **WHEN** 用戶導航至 /runs
- **THEN** 頁面顯示全寬的 RunList，無 RunDetailPanel

#### Scenario: /runs/:runId 路由顯示雙欄
- **WHEN** 用戶點擊 RunList 中的某個 Run item，URL 變為 /runs/2026-03-23-001
- **THEN** 頁面左側顯示 RunList，右側顯示該 Run 的 RunDetailPanel

#### Scenario: 從 RunDetailPanel 返回列表
- **WHEN** 用戶在 RunDetailPanel 點擊返回或導航至 /runs
- **THEN** RunDetailPanel 消失，RunList 回到全寬

### Requirement: RunList 依日期分組顯示
RunList SHALL 將 runs 依 createdAt 的本地日期分組顯示。分組標題 SHALL 為日期（如 "2026-03-23"）。組內 runs SHALL 依 createdAt 降序排列（最新在前）。最新日期的分組 SHALL 顯示在最上方。

#### Scenario: 同日多個 Runs 分組
- **WHEN** 2026-03-23 有 3 個 Runs（001, 002, 003）
- **THEN** RunList 在 "2026-03-23" 分組標題下依序顯示 003、002、001

#### Scenario: 跨日 Runs 分組
- **WHEN** 有 2026-03-23 和 2026-03-22 兩天的 Runs
- **THEN** RunList 先顯示 "2026-03-23" 分組，再顯示 "2026-03-22" 分組

#### Scenario: 無 Runs 時顯示空狀態
- **WHEN** 系統中沒有任何 Run 記錄
- **THEN** RunList 顯示空狀態提示（如 "No runs yet"）

### Requirement: Run item 狀態圖示
每個 Run item SHALL 顯示對應 RunState 的狀態圖示：COMPLETE 為綠色勾號（✓，Electric Cyan #00E5FF）、ERROR 為紅色叉號（✗，Neon Magenta #FF2D78）、CANCELLED 為灰色圈號（⊘，#666）、RUNNING 為黃色圓點（●，Acid Yellow-Green #C8FF00）、PAUSED 為洋紅暫停號（⏸，Neon Magenta #FF2D78）。Run item SHALL 同時顯示 runId。

#### Scenario: COMPLETE 狀態圖示
- **WHEN** RunList 顯示一個 state 為 COMPLETE 的 Run
- **THEN** Run item 左側顯示綠色 ✓ 圖示，旁邊顯示 runId

#### Scenario: ERROR 狀態圖示
- **WHEN** RunList 顯示一個 state 為 ERROR 的 Run
- **THEN** Run item 左側顯示紅色 ✗ 圖示

#### Scenario: RUNNING 狀態圖示
- **WHEN** RunList 顯示一個 state 為 RUNNING 的 Run
- **THEN** Run item 左側顯示黃色 ● 圖示

### Requirement: RunList 過濾控制項
RunList SHALL 提供過濾控制項，支援依 state 過濾（All / COMPLETE / ERROR / CANCELLED / RUNNING / PAUSED）。過濾變更 SHALL 即時重新查詢 API。過濾條件 SHALL 反映在 API 查詢參數中。

#### Scenario: 依 state 過濾
- **WHEN** 用戶選擇 "ERROR" 過濾器
- **THEN** RunList 僅顯示 state 為 ERROR 的 Runs，觸發 GET /runs?state=ERROR

#### Scenario: 重設過濾為 All
- **WHEN** 用戶選擇 "All" 過濾器
- **THEN** RunList 顯示所有 Runs，觸發 GET /runs（不帶 state 參數）

### Requirement: RunList 分頁
RunList SHALL 支援 offset/limit 分頁。預設每頁顯示 20 筆 Runs。SHALL 顯示目前頁碼與總頁數。SHALL 提供上一頁/下一頁導航按鈕。

#### Scenario: 分頁導航
- **WHEN** 總共有 45 筆 Runs，用戶在第 1 頁
- **THEN** 顯示 "1 / 3" 頁碼，下一頁按鈕啟用，上一頁按鈕停用

#### Scenario: 翻頁查詢
- **WHEN** 用戶點擊下一頁按鈕
- **THEN** 觸發 GET /runs?offset=20&limit=20，RunList 更新為第 2 頁內容

#### Scenario: 最後一頁
- **WHEN** 用戶在最後一頁
- **THEN** 下一頁按鈕停用

### Requirement: RunList 選中狀態
用戶點擊 Run item 時，該 item SHALL 呈現選中狀態（highlight 背景色）。選中 SHALL 觸發 URL 導航至 /runs/:runId。

#### Scenario: 點擊 Run item
- **WHEN** 用戶點擊 runId 為 "2026-03-23-002" 的 Run item
- **THEN** 該 item 呈現 highlight 背景，URL 變為 /runs/2026-03-23-002，右側顯示 RunDetailPanel
