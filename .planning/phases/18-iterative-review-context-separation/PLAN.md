# Phase 18: Iterative Node Review & Context Separation

## Goal

在 Step-by-Step（非自動）模式下，每個節點（包含最後一個）在批准前都支援多輪互動，使用者可持續與 AI 對話、反覆更新 handoff 文件，直到滿意後批准。批准後將 handoff 文件交付給下一個節點。同時修正 output.md 搶佔團隊原有工作紀錄的問題。

## 問題分析

### P1: 最後節點不支援互動審核

**現狀**: `workflow-runner.ts` handleNodeExit L647-651
```typescript
if (isLastNode) {
  // Last node: auto-complete (no review needed — nothing to proceed to)
  await transitionNode(runId, nodeId, "CHECKING", "COMPLETE", { finishedAt });
  await this.advanceToNextNode(runId, nodeIndex, totalNodes);
}
```
最後節點的 `!autoProceed` 被忽略，直接 auto-complete，無法進行多輪互動。

**修正**: 最後節點 `!autoProceed` 時也應進入 `PAUSED_FOR_REVIEW`，讓使用者審核後手動批准完成。

### P2: output.md 搶佔團隊原有工作

**現狀**: `command-assembler.ts` L11-16
```typescript
export const PROMPT_SUFFIX_WITH_CONTEXT =
  "Read `context/input.md` — it contains output from the previous team in the pipeline.\n\nWrite your conclusions and deliverables to `output.md` in the current directory.";

export const PROMPT_SUFFIX_NO_CONTEXT =
  "Write your conclusions and deliverables to `output.md` in the current directory.";
```
AI 被指示把所有結果寫入 output.md，導致它不做原本的工作（寫 code、寫技術文件到各自的檔案），而是全部塞進 output.md。

**修正**: output.md 應該是額外的 handoff 摘要，不是主要工作產出。Prompt 需要明確分離：
1. 團隊先做自己的本職工作（該寫 code 寫 code、該寫文件寫文件）
2. 完成後額外寫一份 output.md 摘要，作為交接給下游的 context

### P3: 多輪互動中的 context 更新

**現狀**: follow-up prompt 機制已存在（`followUpPrompt()` 方法），但：
- 每次 follow-up 都重新帶 "Write to output.md" suffix
- 沒有明確的「預覽 handoff → 修改 → 再預覽」迴圈
- 使用者看不到 output.md 目前的內容

**修正**:
- Follow-up prompts 應包含 "review and update output.md based on our discussion" 指示
- 前端可提供「預覽交接文件」的能力（透過 Workspace File Preview，已有基礎建設）

---

## 設計方案

### Change 1: 最後節點進入 PAUSED_FOR_REVIEW

**File**: `packages/server/src/runner/workflow-runner.ts`

修改 `handleNodeExit()` 中 `exitCode === 0 && !autoProceed` 分支：

```typescript
// BEFORE (current)
} else if (exitCode === 0 && !autoProceed) {
  const isLastNode = nodeIndex + 1 >= totalNodes;
  if (isLastNode) {
    await transitionNode(runId, nodeId, "CHECKING", "COMPLETE", { finishedAt });
    await this.advanceToNextNode(runId, nodeIndex, totalNodes);
  } else {
    await transitionNode(runId, nodeId, "CHECKING", "PAUSED_FOR_REVIEW", { finishedAt });
    // relay output... pause run...
  }
}

// AFTER (proposed)
} else if (exitCode === 0 && !autoProceed) {
  // All step-by-step nodes pause for review, including the last node
  await transitionNode(runId, nodeId, "CHECKING", "PAUSED_FOR_REVIEW", { finishedAt });

  // Relay output to next node if not last (context ready for when next node starts)
  const isLastNode = nodeIndex + 1 >= totalNodes;
  if (!isLastNode) {
    // ... existing relay logic ...
  }

  // Pause the run
  await RunModel.updateOne({ runId }, { $set: { state: "PAUSED" } });
  emitRunState(runId, "PAUSED", { finishedAt });
}
```

**`approveNode()`** 已能正確處理最後節點 — `advanceToNextNode()` 偵測 `nextIndex >= totalNodes` 時會 complete run 並 cleanup。無需修改。

### Change 2: 分離 Prompt Suffix — 做本職工作 + 額外寫 handoff

**File**: `packages/server/src/runner/command-assembler.ts`

