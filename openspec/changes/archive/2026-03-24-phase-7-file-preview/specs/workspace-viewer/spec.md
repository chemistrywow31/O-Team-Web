## ADDED Requirements

### Requirement: WorkspaceViewer 元件
Client SHALL 提供 `WorkspaceViewer` 元件，包含左側 FileTree 面板與右側 FilePreview 面板。WorkspaceViewer SHALL 接受 `runId` prop。

#### Scenario: WorkspaceViewer 載入
- **WHEN** WorkspaceViewer 掛載且傳入 runId
- **THEN** 元件 SHALL 呼叫 `GET /api/v1/runs/:runId/workspace` 取得目錄樹
- **AND** 左側 SHALL 顯示 FileTree
- **AND** 右側 SHALL 顯示「選擇檔案以預覽」的預設提示

### Requirement: FileTree 目錄瀏覽
FileTree SHALL 以樹狀結構顯示 workspace 中的所有目錄和檔案。目錄 SHALL 可展開/收合。檔案 SHALL 可點擊選擇。選中的檔案 SHALL 有視覺高亮。

#### Scenario: 展開目錄
- **WHEN** 用戶點擊一個收合的目錄
- **THEN** 該目錄 SHALL 展開顯示其子項目
- **AND** 目錄圖示 SHALL 從收合狀態變為展開狀態

#### Scenario: 選擇檔案
- **WHEN** 用戶在 FileTree 中點擊一個檔案
- **THEN** 該檔案 SHALL 被高亮顯示
- **AND** FilePreview SHALL 載入並渲染該檔案內容

### Requirement: FilePreview 檔案預覽
FilePreview SHALL 根據檔案的 mimeType 和副檔名選擇對應的 renderer 渲染檔案內容。FilePreview props SHALL 包含：`runId`、`filePath`、`fileName`、`mimeType`、`size`。

#### Scenario: 切換預覽檔案
- **WHEN** 用戶在 FileTree 中選擇不同的檔案
- **THEN** FilePreview SHALL 卸載前一個 renderer 並載入新檔案的 renderer
- **AND** 載入過程 SHALL 顯示 loading 指示器

#### Scenario: 大檔案截斷警告
- **WHEN** FilePreview 收到 `truncated: true` 的回應
- **THEN** 預覽區域上方 SHALL 顯示警告訊息：「檔案過大，僅顯示前 50KB」
- **AND** 警告 SHALL 包含原始檔案大小資訊

### Requirement: Preview Tab 整合
ExecutionPanel SHALL 包含一個 Preview Tab（與 Terminal Tab 並列）。Preview Tab SHALL 在 workspace 中有檔案時可見。切換至 Preview Tab 時 SHALL 顯示 WorkspaceViewer。

#### Scenario: 有輸出時顯示 Preview Tab
- **WHEN** Pipeline 執行中或完成後，workspace 中有檔案
- **THEN** ExecutionPanel SHALL 顯示 Preview Tab
- **AND** 用戶可在 Terminal 與 Preview 之間切換

#### Scenario: 無輸出時隱藏 Preview Tab
- **WHEN** workspace 中無任何檔案
- **THEN** ExecutionPanel SHALL 不顯示 Preview Tab

### Requirement: FileTree 視覺設計
FileTree SHALL 遵循 Graffiti 設計系統。目錄和檔案 SHALL 有對應的圖示。縮排層級 SHALL 清楚顯示。字型 SHALL 使用 JetBrains Mono（等寬字型適合檔案名稱）。

#### Scenario: 檔案樹視覺層次
- **WHEN** FileTree 顯示多層目錄結構
- **THEN** 每一層 SHALL 有明確的縮排
- **AND** 目錄與檔案 SHALL 以不同圖示區分

### Requirement: FilePreview loading 與 error 狀態
FilePreview SHALL 在載入檔案內容時顯示 loading 指示器。SHALL 在載入失敗時顯示錯誤訊息與重試按鈕。

#### Scenario: 檔案載入中
- **WHEN** FilePreview 正在從 API 取得檔案內容
- **THEN** 預覽區域 SHALL 顯示 loading spinner 或骨架畫面

#### Scenario: 檔案載入失敗
- **WHEN** API 請求失敗（網路錯誤、server error）
- **THEN** 預覽區域 SHALL 顯示錯誤訊息
- **AND** SHALL 提供「重試」按鈕
