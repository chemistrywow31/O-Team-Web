## ADDED Requirements

### Requirement: Socket.IO room 管理
伺服器 SHALL 支援 Socket.IO room 訂閱機制。Client 透過 `join` 事件加入 room，透過 `leave` 事件離開 room。Run-level room 命名為 `run:{runId}`，Node-level room 命名為 `run:{runId}:node:{nodeId}`。

#### Scenario: Client 加入 Run room
- **WHEN** Socket.IO client emit `join` 帶有 `{ room: 'run:2026-03-23-001' }`
- **THEN** client 被加入 `run:2026-03-23-001` room，可接收該 room 的所有事件

#### Scenario: Client 加入 Node room
- **WHEN** Socket.IO client emit `join` 帶有 `{ room: 'run:2026-03-23-001:node:node-abc' }`
- **THEN** client 被加入該 node room，可接收該節點的 pty:output 事件

#### Scenario: Client 離開 room
- **WHEN** Socket.IO client emit `leave` 帶有 `{ room: 'run:2026-03-23-001' }`
- **THEN** client 從該 room 移除，不再接收該 room 的事件

### Requirement: pty:output 即時串流事件
伺服器 SHALL 在 PTY batch flush 時，向對應的 node room（`run:{runId}:node:{nodeId}`）emit `pty:output` 事件。事件 payload SHALL 為 `{ event: 'pty:output', nodeId: string, source: 'pty', data: string }`。

#### Scenario: PTY 輸出即時推播至 node room
- **WHEN** PTYManager flush 一筆 batch output，對應 nodeId 為 'node-abc'
- **THEN** Socket.IO 向 `run:{runId}:node:node-abc` room emit `pty:output` 事件，data 包含 batch 內容

#### Scenario: 只有加入 node room 的 client 收到 pty:output
- **WHEN** client A 加入 node-abc room，client B 只加入 run room（未加入 node room）
- **THEN** 只有 client A 收到 node-abc 的 pty:output 事件

### Requirement: run:state 狀態推播事件
伺服器 SHALL 在 Run 整體狀態變更時，向 `run:{runId}` room emit `run:state` 事件。事件 payload SHALL 包含 `{ event: 'run:state', runId: string, state: RunState, startedAt?: Date, finishedAt?: Date }`。

#### Scenario: Run 開始時推播狀態
- **WHEN** Run 從 PENDING 轉為 RUNNING
- **THEN** Socket.IO 向 run room emit `run:state` 事件，state 為 'RUNNING'，包含 startedAt

### Requirement: run:node:state 節點狀態推播事件
伺服器 SHALL 在 RunNode 狀態變更時，向 `run:{runId}` room emit `run:node:state` 事件。事件 payload SHALL 包含 `{ event: 'run:node:state', runId: string, nodeId: string, state: NodeState, errorMessage?: string, startedAt?: Date, finishedAt?: Date }`。

#### Scenario: 節點開始執行時推播狀態
- **WHEN** RunNode 從 PENDING 轉為 RUNNING
- **THEN** Socket.IO 向 run room emit `run:node:state` 事件，state 為 'RUNNING'，包含 startedAt

#### Scenario: 節點執行失敗時推播錯誤資訊
- **WHEN** RunNode 從 RUNNING 轉為 ERROR
- **THEN** Socket.IO 向 run room emit `run:node:state` 事件，state 為 'ERROR'，包含 errorMessage

### Requirement: 前端 Socket.IO 連線管理
前端 SHALL 在進入 Run 頁面或啟動 Run 時建立 Socket.IO 連線。前端 SHALL 自動 join 對應的 run room 和當前觀看的 node room。當切換觀看不同節點時，SHALL leave 舊 node room 並 join 新 node room。

#### Scenario: 前端自動加入 run room
- **WHEN** 用戶啟動 Run 或導航至 Run 詳情頁
- **THEN** 前端自動 join `run:{runId}` room

#### Scenario: 切換觀看節點時切換 room
- **WHEN** 用戶從觀看 node-A 切換至觀看 node-B
- **THEN** 前端 leave `run:{runId}:node:node-A` room，join `run:{runId}:node:node-B` room

### Requirement: xterm.js 終端機顯示
前端 SHALL 使用 xterm.js 5.x 在 ExecutionPanel 的 Terminal tab 中顯示 PTY 輸出。xterm.js 配置 SHALL 為：theme `{ background: '#0D0D0D', foreground: '#E0E0E0', cursor: '#C8FF00' }`，fontFamily `'JetBrains Mono'`，fontSize `13`，disableStdin `true`，scrollback `10000`。

#### Scenario: PTY 輸出即時渲染
- **WHEN** 前端收到 pty:output 事件
- **THEN** xterm.js 即時渲染事件中的 data 內容，包含正確的 ANSI 色彩

#### Scenario: xterm.js 不接受鍵盤輸入
- **WHEN** 用戶在 Terminal tab 中按下鍵盤
- **THEN** xterm.js 不發送任何 stdin 資料