```typescript
// NEW: Separated prompt suffixes

/** For first node (no upstream context) */
export const PROMPT_SUFFIX_NO_CONTEXT =
  "Do your work as you normally would — write code, documentation, and files " +
  "to the appropriate locations.\n\n" +
  "When finished, ADDITIONALLY write a concise handoff summary to `output.md` " +
  "in the current directory. This summary will be passed as context to the next " +
  "team in the pipeline. Include: what was done, key decisions, and anything " +
  "the next team needs to know.";

/** For subsequent nodes (has upstream context) */
export const PROMPT_SUFFIX_WITH_CONTEXT =
  "Read `context/input.md` first — it contains the handoff summary from the " +
  "previous team in the pipeline.\n\n" +
  "Do your work as you normally would — write code, documentation, and files " +
  "to the appropriate locations.\n\n" +
  "When finished, ADDITIONALLY write a concise handoff summary to `output.md` " +
  "in the current directory. This summary will be passed as context to the next " +
  "team in the pipeline. Include: what was done, key decisions, and anything " +
  "the next team needs to know.";

/** For the LAST node (no downstream — no output.md needed) */
export const PROMPT_SUFFIX_LAST_NODE =
  "Do your work as you normally would — write code, documentation, and files " +
  "to the appropriate locations.";

/** For the LAST node with upstream context */
export const PROMPT_SUFFIX_LAST_NODE_WITH_CONTEXT =
  "Read `context/input.md` first — it contains the handoff summary from the " +
  "previous team in the pipeline.\n\n" +
  "Do your work as you normally would — write code, documentation, and files " +
  "to the appropriate locations.";
```

**assembleCommand()** 需要新增 `isLastNode` 參數：

```typescript
export function assembleCommand(
  autoProceed: boolean,
  prompt?: string,
  hasUpstreamContext: boolean = true,
  isLastNode: boolean = false,
): string {
  let suffix: string;
  if (isLastNode) {
    suffix = hasUpstreamContext ? PROMPT_SUFFIX_LAST_NODE_WITH_CONTEXT : PROMPT_SUFFIX_LAST_NODE;
  } else {
    suffix = hasUpstreamContext ? PROMPT_SUFFIX_WITH_CONTEXT : PROMPT_SUFFIX_NO_CONTEXT;
  }
  // ... rest unchanged
}
```

**呼叫端需配合傳入 isLastNode**：
- `startNode()` (L452): 已知 nodeIndex 和 totalNodes
- `followUpPrompt()` (L148): 需查 nodeIndex 和 totalNodes

### Change 3: Follow-up Prompt 的 Handoff 更新指示

**File**: `packages/server/src/runner/command-assembler.ts`

新增 follow-up 專用 suffix：

```typescript
/** Follow-up prompt suffix — instructs updating the handoff doc */
export const PROMPT_SUFFIX_FOLLOWUP =
  "Based on this follow-up, continue your work and update `output.md` " +
  "with any changes to the handoff summary.";

/** Follow-up for last node — no output.md needed */
export const PROMPT_SUFFIX_FOLLOWUP_LAST =
  "Based on this follow-up, continue your work.";
```

或者更簡潔：在 `followUpPrompt()` 中，根據是否為最後節點決定是否附加 output.md 更新指示。

### Change 4: 前端 — 最後節點顯示互動控件

**File**: `packages/client/src/components/chat/ChatTab.tsx`

目前 `showInput = isPaused && !isAutoProceed` 已能正確顯示（因為最後節點改為進入 PAUSED_FOR_REVIEW 後，isPaused 自然為 true）。

**需要新增的 UI 差異**：
- 最後節點的 Approve 按鈕文字改為「Complete」或「完成」而非「Approve & Continue」
- 可在 Chat UI 上方顯示節點位置指示（例如 "Node 3/3 (Final)"）

**File**: `packages/client/src/components/chat/ChatInput.tsx` 或 ChatTab

```typescript
const isLastNode = activeRun
  ? activeRun.nodes.findIndex(n => n.id === nodeId) === activeRun.nodes.length - 1
  : false;

// Approve button label
const approveLabel = isLastNode ? t("chat.complete") : t("chat.approve");
```

### Change 5: (Optional) Handoff 預覽

**沒有新 UI 元件需求** — 現有的 Workspace File Preview（Phase 7）已能瀏覽節點工作目錄下的所有檔案，包含 output.md。使用者可隨時切到 Preview tab 查看 output.md 內容。

