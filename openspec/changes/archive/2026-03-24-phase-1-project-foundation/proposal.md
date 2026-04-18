## Why

O-Team 是一個跨團隊 AI 工作流調度平台，需要一個堅實的專案基礎架構。目前專案目錄中只有技術規格文件和 agent 定義，尚無任何可執行的程式碼。Phase 1 建立 monorepo 骨架、共用型別、資料庫 schemas、後端 API server、前端 React client、以及開發工具鏈，讓後續所有 phase 都能在穩定的基礎上開發。

## What Changes

- 建立 npm workspaces monorepo 結構（root + packages/shared + packages/server + packages/client）
- 定義 TypeScript 全端共用型別介面（Team, Workflow, WorkflowNode, WorkflowEdge, Run, RunNode, NodeState, RunState, ErrorResponse）
- 建立 MongoDB 連線與 Mongoose schemas（Team, Workflow, Run collections，含 indexes）
- 建立 Express 4.x server 基礎架構（middleware stack, error handling, CORS, validation, Socket.IO 初始化, winston logging）
- 建立 React 18 + Vite 6.x client 基礎架構（Router, Zustand store shells, Sidebar layout, Google Fonts）
- 配置 ESLint 9.x + Prettier 3.x + Vitest 3.x 開發工具鏈
- 建立 npm scripts（dev, build, start, test, lint, format）
- 建立 .env.example 與 dotenv 配置
- 建立 data/ 目錄結構（gitignored）

## Capabilities

### New Capabilities

- `monorepo-structure`: npm workspaces 三包結構（shared/server/client），build order，path aliases，npm scripts
- `shared-types`: TypeScript 全端共用型別定義（Team, Workflow, Run 及所有子型別），constants，error response 介面
- `database-schemas`: MongoDB 連線管理，Mongoose 8.x schema 定義（Team, Workflow, Run），indexes，validation rules
- `server-foundation`: Express 4.x server 骨架，middleware stack（cors, json parser, validation, error handler），Socket.IO 4.x 初始化，winston logging，health check endpoint
- `client-foundation`: React 18 + Vite 6.x client 骨架，react-router-dom 路由結構（/teams, /canvas, /runs），Zustand store shells，Sidebar layout 元件，Graffiti CSS 變數
- `dev-toolchain`: ESLint 9.x + Prettier 3.x + Vitest 3.x 配置，tsconfig 共用設定，concurrently + nodemon + tsx 開發期工具

### Modified Capabilities

(None — greenfield project, no existing specs)

## Impact

- **Code**: 建立整個 packages/ 目錄結構，約 30-40 個新檔案
- **Dependencies**: 安裝約 30 個 npm 套件（Express, Socket.IO, Mongoose, React, Vite, Zustand, xterm.js, @xyflow/react 等）
- **Database**: 需要 MongoDB 7.x 運行（預設 mongodb://127.0.0.1:27017/oteam）
- **Build System**: 建立 TypeScript 編譯鏈（shared → server/client）
- **Dev Environment**: npm run dev 可同時啟動 server + client dev servers
