## Context

Phase 4/5 已實作 Pipeline 執行引擎，CLI 行程在 workspace 目錄中執行並產生輸出檔案。目前 ExecutionPanel 只顯示 xterm.js terminal 輸出，用戶無法在 UI 中瀏覽 workspace 檔案。

技術棧已確定且相關套件已在 Phase 1 安裝：react-markdown 9.x、react-pdf 9.x、react-syntax-highlighter 15.x。Server 端使用 Node.js fs 模組處理檔案操作。共用型別中已定義 `WorkspaceChangeEvent` 介面。

Workspace 根目錄位於 `DATA_ROOT/runs/{runId}/workspace/`，所有 Pipeline 節點共享此目錄（全局 workspace 設計）。

## Goals / Non-Goals

**Goals:**

- Workspace 目錄樹 API 能遞迴列出所有檔案和子目錄
- 檔案內容 API 能安全讀取任意檔案（含 path traversal 防護）
- 支援所有主要檔案格式的預覽渲染（MD, PDF, code, image, HTML, CSV, text, binary）
- 大檔案（> 5MB）安全截斷，顯示前 50KB 並提供警告
- fs.watch 即時偵測檔案變化，透過 Socket.IO 推送更新
- WorkspaceViewer 整合至 ExecutionPanel 的 Preview Tab
- FileTree 支援展開/收合目錄與檔案選擇
- 所有 API endpoints 有對應的測試

**Non-Goals:**

- 不實作檔案編輯功能（read-only preview）
- 不實作檔案上傳至 workspace
- 不實作 Git diff 或版本比較
- 不實作全文搜尋（workspace 內容搜索）
- 不實作 video/audio 媒體播放
- 不實作 workspace 權限控制（所有檔案皆可讀取）
- 不實作 Office 文件預覽（.docx, .xlsx）

## Decisions

### D1: MIME type 偵測策略 — 副檔名優先 + 內容探測 fallback

**選擇**: 先依副檔名判斷 MIME type，副檔名未知時嘗試以 UTF-8 讀取內容，成功則視為純文字，失敗則視為二進位
**替代方案**: 使用 mmmagic/file-type 等套件做 magic number 偵測
**理由**: 副檔名在絕大多數場景下足以準確判斷檔案類型（Agent 產生的檔案通常有正確副檔名）。額外安裝 native binding 套件（mmmagic）增加部署複雜度。UTF-8 探測作為 fallback 簡單且有效。

### D2: 大檔案處理策略 — 5MB 閾值 + 前 50KB 截斷

**選擇**: 檔案 > 5MB 時僅讀取前 50KB 返回，附帶 truncated flag 和原始大小資訊
**替代方案**: 完全拒絕大檔案、串流分頁讀取、無限制讀取
**理由**: 5MB 覆蓋絕大多數 Agent 輸出檔案（文字報告、程式碼、設定檔）。50KB 足以讓用戶預覽檔案開頭並判斷內容。串流分頁增加複雜度，v1 不需要。完全拒絕不友善，無限制可能導致瀏覽器記憶體問題。

### D3: PDF 渲染策略 — react-pdf 逐頁捲動

**選擇**: 使用 react-pdf 9.x 渲染 PDF，所有頁面以垂直捲動方式排列
**替代方案**: 分頁翻頁、iframe embed、PDF.js 直接使用
**理由**: react-pdf 封裝 PDF.js 提供 React 友善的 API。逐頁捲動是最直覺的閱讀體驗，不需要翻頁控制。react-pdf 已在 Phase 1 安裝。

### D4: HTML 預覽安全策略 — sandboxed iframe

**選擇**: 使用 `<iframe sandbox>` 渲染 HTML，禁止 scripts（`sandbox` 不含 `allow-scripts`）
**替代方案**: innerHTML 注入（危險）、DOMPurify 過濾、完全不預覽 HTML
**理由**: iframe sandbox 是瀏覽器原生的安全隔離機制，禁止 JavaScript 執行、form 提交、top navigation。Agent 產生的 HTML 可能包含惡意或非預期的 scripts，sandbox 確保安全。

### D5: CSV 渲染限制 — 最多 1000 行

**選擇**: CSV 解析後以 HTML table 渲染，限制顯示前 1000 行，超過顯示截斷提示
**替代方案**: 虛擬捲動（react-window）、完全載入、不限制
**理由**: 1000 行足以讓用戶理解資料結構和內容模式。完全載入大型 CSV 可能產生數萬個 DOM 元素，造成效能問題。虛擬捲動增加複雜度，v1 不需要。

### D6: 檔案系統監控 — fs.watch + debounce

**選擇**: 使用 Node.js 原生 `fs.watch` 監控 workspace 目錄，事件 debounce 200ms，透過 Socket.IO 推送 `workspace:change`
**替代方案**: chokidar（更穩定的 fs 監控）、polling（定期掃描）、client 手動重新整理
**理由**: fs.watch 是 Node.js 內建 API，無需額外依賴。Debounce 200ms 避免快速連續寫入產生大量事件。Agent 執行時檔案變化頻率中等，fs.watch 足以應付。chokidar 更穩定但增加依賴。

### D7: Renderer 選擇架構 — 副檔名 mapping + 元件 factory

**選擇**: 建立 extension → renderer 的 mapping 物件，FilePreview 元件依據 mapping 選擇對應的 renderer 元件
**替代方案**: if-else 鏈、策略模式類別
**理由**: mapping 物件直觀且易於擴充（新增檔案類型只需加一行 mapping）。元件 factory pattern 符合 React 的組合式設計。比 if-else 更易維護，比策略模式類別更 lightweight。

## Risks / Trade-offs

- **fs.watch 跨平台差異** → macOS 使用 FSEvents，Linux 使用 inotify，行為略有不同。Mitigation: 只關注 add/change/unlink 三種基本事件，忽略平台特定細節。如果穩定性不足，未來可換用 chokidar。
- **大量檔案的目錄樹效能** → workspace 中可能有 node_modules 等大量檔案。Mitigation: API 回應限制目錄深度（預設 10 層），忽略 node_modules、.git 等已知大型目錄。
- **react-pdf worker 載入** → react-pdf 需要 PDF.js worker 檔案。Mitigation: 使用 CDN 載入 worker 或將 worker 檔案打包至 client build。
- **SVG XSS 風險** → SVG 檔案可能包含嵌入的 JavaScript。Mitigation: SVG 使用 `<img>` 標籤渲染（非 inline），瀏覽器會自動阻擋 img 中的 script 執行。
- **Memory 使用** → 多個大型檔案同時預覽可能消耗記憶體。Mitigation: FilePreview 一次只渲染一個檔案，切換檔案時釋放前一個的資源。
