## ADDED Requirements

### Requirement: Canvas Execution Mode
Canvas SHALL 支援 Execution Mode（執行模式），當 Run 啟動後自動切換。在 Execution Mode 中，Canvas SHALL 為唯讀狀態——禁用所有節點拖拽、新增、刪除、連線操作。節點 SHALL 即時顯示對應 RunNode 的執行狀態。

#### Scenario: Run 啟動後 Canvas 切換為 Execution Mode
- **WHEN** 用戶點擊 Run 按鈕並成功建立 Run
- **THEN** Canvas 自動切換為 Execution Mode，所有編輯操作被禁用

#### Scenario: Execution Mode 中節點不可拖拽
- **WHEN** Canvas 處於 Execution Mode，用戶嘗試拖拽節點
- **THEN** 節點位置不變，拖拽操作無效

### Requirement: 節點狀態視覺回饋
在 Execution Mode 中，每個節點 SHALL 根據其 RunNode.state 顯示不同的視覺狀態。SHALL 至少包含以下視覺區分：
- PENDING: 預設外觀（灰色/暗色）
- RUNNING: 醒目動態指示（例如脈衝動畫或邊框發光，使用 --color-acid）
- COMPLETE: 成功指示（使用 --color-acid 或綠色系）
- ERROR: 錯誤指示（使用 --color-magenta 或紅色系）
- PAUSED_FOR_REVIEW: 等待審核指示（使用 --color-orange）

#### Scenario: 正在執行的節點有動態指示
- **WHEN** RunNode 狀態為 RUNNING
- **THEN** Canvas 上對應節點顯示動態視覺效果（動畫或發光），與其他狀態明確區分

#### Scenario: 節點狀態變更時即時更新視覺
- **WHEN** 收到 run:node:state 事件，某節點從 RUNNING 變為 COMPLETE
- **THEN** Canvas 上該節點的視覺狀態立即從動態指示切換為成功指示

### Requirement: ExecutionPanel 底部面板
前端 SHALL 在 Execution Mode 啟動時顯示 ExecutionPanel。面板 SHALL 定位於畫面底部，預設高度為 40vh。面板 SHALL 包含至少一個 Terminal tab。

#### Scenario: ExecutionPanel 在 Run 啟動時顯示
- **WHEN** Run 成功建立並進入 RUNNING 狀態
- **THEN** 畫面底部出現 ExecutionPanel，高度約為 40vh

#### Scenario: ExecutionPanel 不在非執行狀態顯示
- **WHEN** Canvas 處於 Design Mode（無 active run）
- **THEN** 畫面底部不顯示 ExecutionPanel

### Requirement: Terminal Tab
ExecutionPanel SHALL 包含 Terminal tab，內嵌 xterm.js 終端機元件，顯示當前選中節點的 PTY 輸出。當用戶在 Canvas 上點擊不同節點時，Terminal tab SHALL 切換為該節點的輸出。

#### Scenario: 點擊節點切換 Terminal 輸出
- **WHEN** 用戶在 Canvas 上點擊 node-B（目前顯示 node-A 的輸出）
- **THEN** Terminal tab 切換為 node-B 的 PTY 輸出

#### Scenario: 當前執行節點自動被選中
- **WHEN** 新節點開始執行（狀態變為 RUNNING）
- **THEN** Terminal tab 自動切換為該節點的 PTY 輸出

### Requirement: runStore Zustand store
前端 SHALL 實作 runStore Zustand store，管理以下狀態：`activeRun`（當前 active Run object 或 null）、`startRun(workflowId)`（呼叫 POST /runs API 並設定 activeRun）、`handleNodeStateUpdate(event)`（處理 run:node:state Socket.IO 事件更新 activeRun 中對應 node 的狀態）、`handleRunComplete(event)`（處理 run:state 事件更新 activeRun 的整體狀態）。

#### Scenario: startRun 呼叫 API 並更新 store
- **WHEN** 呼叫 runStore.startRun(workflowId)
- **THEN** store 發送 POST /api/v1/runs 請求，成功後 activeRun 被設定為回應中的 Run object

#### Scenario: handleNodeStateUpdate 更新節點狀態
- **WHEN** 收到 run:node:state 事件，nodeId 為 'node-abc'，state 為 'COMPLETE'
- **THEN** activeRun.nodes 中 nodeId 為 'node-abc' 的 RunNode 的 state 被更新為 'COMPLETE'
