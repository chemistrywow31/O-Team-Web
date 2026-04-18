## 1. Run Query API 擴展

- [ ] 1.1 修改 packages/server/src/api/runs.router.ts — GET /runs 增加 workflowId、state、limit、offset 查詢參數處理
- [ ] 1.2 實作查詢參數驗證（state 為有效 RunState、limit 正整數且 ≤ 100、offset 非負整數，使用 express-validator）
- [ ] 1.3 實作 Mongoose query 組裝（依 workflowId、state 組合 filter，排序 { createdAt: -1, _id: -1 }）
- [ ] 1.4 實作 countDocuments() 取得 total（使用相同 filter 條件）
- [ ] 1.5 回傳 `{ runs: Run[], total: number }` 格式
- [ ] 1.6 撰寫 GET /runs 整合測試（無過濾、workflowId 過濾、state 過濾、組合過濾、分頁、offset 超出範圍、參數驗證失敗）

## 2. Shared Types 擴展

- [ ] 2.1 新增 GetRunsResponse 介面 `{ runs: Run[], total: number }`（packages/shared/src/types/api.ts）
- [ ] 2.2 新增 RunsQueryParams 介面 `{ workflowId?: string, state?: RunState, limit?: number, offset?: number }`（packages/shared/src/types/api.ts）

## 3. RunStore 擴展

- [ ] 3.1 擴展 packages/client/src/stores/runStore.ts — 增加 runs: Run[]、total: number、runsLoading: boolean 狀態
- [ ] 3.2 實作 fetchRuns(params?: RunsQueryParams) action（呼叫 GET /runs API，更新 runs 和 total）
- [ ] 3.3 實作 selectRun(runId: string | null) action（設定選中的 Run，觸發 GET /runs/:runId 載入詳情）
- [ ] 3.4 撰寫 runStore 單元測試（fetchRuns、selectRun、loading 狀態）

## 4. RunList 前端 API

- [ ] 4.1 建立 packages/client/src/api/runs-api.ts — fetchRuns(params) 和 fetchRun(runId) API 函式
- [ ] 4.2 撰寫 runs-api 單元測試

## 5. RunList 元件

- [ ] 5.1 建立 packages/client/src/components/runs/RunStatusIcon.tsx — 狀態圖示元件（RunState/NodeState → 圖示字元 + 顏色）
- [ ] 5.2 建立 packages/client/src/components/runs/RunStatusIcon.module.css — 狀態圖示樣式
- [ ] 5.3 建立 packages/client/src/components/runs/RunListItem.tsx — Run 列表項目元件（狀態圖示 + runId + 選中 highlight）
- [ ] 5.4 建立 packages/client/src/components/runs/RunListItem.module.css — 列表項目 Graffiti 樣式
- [ ] 5.5 建立 packages/client/src/components/runs/RunList.tsx — Run 列表元件（依日期分組、分組標題、空狀態）
- [ ] 5.6 建立 packages/client/src/components/runs/RunList.module.css — 列表佈局樣式
- [ ] 5.7 建立 packages/client/src/components/runs/RunListFilter.tsx — 過濾控制項（state dropdown）
- [ ] 5.8 建立 packages/client/src/components/runs/RunListPagination.tsx — 分頁元件（頁碼、上一頁/下一頁）
- [ ] 5.9 建立 packages/client/src/components/runs/RunListPagination.module.css — 分頁 Graffiti 樣式

## 6. RunDetailPanel 元件

- [ ] 6.1 建立 packages/client/src/components/runs/RunMeta.tsx — Run metadata 顯示元件（runId, workflow name, state badge, duration, timestamps）
- [ ] 6.2 建立 packages/client/src/components/runs/RunMeta.module.css — metadata Graffiti 樣式
- [ ] 6.3 建立 packages/client/src/components/runs/NodeStateList.tsx — 節點狀態列表元件（依序顯示節點、狀態圖示、耗時、可展開 error message）
- [ ] 6.4 建立 packages/client/src/components/runs/NodeStateList.module.css — 節點列表 Graffiti 樣式
- [ ] 6.5 建立 packages/client/src/components/runs/RunDetailPanel.tsx — 詳情面板主元件（組合 RunMeta + NodeStateList + WorkspaceViewer）
- [ ] 6.6 建立 packages/client/src/components/runs/RunDetailPanel.module.css — 面板佈局樣式
- [ ] 6.7 實作 RunDetailPanel loading 狀態與 "Run not found" 錯誤顯示

## 7. RunsPage 與路由

- [ ] 7.1 重寫 packages/client/src/pages/RunsPage.tsx — 從 placeholder 升級為完整 RunsPage（RunList + RunDetailPanel 雙欄佈局）
- [ ] 7.2 建立 packages/client/src/pages/RunsPage.module.css — 頁面佈局樣式
- [ ] 7.3 修改 packages/client/src/App.tsx — 設定 /runs 和 /runs/:runId 巢狀路由
- [ ] 7.4 實作頁面載入時 fetchRuns 呼叫（useEffect）
- [ ] 7.5 實作 URL 參數同步（/runs/:runId 的 runId 與 runStore.selectRun 同步）

## 8. 工具函式

- [ ] 8.1 建立 packages/client/src/utils/duration.ts — formatDuration(startedAt, finishedAt) 工具函式（回傳 "Xm Ys" 或 "Xh Ym" 格式）
- [ ] 8.2 建立 packages/client/src/utils/date-group.ts — groupRunsByDate(runs) 工具函式（依本地日期分組）
- [ ] 8.3 撰寫工具函式單元測試

## 9. 驗證

- [ ] 9.1 執行所有新增單元測試，確認通過
- [ ] 9.2 執行所有新增整合測試，確認通過
- [ ] 9.3 手動測試完整流程：/runs 頁面 → 顯示 Run 列表 → 點擊 Run → 顯示 RunDetailPanel → 查看節點狀態 → 瀏覽 workspace 檔案
- [ ] 9.4 手動測試過濾功能：選擇 ERROR 過濾 → 列表只顯示 ERROR Runs → 重設為 All
- [ ] 9.5 手動測試分頁功能：翻頁導航、頁碼顯示正確
- [ ] 9.6 測試覆蓋率達到 80% 以上
