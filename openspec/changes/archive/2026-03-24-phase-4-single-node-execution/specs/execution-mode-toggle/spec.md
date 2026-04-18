## ADDED Requirements

### Requirement: 執行模式選擇 UI
前端 SHALL 在啟動 Run 前提供執行模式選擇 UI，讓用戶選擇 **Full-Auto**（全自動）或 **Step-by-Step**（逐步審核）模式。此選擇 SHALL 在 Canvas 頁面的 Run 啟動控制區域中呈現。

#### Scenario: 預設顯示兩種模式選項
- **WHEN** 用戶在 Canvas 頁面準備啟動 Run
- **THEN** UI 顯示 Full-Auto 和 Step-by-Step 兩個模式選項供選擇

### Requirement: Full-Auto 模式行為
選擇 Full-Auto 模式時，系統 SHALL 將所有 Workflow 節點的 `autoProceed` 設為 `true`。在此模式下，節點執行完成（exit code 0）後 SHALL 直接轉為 COMPLETE 狀態（不進入 PAUSED_FOR_REVIEW）。

#### Scenario: Full-Auto 模式下節點自動完成
- **WHEN** 以 Full-Auto 模式啟動 Run，某節點以 exit code 0 結束
- **THEN** 該節點狀態直接轉為 COMPLETE（不暫停等待審核）

### Requirement: Step-by-Step 模式行為
選擇 Step-by-Step 模式時，系統 SHALL 將所有 Workflow 節點的 `autoProceed` 設為 `false`。在此模式下，節點執行完成（exit code 0）後 SHALL 進入 PAUSED_FOR_REVIEW 狀態，等待用戶人工審核。

#### Scenario: Step-by-Step 模式下節點暫停等待審核
- **WHEN** 以 Step-by-Step 模式啟動 Run，某節點以 exit code 0 結束
- **THEN** 該節點狀態轉為 PAUSED_FOR_REVIEW，等待用戶 approve

### Requirement: 執行模式影響 Run 建立
選擇的執行模式 SHALL 在建立 Run 時（POST /api/v1/runs）反映至每個 RunNode 的 `autoProceed` 欄位。前端 SHALL 將模式選擇作為 Run 建立請求的一部分傳送至後端（body 擴展為 `{ workflowId, mode: 'full-auto' | 'step-by-step' }`），或由前端根據模式覆寫各節點的 autoProceed 設定。

#### Scenario: Full-Auto 模式下所有 RunNode 的 autoProceed 為 true
- **WHEN** 以 Full-Auto 模式建立 Run，Workflow 有 3 個節點
- **THEN** Run document 中所有 3 個 RunNode 的 autoProceed 皆為 true

#### Scenario: Step-by-Step 模式下所有 RunNode 的 autoProceed 為 false
- **WHEN** 以 Step-by-Step 模式建立 Run，Workflow 有 3 個節點
- **THEN** Run document 中所有 3 個 RunNode 的 autoProceed 皆為 false

### Requirement: 個別節點 autoProceed 覆寫
Workflow 設計時，每個節點 SHALL 可以有自己的 `autoProceed` 預設值。執行模式選擇（Full-Auto / Step-by-Step）SHALL 覆寫所有節點的 autoProceed 設定。若未來需要混合模式（部分節點自動、部分節點審核），SHALL 以節點自身的設定為準。

#### Scenario: 執行模式覆寫節點原始設定
- **WHEN** Workflow 中 node-A 的 autoProceed 原為 false，用戶選擇 Full-Auto 模式
- **THEN** Run 建立後 node-A 的 autoProceed 被覆寫為 true
