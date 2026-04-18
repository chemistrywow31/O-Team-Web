# O-Team (Agent Office)

## What This Is

O-Team 是一個以街頭塗鴉（Street Graffiti Tagging / Urban Zine）為視覺主題的單頁網頁應用程式，允許用戶將 AI 代理團隊資料夾上傳至系統，透過拖拽式 Canvas 介面將多個團隊串接成線性 Pipeline，並由後端事務官（Orchestrator）依序以獨立 CLI 行程執行各節點，實現全程即時串流監控、檔案預覽、以及人工介入（Human-in-the-Loop）的跨團隊 AI 工作流程調度平台。

## Core Value

用戶可以將多個 AI Agent 團隊串接成 Pipeline，一鍵執行並即時監控每個節點的輸出，在關鍵節點進行人工審核與互動（Chat），確保 AI 工作流程的品質與可控性。

## Requirements

### Validated

- ✓ npm workspaces monorepo 骨架（shared/server/client） — Phase 1
- ✓ TypeScript 全端共用型別定義 — Phase 1
- ✓ MongoDB Mongoose schemas（Team, Workflow, Run） — Phase 1
- ✓ Express server 基礎架構 — Phase 1
- ✓ React + Vite client 基礎架構 — Phase 1
- ✓ ESLint + Prettier + Vitest 開發工具鏈 — Phase 1
- ✓ 上傳 AI Agent 團隊（ZIP / Git clone / Local path）並管理 — Phase 2

- ✓ 拖拽式 Canvas 建立線性 Pipeline（節點 + 連線） — Phase 3
- ✓ 節點配置（command、workingDir、readPaths、writePaths、autoProceed、timeout） — Phase 3

### Active

- [ ] Pipeline 執行（依序執行節點，node-pty spawn CLI）
- [ ] 即時 Terminal 串流（PTY stdout → 80ms buffer → Socket.IO → xterm.js）
- [ ] 節點狀態機（PENDING → RUNNING → CHECKING → COMPLETE/ERROR/PAUSED_FOR_REVIEW）
- [ ] Human-in-the-Loop 審核（approve / rerun / cancel）
- [ ] Chat Mode（PAUSED_FOR_REVIEW 時 spawn 第二個 CLI PTY 進行對話）
- [ ] 雙軌 Log（.raw.log + .clean.log）
- [ ] Workspace 檔案預覽（MD、PDF、Code、Image、HTML、CSV）
- [ ] Workspace 即時更新（fs.watch → Socket.IO → FileTree 更新）
- [ ] Run 歷史（列表 + 詳情 + workspace 查看）
- [ ] Crash Recovery（Server 重啟後恢復 RUNNING/PAUSED runs）
- [ ] Socket.IO 斷線重連 + REST log catch-up
- [ ] 街頭塗鴉視覺系統（色票、字型、節點動畫）
- [ ] Toast 系統（success/error/info/warning + undo）
- [ ] Panel 拖拽調整（ExecutionPanel 高度、TeamLibrary 寬度）

### Out of Scope

- 多用戶認證系統 — 預設為單用戶本機工具，`approvedBy` 預留欄位
- 即時多人協作 — 單用戶使用場景
- 非線性 Pipeline（DAG）— v1 只支援線性串行
- 行動裝置適配 — Desktop only（1280/1440/1920px）
- OAuth / SSO 登入 — 無認證，API key 預留
- Git SSH clone — 初始版本限 HTTPS

## Context

- **來源系統**：A-Team 生成的 AI Agent 團隊資料夾（含 CLAUDE.md + .claude/agents/）
- **部署模式**：Node.js Monolith，單一 port 同時服務 API + 前端靜態檔案
- **資料持久化**：MongoDB 7.x（teams/workflows/runs）+ 本機檔案系統（workspace/logs）
- **技術規格文件**：`o-team-technical-spec.md` — 完整的 API 設計、資料模型、前端元件結構、視覺系統

## Constraints

- **Tech Stack**: Node.js 22 LTS + TypeScript 5.x + Express 4.x + Socket.IO 4.x + React 18 + Vite 6.x + MongoDB 7.x — 已確定，不可變更
- **Monorepo**: npm workspaces（packages/shared, server, client）— 已確定結構
- **執行模式**: 線性串行（同一時間最多 1 個節點執行）— v1 限制
- **Network**: 預設 bind 127.0.0.1:3001，單用戶本機工具
- **PTY**: node-pty 1.x spawn CLI 行程，80ms batch flush
- **視覺主題**: Street Graffiti Tagging / Urban Zine — 已定義完整色票與字型

## Key Decisions

| Decision                                    | Rationale                                                         | Outcome   |
| ------------------------------------------- | ----------------------------------------------------------------- | --------- |
| Node.js Monolith（非微服務）                | 單用戶本機工具，複雜度不需要微服務                                | — Pending |
| MongoDB embedded documents（非 references） | 減少 join，workflow snapshot 確保歷史完整性                       | — Pending |
| node-pty 而非 child_process                 | 需要完整 PTY 支援（ANSI colors、互動式 CLI）                      | — Pending |
| 80ms batch flush                            | 平衡即時性與效能，避免高頻 Socket.IO emit                         | — Pending |
| 雙軌 log（raw + clean）                     | raw 保留 ANSI 供重播，clean 供搜尋與 REST API                     | — Pending |
| Workspace 共享目錄                          | 節點間透過檔案系統傳遞上下文，簡單可靠                            | — Pending |
| 4 Phase 開發計劃（A/B/C/D）                 | Foundation → Execution Flow → File Preview + Chat → Visual Polish | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):

1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):

1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---

_Last updated: 2026-03-23 after Phase 1 completion — foundation built, 39 tests passing_
