## ADDED Requirements

### Requirement: Node Config Panel 基礎架構
點擊 AgentNode SHALL 開啟 Node Config Panel（右側 320px float overlay）。Panel SHALL 使用 slide-in 動畫（從右側滑入）。Panel SHALL 包含關閉按鈕（X）。Panel 開啟時 SHALL 不遮擋 Team Library Panel。點擊 Canvas 空白區域或其他節點 SHALL 切換或關閉 Panel。

#### Scenario: 點擊節點開啟 Config Panel
- **WHEN** 用戶點擊一個 AgentNode
- **THEN** Node Config Panel 從右側 slide-in 顯示，內容對應該節點的 config

#### Scenario: 點擊另一個節點切換 Config Panel
- **WHEN** Node Config Panel 已開啟，用戶點擊另一個 AgentNode
- **THEN** Config Panel 內容切換為新選取節點的 config

#### Scenario: 關閉 Config Panel
- **WHEN** 用戶點擊 Config Panel 的 X 按鈕
- **THEN** Config Panel slide-out 關閉

### Requirement: Command 設定
Node Config Panel SHALL 包含 Command 文字輸入欄位。Command 欄位 SHALL 為必填（Workflow 儲存時驗證）。Command 為用戶指定的 CLI 執行指令（如 `claude --dangerously-skip-permissions`）。欄位 SHALL 使用 monospace 字型（--font-mono）。

#### Scenario: 設定 node command
- **WHEN** 用戶在 Command 欄位輸入 `claude --dangerously-skip-permissions`
- **THEN** 該節點的 config.command 更新為輸入值，workflowStore.isDirty 設為 true

#### Scenario: Command 欄位為空時顯示提示
- **WHEN** Command 欄位為空
- **THEN** 欄位顯示 placeholder 提示文字（如 "e.g., claude --dangerously-skip-permissions"）

### Requirement: Working Directory 設定
Node Config Panel SHALL 包含 Working Directory 文字輸入欄位。欄位 SHALL 為選填，空值表示使用 workspace 根目錄。

#### Scenario: 設定 workingDir
- **WHEN** 用戶在 Working Directory 欄位輸入 `/project/src`
- **THEN** 該節點的 config.workingDir 更新為 `/project/src`

#### Scenario: workingDir 為空使用預設
- **WHEN** Working Directory 欄位為空
- **THEN** 該節點的 config.workingDir 為空字串，執行時使用 workspace 根目錄

### Requirement: Read/Write Paths 設定
Node Config Panel SHALL 包含 Read Paths 和 Write Paths 設定區域。每個 path 設定 SHALL 支援多值輸入（tag-style input：輸入 path 後按 Enter 新增，點擊 X 移除）。Paths SHALL 為 glob pattern 格式。

#### Scenario: 新增 readPath
- **WHEN** 用戶在 Read Paths 輸入欄輸入 `src/**/*.ts` 並按 Enter
- **THEN** `src/**/*.ts` 作為 tag 顯示，config.readPaths 新增該值

#### Scenario: 移除 writePath
- **WHEN** 用戶點擊某個 writePath tag 的 X 按鈕
- **THEN** 該 tag 移除，config.writePaths 更新

#### Scenario: 空 paths 為預設
- **WHEN** Read Paths 和 Write Paths 均未設定任何值
- **THEN** config.readPaths 和 config.writePaths 均為空陣列

### Requirement: Timeout 設定
Node Config Panel SHALL 包含 Timeout 數字輸入欄位，單位為秒。預設值 SHALL 為 300（5 分鐘）。最小值 SHALL 為 0（0 表示無限制）。欄位 SHALL 顯示人類可讀的時間格式（如 "5m 0s"）作為輔助說明。

#### Scenario: 設定 timeout
- **WHEN** 用戶將 Timeout 設為 600
- **THEN** 該節點的 config.timeoutSeconds 更新為 600，輔助文字顯示 "10m 0s"

#### Scenario: 預設 timeout 值
- **WHEN** 新建節點
- **THEN** config.timeoutSeconds 為 300，顯示 "5m 0s"

### Requirement: Auto Proceed 設定
Node Config Panel SHALL 包含 Auto Proceed toggle 開關。Auto Proceed 為 true 時，執行完成後自動進入下一個節點。Auto Proceed 為 false 時，執行完成後暫停等待人工審核。預設 SHALL 為 false。

#### Scenario: 啟用 autoProceed
- **WHEN** 用戶開啟 Auto Proceed toggle
- **THEN** 該節點的 config.autoProceed 更新為 true

#### Scenario: 預設 autoProceed 為關閉
- **WHEN** 新建節點
- **THEN** config.autoProceed 為 false，toggle 為關閉狀態

### Requirement: Environment Variables Override 設定
Node Config Panel SHALL 包含 Environment Variables 設定區域。用戶 SHALL 可以新增 key-value pair（兩個文字欄位 + 新增按鈕）。每個 pair SHALL 可獨立刪除。Key SHALL 顯示為 UPPER_SNAKE_CASE 提示。

#### Scenario: 新增環境變數
- **WHEN** 用戶輸入 key `MODEL_NAME`、value `claude-opus-4-20250514`，點擊新增
- **THEN** config.envOverrides 新增 `{ MODEL_NAME: "claude-opus-4-20250514" }`，UI 顯示新的 key-value row

#### Scenario: 刪除環境變數
- **WHEN** 用戶點擊某個環境變數 row 的刪除按鈕
- **THEN** 該 key-value pair 從 config.envOverrides 移除

#### Scenario: 無環境變數為預設
- **WHEN** 新建節點
- **THEN** config.envOverrides 為空物件 `{}`

### Requirement: Node Label 編輯
Node Config Panel SHALL 包含 Label 文字輸入欄位（位於最上方）。Label 為節點在 Canvas 上的顯示名稱。修改 Label SHALL 即時反映在 Canvas 的 AgentNode 上。

#### Scenario: 修改 label
- **WHEN** 用戶在 Label 欄位將 "My Team" 改為 "Data Processor"
- **THEN** Canvas 上該 AgentNode 的顯示名稱即時更新為 "Data Processor"
