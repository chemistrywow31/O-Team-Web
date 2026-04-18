## ADDED Requirements

### Requirement: Team Library Panel 基礎架構
CanvasPage SHALL 在左側顯示 Team Library Panel（220px 寬）。Panel SHALL 位於 Sidebar（64px）右側。Panel SHALL 顯示所有已匯入的 Team 列表。Panel 載入時 SHALL 自動從 teamStore 取得團隊資料（若尚未載入則呼叫 fetchTeams）。

#### Scenario: Panel 載入顯示團隊列表
- **WHEN** 用戶導航至 /canvas 頁面
- **THEN** 左側 Team Library Panel 顯示所有已匯入的團隊，每個團隊為一張可拖拽的卡片

#### Scenario: 無團隊時顯示空狀態
- **WHEN** 系統中沒有任何團隊
- **THEN** Panel 顯示提示訊息引導用戶至 /teams 頁面匯入團隊

### Requirement: Team Library 搜尋
Team Library Panel SHALL 在頂部包含搜尋輸入欄位。搜尋 SHALL 即時篩選（keyup 事件，無需按 Enter）。篩選 SHALL 比對團隊名稱（name）和 slug。篩選為 case-insensitive。清空搜尋欄 SHALL 恢復顯示所有團隊。

#### Scenario: 搜尋篩選團隊
- **WHEN** 用戶在搜尋欄輸入 "backend"
- **THEN** Panel 僅顯示名稱或 slug 包含 "backend" 的團隊

#### Scenario: 搜尋無結果
- **WHEN** 用戶輸入的搜尋詞無匹配
- **THEN** Panel 顯示 "No teams found" 提示

#### Scenario: 清空搜尋恢復全部
- **WHEN** 用戶清空搜尋欄
- **THEN** Panel 恢復顯示所有團隊

### Requirement: Team Card 可拖拽
Team Library Panel 中的每張 Team Card SHALL 設定 HTML5 `draggable="true"` 屬性。拖拽開始時 SHALL 在 `dataTransfer` 中設定團隊資訊（teamId、teamSlug、teamName）。拖拽時 SHALL 顯示拖拽視覺回饋（card 半透明或 ghost image）。

#### Scenario: 開始拖拽 Team Card
- **WHEN** 用戶按住 Team Card 並開始拖拽
- **THEN** 瀏覽器顯示拖拽 ghost image，dataTransfer 中包含 teamId 和 teamSlug

#### Scenario: 拖拽至 Canvas 外釋放
- **WHEN** 用戶將 Team Card 拖拽至 Canvas 以外的區域釋放
- **THEN** 不建立任何節點，無錯誤

### Requirement: Team Card 顯示內容
Team Library Panel 中的 Team Card SHALL 為精簡版（區別於 TeamsPage 的完整卡片）。Card SHALL 顯示：團隊名稱（name）、匯入來源圖示（ZIP/Git/Local）、agentCount 數字。Card SHALL 使用 Graffiti 設計系統配色。

#### Scenario: Card 顯示團隊資訊
- **WHEN** Team Library Panel 載入完成
- **THEN** 每張 Card 顯示團隊名稱、來源圖示、agent 數量

### Requirement: Panel 可收合
Team Library Panel SHALL 可收合（collapse）。收合時 SHALL 僅顯示一個展開按鈕（寬度約 32px）。展開/收合 SHALL 有平滑過渡動畫。收合狀態 SHALL 保存在 uiStore 中。

#### Scenario: 收合 Panel
- **WHEN** 用戶點擊 Panel 的收合按鈕
- **THEN** Panel 動畫收合至 32px 寬度，Canvas 佔用更多空間

#### Scenario: 展開 Panel
- **WHEN** 用戶在收合狀態下點擊展開按鈕
- **THEN** Panel 動畫展開至 220px 寬度
