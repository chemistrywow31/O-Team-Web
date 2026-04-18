## ADDED Requirements

### Requirement: Markdown 渲染
Client SHALL 使用 react-markdown 9.x 渲染 `.md` 檔案。SHALL 支援 GitHub Flavored Markdown（GFM）擴充，包括表格、刪除線、任務清單。程式碼區塊（fenced code blocks）SHALL 使用 react-syntax-highlighter 進行語法高亮。

#### Scenario: Markdown 檔案渲染
- **WHEN** 用戶選擇一個 `.md` 檔案
- **THEN** FilePreview SHALL 使用 react-markdown 渲染內容
- **AND** GFM 表格 SHALL 正確顯示為 HTML table
- **AND** 程式碼區塊 SHALL 有語法高亮（依據語言標註）

### Requirement: PDF 渲染
Client SHALL 使用 react-pdf 9.x 渲染 `.pdf` 檔案。SHALL 以逐頁垂直捲動方式顯示所有頁面。

#### Scenario: PDF 檔案渲染
- **WHEN** 用戶選擇一個 `.pdf` 檔案
- **THEN** FilePreview SHALL 使用 react-pdf 渲染所有頁面
- **AND** 頁面 SHALL 以垂直捲動方式排列

#### Scenario: PDF 渲染失敗 fallback
- **WHEN** react-pdf 無法渲染 PDF 檔案（損壞或不支援的格式）
- **THEN** FilePreview SHALL 顯示下載按鈕，允許用戶下載原始檔案

### Requirement: 程式碼語法高亮
Client SHALL 使用 react-syntax-highlighter 15.x（Prism 引擎）渲染程式碼檔案。SHALL 使用 dark theme。支援的副檔名 SHALL 包括：`.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.go`, `.rs`, `.sh`, `.yaml`, `.yml`, `.json`, `.xml`, `.toml`。

#### Scenario: TypeScript 檔案語法高亮
- **WHEN** 用戶選擇一個 `.ts` 檔案
- **THEN** FilePreview SHALL 使用 Prism dark theme 渲染程式碼
- **AND** TypeScript 關鍵字、字串、類型 SHALL 有正確的色彩標記

#### Scenario: 未知程式語言
- **WHEN** 副檔名不在支援清單中但檔案是文字檔
- **THEN** FilePreview SHALL 以純文字模式渲染（無語法高亮）

### Requirement: 圖片直接顯示
Client SHALL 使用 `<img>` 標籤直接顯示圖片檔案。支援的格式 SHALL 包括：`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`。圖片 SHALL 自適應容器寬度，不超出預覽區域。

#### Scenario: PNG 圖片顯示
- **WHEN** 用戶選擇一個 `.png` 檔案
- **THEN** FilePreview SHALL 以 `<img>` 標籤顯示圖片
- **AND** 圖片 SHALL 自適應容器寬度

#### Scenario: SVG 安全渲染
- **WHEN** 用戶選擇一個 `.svg` 檔案
- **THEN** FilePreview SHALL 使用 `<img>` 標籤渲染（非 inline SVG）
- **AND** SVG 中的 JavaScript SHALL 不被執行

### Requirement: HTML sandboxed iframe 預覽
Client SHALL 使用 `<iframe sandbox>` 渲染 `.html` 檔案。iframe SHALL 不包含 `allow-scripts` 權限，禁止 JavaScript 執行。iframe SHALL 不包含 `allow-forms` 權限，禁止表單提交。iframe SHALL 不包含 `allow-top-navigation` 權限。

#### Scenario: HTML 檔案安全預覽
- **WHEN** 用戶選擇一個 `.html` 檔案
- **THEN** FilePreview SHALL 以 sandboxed iframe 渲染 HTML 內容
- **AND** HTML 中的 `<script>` 標籤 SHALL 不被執行
- **AND** HTML 中的 `<form>` SHALL 無法提交

### Requirement: CSV 轉 HTML table
Client SHALL 解析 `.csv` 檔案並以 HTML table 渲染。SHALL 最多顯示 1000 行。超過 1000 行時 SHALL 顯示截斷提示（例如「顯示前 1000 行，共 N 行」）。第一行 SHALL 作為表頭（thead）。

#### Scenario: CSV 檔案渲染為表格
- **WHEN** 用戶選擇一個 500 行的 `.csv` 檔案
- **THEN** FilePreview SHALL 渲染為 HTML table，第一行為表頭
- **AND** 所有 500 行 SHALL 完整顯示

#### Scenario: 大型 CSV 截斷
- **WHEN** 用戶選擇一個 5000 行的 `.csv` 檔案
- **THEN** FilePreview SHALL 渲染前 1000 行
- **AND** 表格下方 SHALL 顯示「顯示前 1000 行，共 5000 行」提示

### Requirement: 純文字與 log 顯示
Client SHALL 以 `<pre>` 元素渲染 `.txt`, `.log`, `.env` 檔案。字型 SHALL 使用 JetBrains Mono。

#### Scenario: Log 檔案渲染
- **WHEN** 用戶選擇一個 `.log` 檔案
- **THEN** FilePreview SHALL 以 `<pre>` 元素渲染，使用 JetBrains Mono 字型
- **AND** 內容 SHALL 保留原始空白和換行

### Requirement: 二進位檔案 fallback 下載
Client SHALL 對無法預覽的二進位檔案顯示下載按鈕。下載按鈕 SHALL 顯示檔案名稱和大小。

#### Scenario: 二進位檔案顯示下載按鈕
- **WHEN** 用戶選擇一個 `.zip` 檔案
- **THEN** FilePreview SHALL 顯示檔案名稱、大小、以及下載按鈕
- **AND** 點擊下載按鈕 SHALL 觸發瀏覽器下載

### Requirement: Renderer fallback 策略
FilePreview SHALL 依照以下順序選擇 renderer：
1. 副檔名 mapping 匹配 → 使用對應 renderer
2. 副檔名未知 → 嘗試以 UTF-8 解碼，成功則以純文字渲染
3. UTF-8 解碼失敗 → 顯示下載按鈕
4. 任何 renderer 渲染失敗 → fallback 至下載按鈕

#### Scenario: 未知副檔名但為文字檔
- **WHEN** 用戶選擇一個 `.dat` 檔案，內容為有效 UTF-8 文字
- **THEN** FilePreview SHALL 以純文字模式渲染

#### Scenario: 未知副檔名且為二進位
- **WHEN** 用戶選擇一個 `.dat` 檔案，內容為二進位資料
- **THEN** FilePreview SHALL 顯示下載按鈕
