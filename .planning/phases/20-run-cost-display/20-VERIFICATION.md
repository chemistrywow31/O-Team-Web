---
phase: 20-run-cost-display
verified: 2026-03-28T21:18:00Z
status: passed
score: 5/5 must-haves verified
---

# Phase 20: Run Cost Display Verification Report

**Phase Goal:** Track and display per-node cost/duration and cumulative run totals in execution panel and run history
**Verified:** 2026-03-28T21:18:00Z
**Status:** passed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | RunNode schema includes costUsd and durationMs fields (default 0) | VERIFIED | `packages/shared/src/types/run.ts` lines 33-34: `costUsd: number; durationMs: number;` on RunNode. `packages/server/src/models/run.model.ts` lines 51-52: `costUsd: { type: Number, default: 0 }, durationMs: { type: Number, default: 0 }`. `packages/server/src/services/run-service.ts` lines 198-199: defaults set at node creation. |
| 2 | chat:complete events update RunNode cost/duration in MongoDB | VERIFIED | `packages/server/src/runner/workflow-runner.ts` lines 837-863: `persistNodeCost` method uses `$inc` for costUsd and `$set` for durationMs via `RunModel.findOneAndUpdate`. Called at line 189 (followUpPrompt) and line 551 (startNode) after `emitChatComplete`. 5 passing tests in `workflow-runner-cost.test.ts`. |
| 3 | Per-node cost/duration badge shown in execution panel | VERIFIED | `packages/client/src/components/runs/NodeStateList.tsx` lines 42, 50: `const cost = formatCost(node.costUsd)` then `{cost && <span className={styles.nodeCost}>{cost}</span>}`. Duration at line 39-41 uses `formatDurationMs(node.durationMs)` with fallback to timestamp-based duration. CSS class `.nodeCost` defined in `NodeStateList.module.css`. |
| 4 | Cumulative run cost shown in execution panel header | VERIFIED | `packages/client/src/components/execution/ExecutionPanel.tsx` lines 84-87: `totalCost` computed by reducing all node `costUsd` values. Lines 135-139: conditionally renders `<span className="execution-panel-right__total-cost">` with i18n key `execution.totalCost`. CSS style defined in `ExecutionPanel.css` line 156. |
| 5 | Total cost and duration shown in RunListItem | VERIFIED | `packages/client/src/components/runs/RunListItem.tsx` lines 21-24: computes `totalCost` and `totalDuration` by reducing node arrays. Lines 46-51: conditionally renders cost badge and prefers ms-based duration display. CSS `.cost` class defined in `RunListItem.module.css`. |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/shared/src/types/run.ts` | RunNode with costUsd and durationMs | VERIFIED | Lines 33-34: both fields present as `number` type |
| `packages/shared/src/types/events.ts` | RunNodeStateEvent with optional costUsd/durationMs | VERIFIED | Lines 15-16: `costUsd?: number; durationMs?: number;` |
| `packages/server/src/models/run.model.ts` | Mongoose schema with cost fields defaulting to 0 | VERIFIED | Lines 51-52: `costUsd: { type: Number, default: 0 }, durationMs: { type: Number, default: 0 }` |
| `packages/server/src/runner/workflow-runner.ts` | persistNodeCost with $inc for costUsd | VERIFIED | Lines 837-863: method uses `$inc: { "nodes.$.costUsd": costUsd }` and `$set: { "nodes.$.durationMs": durationMs }` |
| `packages/server/src/socket/run-events.ts` | emitNodeState accepts costUsd/durationMs | VERIFIED | Line 37: extra param includes `costUsd?: number; durationMs?: number` |
| `packages/server/src/runner/node-state-machine.ts` | TransitionMetadata with costUsd/durationMs | VERIFIED | Lines 47-48: fields added. Lines 98-103: conditionally set in `$set` update object |
| `packages/client/src/utils/format.ts` | formatCost and formatDurationMs utilities | VERIFIED | Both exported functions present with correct logic. 17 passing tests. |
| `packages/client/src/components/execution/ExecutionPanel.tsx` | Cumulative cost in header | VERIFIED | Lines 84-87 compute total, lines 135-139 render conditionally |
| `packages/client/src/components/runs/RunListItem.tsx` | Total cost and duration display | VERIFIED | Lines 21-24 compute totals, lines 46-51 render conditionally |
| `packages/client/src/components/runs/NodeStateList.tsx` | Per-node cost badge | VERIFIED | Lines 42, 50: formatCost + conditional render |
| `packages/client/src/stores/runStore.ts` | handleNodeStateUpdate propagates costUsd/durationMs | VERIFIED | Lines 116-117: conditional spread for costUsd and durationMs from event |
| `packages/server/src/__tests__/workflow-runner-cost.test.ts` | Cost persistence tests | VERIFIED | 5 tests all passing: $inc pattern, accumulation, emission, zero-cost, null safety |
| `packages/client/src/__tests__/format.test.ts` | Format utility tests | VERIFIED | 17 tests all passing: null/undefined/zero/negative/sub-cent/normal/hour edge cases |
| `packages/client/src/i18n/en.json` | Cost i18n keys | VERIFIED | `execution.totalCost` and `runs.totalCost` keys present |
| `packages/client/src/i18n/zh-TW.json` | Cost i18n keys (zh-TW) | VERIFIED | Corresponding keys present with Chinese translations |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| workflow-runner.ts | run.model.ts | `RunModel.findOneAndUpdate` with `$inc` for costUsd | WIRED | Line 843-850: `$inc: { "nodes.$.costUsd": costUsd }` directly calls RunModel |
| workflow-runner.ts | run-events.ts | `emitNodeState` with cost data | WIRED | Lines 856-859: calls emitNodeState with costUsd/durationMs after DB update |
| node-state-machine.ts | run-events.ts | emitNodeState passes costUsd/durationMs | WIRED | Line 121: `emitNodeState(runId, nodeId, toState, metadata)` where metadata includes costUsd/durationMs |
| runStore.ts | ExecutionPanel.tsx | handleNodeStateUpdate propagates cost to node state | WIRED | runStore lines 116-117 propagate costUsd/durationMs. ExecutionPanel lines 84-87 reduce from `activeRun.nodes` |
| format.ts | RunListItem.tsx | formatCost import | WIRED | Line 5: `import { formatCost, formatDurationMs } from "../../utils/format"` used at lines 23-24 |
| format.ts | NodeStateList.tsx | formatCost import | WIRED | Line 6: `import { formatCost, formatDurationMs } from "../../utils/format"` used at lines 40, 42 |
| format.ts | ExecutionPanel.tsx | formatCost import | WIRED | Line 8: `import { formatCost } from "../../utils/format"` used at line 87 |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| COST-01 | 20-01-PLAN | Per-node cost and duration tracking (RunNode fields, chat:complete persistence, Socket.IO emission) | SATISFIED | RunNode has costUsd/durationMs in shared types and Mongoose schema. persistNodeCost uses $inc for accumulation. emitNodeState carries cost data. |
| COST-02 | 20-01-PLAN | Follow-up cost accumulation ($inc operator) | SATISFIED | persistNodeCost at workflow-runner.ts:846 uses `$inc: { "nodes.$.costUsd": costUsd }`. Test verifies 0.05 + 0.02 = 0.07 accumulation. |
| COST-03 | 20-01-PLAN | Cost fields on RunNode model (default 0, included in API responses) | SATISFIED | Mongoose schema defaults to 0. run-service.ts sets 0 at node creation. API returns full RunNode objects with these fields. |
| COST-04 | 20-02-PLAN | Cost display in execution panel (per-node badge + cumulative header) | SATISFIED | ExecutionPanel.tsx shows cumulative cost in header. NodeStateList.tsx shows per-node cost badge. formatCost returns null for zero (graceful degradation). |
| COST-05 | 20-02-PLAN | Cost display in run history (total cost/duration in RunListItem) | SATISFIED | RunListItem.tsx computes totalCost/totalDuration from node array, conditionally renders cost badge. Uses formatDurationMs with fallback to timestamp-based duration. |

Note: COST-01 through COST-05 are defined in plan frontmatter `requirements:` fields. These IDs do not appear in `.planning/REQUIREMENTS.md` (which predates this feature). The requirements are traced to the OpenSpec spec at `openspec/changes/cli-parity-enhancements/specs/run-cost-display/spec.md`. All five spec requirements are satisfied.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | - | - | - | No anti-patterns found in any phase 20 files |

No TODO/FIXME/PLACEHOLDER comments, no empty implementations, no stub return values, no hardcoded empty data flowing to user-visible output found in any modified files.

### Human Verification Required

### 1. Visual appearance of cost badges

**Test:** Open the execution panel during an active run with completed nodes that have non-zero cost.
**Expected:** Acid green (#c8ff00) monospace badges appear in the header showing cumulative cost (e.g., "Total: $0.08") and next to each completed node showing per-node cost.
**Why human:** CSS color, font, and layout rendering cannot be verified programmatically.

### 2. Zero-cost graceful degradation

**Test:** View a pre-upgrade run (all nodes have costUsd=0) in both execution panel and run history.
**Expected:** No cost badge appears anywhere -- no "$0.00" or empty badge. Duration falls back to timestamp-based calculation when durationMs=0.
**Why human:** Conditional rendering behavior with real data requires visual confirmation.

### 3. Real-time cost update during execution

**Test:** Start a run and observe the execution panel while a node is executing.
**Expected:** When chat:complete fires, the node's cost badge appears/updates and the header cumulative total increments in real-time without page refresh.
**Why human:** Real-time Socket.IO event propagation and UI reactivity require live testing.

### 4. Follow-up cost accumulation display

**Test:** Execute a node, send a follow-up prompt, observe cost in execution panel.
**Expected:** After follow-up completes, the node's cost badge shows the accumulated total (not just the follow-up cost).
**Why human:** End-to-end flow through DB $inc and back to UI requires live testing.

### Gaps Summary

No gaps found. All five success criteria from ROADMAP.md are verified through actual codebase inspection:

1. **RunNode schema** -- costUsd and durationMs fields confirmed in shared types (run.ts), Mongoose schema (run.model.ts), and node creation defaults (run-service.ts).
2. **chat:complete persistence** -- persistNodeCost method uses $inc for costUsd accumulation and $set for durationMs, called from both startNode and followUpPrompt callbacks.
3. **Per-node cost badge** -- NodeStateList.tsx renders formatCost(node.costUsd) conditionally next to each node's duration.
4. **Cumulative header cost** -- ExecutionPanel.tsx reduces all node costs and renders in header via i18n key.
5. **RunListItem cost/duration** -- RunListItem.tsx computes totals from node array, renders cost badge and prefers ms-based duration.

TypeScript compiles cleanly for all three packages (shared, server -- clean; client -- pre-existing errors unrelated to phase 20). All 22 new tests pass (17 format + 5 cost persistence).

---

_Verified: 2026-03-28T21:18:00Z_
_Verifier: Claude (gsd-verifier)_
