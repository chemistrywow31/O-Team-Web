## Why

O-Team 的視覺主題是街頭塗鴉（Street Graffiti Tagging / Urban Zine），但目前前端只有基礎 CSS 變數定義，缺乏完整的設計系統實作。Canvas 上的 AgentNode 和 AgentEdge 沒有狀態色彩映射和動畫，面板缺乏互動體驗（slide-in、拖拽調整大小），使用者也沒有即時回饋機制（Toast 通知、Socket 斷線提示）。Phase 10 將 Graffiti 視覺主題從 CSS 變數層級提升到完整的設計系統，加入狀態動畫、互動面板、通知系統和無障礙支援，讓 O-Team 的使用體驗符合其街頭塗鴉的品牌定位。

## What Changes

- 建立完整 Graffiti 設計系統（CSS custom properties 擴展、語義化 token、字型大小規範、spacing scale）
- 實作 AgentNode 自訂元件（七種 NodeState 對應的 border 色彩、jitter/pulse CSS 動畫）
- 實作 AgentEdge 自訂元件（深色線條 + Acid Yellow-Green highlight for active edge）
- 實作 prefers-reduced-motion 支援（所有動畫和 transition 停止）
- 建立 Toast 通知系統（右下角堆疊、最多 3 則、error persistent、success 3s auto-dismiss、undo action 支援）
- 實作 Socket 斷線全寬頂部 banner（"連線中斷，重新連線中…"，重連後自動消失）
- 實作 NodeConfigPanel slide-in 動畫（右側 320px 滑入）
- 實作 ExecutionPanel 高度拖拽調整（20-70vh）
- 實作 TeamLibraryPanel 寬度拖拽調整
- 確保 Lighthouse 可訪問性評分 >= 85
- 驗證三個桌面斷點（1280px, 1440px, 1920px）無佈局破壞

## Capabilities

### New Capabilities

- `graffiti-design-system`: 完整 CSS custom properties 設計系統——色票九色、字型三族、語義化 token（surface/border/state colors）、spacing scale、全局樣式重置
- `node-animations`: AgentNode 七種 NodeState 色彩映射（PENDING/RUNNING/CHECKING/PAUSED_FOR_REVIEW/COMPLETE/ERROR/SKIPPED），jitter 和 pulse CSS 動畫，AgentEdge 深色線條 + active highlight
- `accessibility`: prefers-reduced-motion media query 全局動畫停止、Lighthouse 可訪問性 >= 85、色彩對比度符合 WCAG AA、鍵盤導航支援
- `toast-system`: Toast 通知元件與 Zustand store 整合，支援 success/error/info/warning 四種類型，auto-dismiss 時間配置，undo action callback，最多 3 則堆疊，Socket 斷線 banner
- `resizable-panels`: ExecutionPanel 垂直拖拽調整高度（20-70vh），TeamLibraryPanel 水平拖拽調整寬度，NodeConfigPanel 右側 slide-in 動畫（320px）

### Modified Capabilities

- `client-foundation`: 擴展全局 CSS 變數為完整設計系統，升級 uiStore 加入 toast 和面板狀態管理

## Impact

- **Code**: packages/client 新增約 15-20 個檔案（CSS 模組、動畫元件、Toast 系統、拖拽 hooks），修改 5-8 個現有元件
- **Dependencies**: 無新增外部依賴（純 CSS 動畫 + React hooks 實作）
- **Performance**: CSS 動畫使用 transform/opacity 確保 GPU 加速，不影響主執行緒
- **Accessibility**: 新增 prefers-reduced-motion 全局支援，需驗證 Lighthouse 分數
