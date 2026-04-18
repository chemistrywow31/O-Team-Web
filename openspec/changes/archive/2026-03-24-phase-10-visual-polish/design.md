## Context

Phase 1 已在 `packages/client/src/styles/global.css` 定義基礎 Graffiti 色票 CSS custom properties 與 Google Fonts 載入。Canvas 頁面使用 @xyflow/react 渲染節點圖，但 AgentNode 和 AgentEdge 尚為預設樣式。uiStore 已定義 toasts 欄位但無實作。各面板（NodeConfigPanel、ExecutionPanel、TeamLibraryPanel）已存在但缺乏動畫和拖拽調整功能。

技術棧：React 18 + CSS Modules + Zustand 5.x + @xyflow/react 12.x。不使用 CSS-in-JS 方案。

## Goals / Non-Goals

**Goals:**

- 建立完整、一致的 Graffiti 設計系統 CSS token 層
- AgentNode 七種狀態有明確視覺區分（色彩 + 動畫）
- AgentEdge active 狀態有視覺 highlight
- 所有動畫在 prefers-reduced-motion 時完全停止
- Toast 通知系統可從任何元件觸發，支援 auto-dismiss 和 undo
- Socket 斷線有顯著的全寬 banner 提示
- 三個面板均可互動調整尺寸
- Lighthouse accessibility >= 85

**Non-Goals:**

- 不做 dark/light theme 切換（Graffiti 主題本身就是深色系）
- 不做 mobile responsive（v1 為桌面工具，僅處理 1280-1920px）
- 不做動畫設定面板（用戶不需要自訂動畫參數）
- 不做 i18n（已確定 v1 不做多語言）
- 不使用 Framer Motion 或其他動畫庫（純 CSS 動畫即可）

## Decisions

### D1: 設計 Token 分層 — Primitive + Semantic

**選擇**: 兩層 CSS custom properties：primitive tokens（原始色值 `--color-acid: #C8FF00`）+ semantic tokens（語義化 `--color-state-running: var(--color-acid)`）
**替代方案**: 單層 flat tokens、三層（primitive + semantic + component）
**理由**: 兩層足夠處理 Graffiti 設計系統的複雜度。Primitive 層直接對應設計規格的九色色票，Semantic 層處理 NodeState 對應和 UI 語義（success/error/warning/info）。第三層 component token 過度設計——元件直接引用 semantic token 即可。

### D2: 動畫實作 — 純 CSS @keyframes

**選擇**: 使用 CSS @keyframes 定義 jitter 和 pulse 動畫，透過 CSS classes 套用
**替代方案**: Framer Motion（React 動畫庫）、Web Animations API、GSAP
**理由**: jitter 和 pulse 是簡單的 transform/box-shadow 動畫，不需要 JavaScript 控制。CSS 動畫由 GPU 處理不阻塞主執行緒。prefers-reduced-motion 用一行 CSS media query 即可全局停止所有動畫，不需要 JS 邏輯。零額外依賴。

### D3: Toast 狀態管理 — uiStore 內嵌 + 獨立 helper

**選擇**: Toast 狀態存在現有 uiStore 的 toasts 陣列中，提供獨立 `toast()` helper function 供任意模組呼叫
**替代方案**: 獨立 toastStore、React Context、event bus
**理由**: uiStore 已定義 toasts 欄位，不需要新建 store。獨立 `toast()` helper（內部呼叫 `uiStore.getState().addToast()`）讓非 React 模組（如 Socket.IO event handler）也能觸發 Toast，不需要 hooks context。

### D4: 拖拽調整大小 — 自訂 useResize hook

**選擇**: 自訂 `useResizeHandle` hook，用 pointer events 追蹤拖拽
**替代方案**: react-resizable、re-resizable、CSS resize property
**理由**: 只需要兩個拖拽場景（垂直高度、水平寬度），邏輯簡單（mousedown → mousemove → mouseup + clamp min/max）。自訂 hook 可以精確控制 cursor 樣式、min/max 限制、和 Zustand store 同步。第三方庫帶入不必要的複雜度和 bundle size。

### D5: Socket 斷線 banner — Socket.IO 事件驅動

**選擇**: 監聽 Socket.IO `disconnect` / `connect` 事件，更新 uiStore 的 `isSocketConnected` 狀態，由 `ConnectionBanner` 元件條件渲染
**替代方案**: 輪詢 health endpoint、Notification API、Toast 替代
**理由**: Socket.IO 已內建 reconnect 機制和事件系統，直接監聯 `disconnect`/`connect` 最準確。全寬 top banner 比 Toast 更顯眼，適合「連線中斷」這種全局狀態。reconnect 成功後 banner 自動消失，無需手動 dismiss。

### D6: NodeConfigPanel 動畫 — CSS transform + transition

**選擇**: CSS `transform: translateX(100%)` → `translateX(0)` transition，320ms ease-out
**替代方案**: CSS animation、React mount/unmount 動畫、Framer Motion AnimatePresence
**理由**: slide-in/out 是單純的位移動畫，CSS transition 最簡潔。面板始終在 DOM 中（visibility 控制），避免 mount/unmount 的複雜度。transition 用 transform 屬性確保 GPU 加速。

## Risks / Trade-offs

- **jitter 動畫效能** → 大量 RUNNING 節點同時 jitter 可能影響效能。Mitigation: jitter 使用 `transform` 而非 `top/left`，由 GPU composite layer 處理。將 `will-change: transform` 加到 RUNNING 節點。
- **Toast 堆疊溢出** → 最多 3 則限制可能丟失訊息。Mitigation: 新 Toast 進入時移除最舊的非 error Toast。error Toast 不被自動移除（需手動 dismiss）。
- **拖拽與 Canvas 衝突** → ExecutionPanel 拖拽可能與 @xyflow/react 的 Canvas 拖拽衝突。Mitigation: 拖拽 handle 有明確的 hit area（4-8px），pointerdown 時 stopPropagation 防止事件穿透到 Canvas。
- **Lighthouse 85 分目標** → 分數受多因素影響（color contrast, ARIA attributes, focus management）。Mitigation: Phase 10 實作後立即跑 Lighthouse audit，針對扣分項逐項修復。
- **prefers-reduced-motion 全局覆蓋** → `* { animation: none !important; transition: none !important; }` 可能影響 @xyflow/react 內部動畫。Mitigation: 測試確認 @xyflow/react 核心功能（zoom, pan, node drag）在 reduced-motion 模式下仍正常。