如果需要更便捷的方式，可在 ChatTab 中加一個「Preview Handoff」按鈕，點擊後在 side panel 顯示 output.md 的內容。但這屬於 nice-to-have。

---

## 影響範圍

### Backend (3 files)

| File | Change | Impact |
|------|--------|--------|
| `runner/workflow-runner.ts` | handleNodeExit: 移除 last-node auto-complete 特殊邏輯 | Low risk — approveNode 已正確處理 last-node |
| `runner/workflow-runner.ts` | startNode + followUpPrompt: 傳入 isLastNode 參數 | Low risk — 新增參數 |
| `runner/command-assembler.ts` | 重寫 prompt suffixes, 新增 isLastNode 參數 | Medium risk — 改變 AI 行為需驗證 |

### Frontend (2 files)

| File | Change | Impact |
|------|--------|--------|
| `components/chat/ChatTab.tsx` | 最後節點 Approve 按鈕文字差異 | Low risk |
| `i18n/en.json` + `zh-TW.json` | 新增 translation keys | Low risk |

### Shared Types (0 changes)

不需要修改 shared types — 現有的 NodeState、RunState 已足夠。

---

## 驗證標準

1. **最後節點多輪互動**: Step-by-step 模式下，最後一個節點執行完成後進入 PAUSED_FOR_REVIEW，使用者可送出 follow-up prompts 多輪互動，批准後 run 才 COMPLETE
2. **團隊正常工作**: AI 先做自己的本職工作（寫 code、文件等），完成後額外寫 output.md handoff 摘要
3. **最後節點不寫 output.md**: 最後節點的 prompt 不包含 output.md 指示（因為沒有下游）
4. **Context relay 不變**: 中間節點批准後，output.md 仍正確 relay 到下游 context/input.md
5. **Auto-proceed 不受影響**: autoProceed=true 的節點行為完全不變
6. **前端正確顯示**: 最後節點的 Approve 按鈕顯示「Complete」，中間節點顯示「Approve」

---

## 執行計劃

### Sprint 1: Backend — Last Node Review + Prompt Separation (est. 2-3 hr)

**Task 1.1**: 修改 `command-assembler.ts`
- 重寫四組 prompt suffix（no-context, with-context, last-node, last-node-with-context）
- 新增 follow-up suffix（with/without output.md）
- `assembleCommand()` 新增 `isLastNode` 參數
- 更新單元測試

**Task 1.2**: 修改 `workflow-runner.ts`
- `handleNodeExit()`: 移除 last-node auto-complete, 統一進入 PAUSED_FOR_REVIEW
- `startNode()`: 計算 isLastNode 傳入 assembleCommand
- `followUpPrompt()`: 計算 isLastNode 傳入 assembleCommand
- 更新單元測試

### Sprint 2: Frontend — UI Adaptations + i18n (est. 1 hr)

**Task 2.1**: ChatTab 最後節點差異
- Approve 按鈕文字根據 isLastNode 切換
- 新增 i18n keys (EN + zh-TW)

**Task 2.2**: (Optional) Handoff 預覽增強
- ChatTab 加入 "Preview Handoff" 按鈕連結到 Workspace Preview
- 或直接利用現有 Preview tab

### Sprint 3: Integration Testing (est. 1 hr)

- 2 節點 pipeline step-by-step: 驗證中間節點多輪互動 + output.md relay
- 2 節點 pipeline: 驗證最後節點多輪互動 + Complete 功能
- 3 節點 pipeline auto-proceed: 驗證 auto-proceed 行為不受影響
- 單節點 pipeline step-by-step: 驗證唯一節點可多輪互動並 Complete
- 驗證 AI 不再只寫 output.md — 應產出其他工作檔案

---

## Depends On

- Phase 8 (Chat Mode) — 基礎 chat 互動架構
- Phase 14 (Pipeline Auto-Config) — prompt-centric config + context relay
- Phase 16 (Chat-First Execution) — chat-first execution 架構

## Requirements Traceability

| Requirement | Source |
|---|---|
| Multi-round review per node | User request (2026-03-26) |
| Last node multi-round support | User request (2026-03-26) |
| output.md as handoff-only | User request (2026-03-26) — fix for teams' normal work being displaced |
| Context relay on approval | Existing: FLOW-02, context-relay module |
