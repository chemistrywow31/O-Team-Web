## Context

O-Team 是一個以街頭塗鴉為視覺主題的 AI 工作流調度平台。目前專案目錄只有技術規格文件（`o-team-technical-spec.md`）、D-Team agent 定義（`.claude/agents/`）、和技術棧 skills（`.claude/skills/`）。Phase 1 需要從零建立整個可執行的專案骨架。

技術棧已在規格文件中確定：Node.js 22 LTS、TypeScript 5.x、Express 4.x、Socket.IO 4.x、Mongoose 8.x、MongoDB 7.x、React 18、Vite 6.x、Zustand 5.x。

專案為單用戶本機工具，預設 bind 127.0.0.1:3001。

## Goals / Non-Goals

**Goals:**

- 建立可編譯、可運行、可測試的 monorepo 骨架
- 定義所有共用 TypeScript 型別（供後續 phase 直接使用）
- 建立 MongoDB 連線與完整 Mongoose schemas（含 indexes）
- Express server 可啟動並回應 health check
- React client 可啟動並顯示 Sidebar layout + 路由
- 開發工具鏈完整可用（lint, format, test, dev）
- npm run dev 一鍵啟動 server + client

**Non-Goals:**

- 不實作任何業務 API endpoint（Phase 2+ 負責）
- 不實作 Canvas / xterm.js / 任何 UI 互動（Phase 3+ 負責）
- 不實作 Pipeline 執行邏輯（Phase 4+ 負責）
- 不做 CI/CD pipeline 配置
- 不做 Docker 容器化

## Decisions

### D1: npm workspaces 而非 Turborepo/Nx

**選擇**: npm workspaces（原生）
**替代方案**: Turborepo（快取）、Nx（全功能 monorepo）、pnpm workspaces
**理由**: 專案規模為 3 packages，不需要 build 快取或 task graph 等複雜功能。npm workspaces 是 Node.js 22 原生支援，零額外依賴，降低工具鏈複雜度。

### D2: TypeScript path aliases 透過 tsconfig paths

**選擇**: tsconfig.json `paths` + package.json `exports`
**替代方案**: 相對路徑引用、tsconfig-paths runtime resolver
**理由**: 使用 `@shared/*` alias 讓 server 和 client 都能乾淨地引用共用型別。Vite 原生支援 tsconfig paths，Express 透過 tsx 開發期也支援。Production build 透過 TypeScript compiler 解析。

### D3: Mongoose schema 設計 — Embedded documents

**選擇**: WorkflowNode/Edge 和 RunNode 作為 embedded documents（非 references）
**替代方案**: 獨立 collections + populate()
**理由**: 規格文件已確定此設計。Workflow nodes/edges 是 workflow 的組成部分，不會獨立存取。Run 的 workflowSnapshot 確保歷史完整性。Embedded 避免 join，簡化查詢。

### D4: Server 啟動順序

**選擇**: MongoDB connect → Express + Socket.IO init → listen
**理由**: 確保 DB 連線成功後才開始接受請求。連線失敗時 server 應 exit 並報錯，而非在無 DB 狀態下運行。

### D5: Client 開發期代理

**選擇**: Vite dev server proxy `/api` → Express server
**替代方案**: CORS 跨域直連
**理由**: 開發期使用 Vite proxy 避免 CORS 問題，production 由 Express 直接 serve client build。統一 port 體驗。

### D6: CSS 策略 — CSS custom properties + modules

**選擇**: CSS custom properties（全局設計系統變數）+ CSS modules（元件樣式隔離）
**替代方案**: Tailwind CSS、styled-components、Emotion
**理由**: Graffiti 設計系統有明確的色票和字型定義，CSS custom properties 完美對應。CSS modules 提供元件級隔離且零 runtime 開銷。不需要 CSS-in-JS 的動態能力。

### D7: Store 初始化 — Zustand 空殼

**選擇**: Phase 1 建立 4 個 Zustand store 的空殼（interface + create），不實作 actions
**理由**: 建立型別定義讓後續 phase 可以直接填入邏輯，避免後續重構 store 結構。

## Risks / Trade-offs

- **node-pty 編譯依賴** → 需要 C++ build tools（node-gyp）。Phase 1 安裝 node-pty 但不使用，確保編譯環境正確。Mitigation: package.json 加入 postinstall 檢查。
- **MongoDB 版本相容** → Mongoose 8.x 需要 MongoDB 5.0+。Mitigation: server 啟動時檢查 MongoDB 版本並警告。
- **TypeScript path aliases 在 Jest/Vitest 中** → 需要額外配置 moduleNameMapper。Mitigation: Vitest workspace config 中明確設定 alias resolve。
- **Google Fonts 載入** → 開發期需要網路連線。Mitigation: 使用 `font-display: swap` 確保無網路時仍可使用 fallback 字型。
