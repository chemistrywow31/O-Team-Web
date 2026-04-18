## ADDED Requirements

### Requirement: Disconnection banner 顯示
Client SHALL 在偵測到 Socket.IO 連線中斷時，立即顯示一個全寬度的 top banner。Banner SHALL 固定於頁面頂部（fixed position），文字為「連線中斷，重新連線中…」，背景使用警告色。

#### Scenario: 連線中斷時顯示 banner
- **WHEN** Socket.IO 觸發 `disconnect` 事件
- **THEN** 頁面頂部 SHALL 出現全寬 banner，顯示「連線中斷，重新連線中…」
- **AND** banner SHALL 使用 z-index 覆蓋在所有其他內容之上

#### Scenario: Banner 不阻擋頁面瀏覽
- **WHEN** disconnection banner 顯示中
- **THEN** 用戶 SHALL 仍可捲動和查看頁面內容
- **AND** banner SHALL 佔據固定高度（不遮擋主要內容區域）

### Requirement: 重連成功自動消失
Disconnection banner SHALL 在 Socket.IO 重連成功後自動消失。消失 SHALL 有平滑的過渡動畫（fade out 或 slide up）。

#### Scenario: 重連後 banner 自動消失
- **WHEN** Socket.IO 觸發 `connect` 事件（重連成功）
- **THEN** disconnection banner SHALL 在短暫延遲後（約 1 秒）自動消失
- **AND** 消失過程 SHALL 有過渡動畫

### Requirement: Disconnection 狀態管理
Client SHALL 在 Zustand uiStore 中管理 Socket.IO 連線狀態。SHALL 提供 `isConnected` boolean 狀態與 `setConnected` action。

#### Scenario: uiStore 追蹤連線狀態
- **WHEN** Socket.IO 連線狀態變化
- **THEN** uiStore.isConnected SHALL 反映最新的連線狀態
- **AND** 所有訂閱 isConnected 的元件 SHALL 即時更新

### Requirement: Banner 視覺風格
Disconnection banner SHALL 遵循 Graffiti 設計系統。背景色 SHALL 使用警告色（例如 `--color-warning` 或 `--color-error`），文字使用白色，字型使用 Inter。Banner 高度 SHALL 為 40-48px。

#### Scenario: Banner 符合設計系統
- **WHEN** disconnection banner 顯示
- **THEN** banner SHALL 使用 Graffiti 設計系統定義的色彩與字型
- **AND** banner SHALL 在不同螢幕寬度下保持全寬顯示

### Requirement: 重連嘗試次數顯示
Disconnection banner SHALL 在多次重連失敗後顯示重連嘗試次數（例如「連線中斷，重新連線中…（第 3 次嘗試）」）。

#### Scenario: 多次重連失敗顯示計數
- **WHEN** Socket.IO 重連失敗超過 2 次
- **THEN** banner 文字 SHALL 更新為「連線中斷，重新連線中…（第 N 次嘗試）」
- **AND** N SHALL 反映目前的重連嘗試次數
