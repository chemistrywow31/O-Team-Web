## 1. Graffiti 設計系統

- [ ] 1.1 擴展 `packages/client/src/styles/global.css`：新增 semantic CSS tokens（`--color-bg`, `--color-surface`, `--color-border`, `--color-primary`, `--color-error`, `--color-success`, `--color-warning`, `--color-info`）映射至 primitive tokens
- [ ] 1.2 新增 NodeState semantic tokens（`--color-state-running`, `--color-state-checking`, `--color-state-paused`, `--color-state-complete`, `--color-state-error`）
- [ ] 1.3 新增 spacing scale CSS custom properties（`--space-xs` 至 `--space-2xl`）
- [ ] 1.4 新增全局深色滾動條樣式（`::-webkit-scrollbar` + `scrollbar-color`）
- [ ] 1.5 驗證 Google Fonts 載入正常（Bebas Neue, JetBrains Mono, Inter）且有 `font-display: swap`
- [ ] 1.6 撰寫設計系統 CSS token 單元測試（驗證變數存在且值正確）

## 2. AgentNode 狀態色彩與動畫

- [ ] 2.1 建立 `packages/client/src/components/canvas/AgentNode.module.css`：定義七種 NodeState 的 border-color + opacity 樣式
- [ ] 2.2 定義 `@keyframes jitter` 動畫（150ms infinite, transform translate ±1px rotate ±0.3deg）
- [ ] 2.3 定義 `@keyframes pulse` 動畫（1s infinite, box-shadow 脈動 #FF2D78）
- [ ] 2.4 修改 `AgentNode` 元件：根據 NodeState prop 套用對應 CSS class
- [ ] 2.5 新增 `will-change: transform` 至 RUNNING 狀態節點
- [ ] 2.6 新增 border-color 和 opacity 的 CSS transition（200ms ease-out）
- [ ] 2.7 撰寫 AgentNode 狀態映射單元測試（七種狀態各有正確 class）

## 3. AgentEdge 自訂樣式

- [ ] 3.1 建立 `packages/client/src/components/canvas/AgentEdge.tsx`：自訂 @xyflow/react edge 元件
- [ ] 3.2 建立 `packages/client/src/components/canvas/AgentEdge.module.css`：預設深色 `#444`，active `#C8FF00`，complete `#00E5FF`
- [ ] 3.3 根據 source node 狀態動態切換 edge 色彩
- [ ] 3.4 撰寫 AgentEdge 色彩映射單元測試

## 4. 無障礙支援

- [ ] 4.1 在 `global.css` 新增 `@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`
- [ ] 4.2 驗證 @xyflow/react zoom/pan/drag 在 reduced-motion 模式下正常運作
- [ ] 4.3 為所有互動元素新增可見 focus indicator（outline 使用 `--color-acid`）
- [ ] 4.4 為 AgentNode 新增 `aria-label` 描述節點名稱與狀態
- [ ] 4.5 為面板開合新增 `aria-expanded` 屬性
- [ ] 4.6 驗證色彩對比度：Off-White on Asphalt >= 4.5:1, Gravel on Dark Concrete >= 4.5:1
- [ ] 4.7 執行 Lighthouse Accessibility audit，確認所有主要頁面 >= 85 分
- [ ] 4.8 修復 Lighthouse audit 扣分項（如有）

## 5. Toast 通知系統

- [ ] 5.1 在 `packages/shared/src/types/` 定義 `Toast` 介面（id, type, message, action, autoDismiss）
- [ ] 5.2 擴展 uiStore：新增 `addToast`, `removeToast`, `toasts` 管理邏輯（max 3 堆疊、非 error 優先移除）
- [ ] 5.3 建立 `toast()` helper function（`toast.success()`, `toast.error()`, `toast.info()`, `toast.warning()`）
- [ ] 5.4 建立 `packages/client/src/components/ui/ToastContainer.tsx`：右下角 fixed 定位容器
- [ ] 5.5 建立 `packages/client/src/components/ui/ToastItem.tsx`：單則 Toast 元件（色彩映射、dismiss 按鈕、undo action 按鈕）
- [ ] 5.6 建立 `packages/client/src/components/ui/ToastItem.module.css`：slide-in/fade-out 動畫、Graffiti 色彩
- [ ] 5.7 實作 auto-dismiss 計時器邏輯（success 3000ms, info/warning 5000ms, error persistent）
- [ ] 5.8 為 Toast 容器新增 `aria-live="polite"` 屬性
- [ ] 5.9 撰寫 Toast 系統單元測試（auto-dismiss 時間、max 堆疊、undo action、移除邏輯）

## 6. Socket 斷線 Banner

- [ ] 6.1 擴展 uiStore：新增 `isSocketConnected` 狀態
- [ ] 6.2 建立 `packages/client/src/components/ui/ConnectionBanner.tsx`：全寬頂部 fixed banner，`role="alert"`
- [ ] 6.3 建立 `packages/client/src/components/ui/ConnectionBanner.module.css`：Neon Magenta 背景、Off-White 文字
- [ ] 6.4 在 Socket.IO 連線管理處監聽 `disconnect`/`connect` 事件並更新 uiStore
- [ ] 6.5 撰寫 ConnectionBanner 單元測試（顯示/隱藏邏輯）

## 7. 可調整面板

- [ ] 7.1 建立 `packages/client/src/hooks/useResizeHandle.ts`：自訂 hook（direction, min, max, initial, onResize）
- [ ] 7.2 實作 pointer events 拖拽邏輯（pointerdown → pointermove → pointerup + clamp）
- [ ] 7.3 實作鍵盤支援（focus + 方向鍵 10px 增量）
- [ ] 7.4 拖拽時 stopPropagation 防止事件穿透至 Canvas
- [ ] 7.5 將 `useResizeHandle` 整合至 ExecutionPanel（垂直，20vh-70vh）
- [ ] 7.6 將 `useResizeHandle` 整合至 TeamLibraryPanel（水平）
- [ ] 7.7 調整後大小同步至 uiStore（`executionPanelHeight`, `libraryPanelWidth`）
- [ ] 7.8 實作 NodeConfigPanel slide-in CSS transition（translateX, 320ms ease-out, 320px 寬度）
- [ ] 7.9 撰寫 useResizeHandle hook 單元測試
- [ ] 7.10 撰寫 NodeConfigPanel 動畫整合測試

## 8. 桌面斷點驗證

- [ ] 8.1 在 1280px 視窗寬度下手動驗證佈局完整
- [ ] 8.2 在 1440px 視窗寬度下手動驗證佈局完整
- [ ] 8.3 在 1920px 視窗寬度下手動驗證佈局完整
- [ ] 8.4 修復任何斷點下的佈局問題（如有）
