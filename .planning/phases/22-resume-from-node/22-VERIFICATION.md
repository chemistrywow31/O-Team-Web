---
phase: 22-resume-from-node
verified: 2026-03-28T14:30:00Z
status: passed
score: 5/5 must-haves verified
re_verification: false
---

# Phase 22: Resume from Node Verification Report

**Phase Goal:** Allow creating a new run starting from any node N, reusing completed outputs from a prior run
**Verified:** 2026-03-28T14:30:00Z
**Status:** passed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | POST /runs accepts resumeFromRunId and startNodeIndex optional fields | VERIFIED | `runs.router.ts` lines 33-41: express-validator for both fields; handler destructures and passes to `RunService.createRun` at line 45-46 |
| 2 | Source run validated: all prior nodes have output.md | VERIFIED | `run-service.ts` lines 162-218: loads source run (404 if not found), checks each prior node state COMPLETE + stat(output.md), throws INCOMPLETE_SOURCE_NODES |
| 3 | New run pre-marks prior nodes COMPLETE with copied artifacts | VERIFIED | `run-service.ts` lines 282-308: iterates 0..startNodeIndex-1, calls setupContext, copies output.md via fsCopyFile, updates each node to COMPLETE with source timestamps |
| 4 | Execution begins at startNodeIndex with relayed context | VERIFIED | `run-service.ts` lines 310-315: relayOutput from N-1 to N; `workflow-runner.ts` lines 84-89: detects resumedFrom, calls startNode(run, resumedFrom.startNodeIndex) |
| 5 | Resume from here button on nodes in RunDetailPanel and execution panel | VERIFIED | `NodeStateList.tsx`: onResumeFromNode prop renders button per node; `RunDetailPanel.tsx`: wires handleResumeFromNode -> ConfirmDialog -> resumeRun store action; `NodeActions.tsx`: optional onResumeFromHere prop renders resume button for COMPLETE/ERROR nodes |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/shared/src/types/run.ts` | resumedFrom field on Run interface | VERIFIED | Line 47: `resumedFrom?: { runId: string; startNodeIndex: number }` |
| `packages/shared/src/types/api.ts` | CreateRunRequest with resume fields | VERIFIED | Lines 24-30: interface with resumeFromRunId and startNodeIndex optional fields |
| `packages/server/src/models/run.model.ts` | resumedFromSchema embedded subdocument | VERIFIED | Lines 107-113: schema definition; line 130: added to runSchema |
| `packages/server/src/services/run-service.ts` | Resume validation and artifact copying logic | VERIFIED | Lines 162-333: full resume flow (validation, copying, relay, re-fetch) |
| `packages/server/src/api/runs.router.ts` | POST /runs validators for resume params | VERIFIED | Lines 33-41: express-validator; line 45-46: destructure and pass to createRun |
| `packages/server/src/runner/workflow-runner.ts` | Pre-completed node detection and startNodeIndex jump | VERIFIED | Lines 84-89: checks resumedFrom, starts at startNodeIndex |
| `packages/client/src/lib/runs-api.ts` | createRun with resume params | VERIFIED | Lines 21-36: function signature includes resumeFromRunId and startNodeIndex, body includes both |
| `packages/client/src/stores/runStore.ts` | resumeRun store action | VERIFIED | Lines 95-111: calls createRun with resume params, sets activeRun |
| `packages/client/src/components/runs/NodeStateList.tsx` | Resume from here button per node | VERIFIED | Lines 11, 52-60: onResumeFromNode prop, button rendered per node |
| `packages/client/src/components/runs/RunDetailPanel.tsx` | Resume confirmation flow | VERIFIED | resumeNodeIndex state, handleResumeFromNode, handleResumeConfirmed, ConfirmDialog wiring, navigate("/") |
| `packages/client/src/components/runs/RunListItem.tsx` | resumedFrom display | VERIFIED | Lines 25, 53-59: reads resumedFrom, renders with i18n |
| `packages/client/src/components/runs/RunMeta.tsx` | resumedFrom info | VERIFIED | Lines 43-49: conditional render with i18n interpolation |
| `packages/client/src/components/execution/NodeActions.tsx` | Optional onResumeFromHere button | VERIFIED | Lines 16, 51, 183-192: prop, visibility logic, button render |
| `packages/client/src/i18n/en.json` | Resume i18n keys (EN) | VERIFIED | Lines 183-188: all 6 keys present |
| `packages/client/src/i18n/zh-TW.json` | Resume i18n keys (zh-TW) | VERIFIED | Lines 183-188: all 6 keys present |
| `packages/client/src/components/runs/NodeStateList.module.css` | resumeBtn styles | VERIFIED | .resumeBtn with acid green border, hover effect |
| `packages/client/src/components/runs/RunListItem.module.css` | resumedFrom styles | VERIFIED | .resumedFrom with acid green, 10px font |
| `packages/client/src/components/execution/NodeActions.css` | resume button styles | VERIFIED | .node-actions__btn--resume with acid green border, hover effect |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `runs.router.ts` | `run-service.ts` | createRun call with resume params | WIRED | Line 46: `RunService.createRun(workflowId, mode, taskName, resumeFromRunId, startNodeIndex)` |
| `run-service.ts` | `context-relay.ts` | relayOutput from N-1 to N | WIRED | Line 8: import; line 314: `relayOutput(prevNode.workingDir, startNode.workingDir, runId)` |
| `workflow-runner.ts` | RunModel | Reads resumedFrom.startNodeIndex | WIRED | Line 84: reads `run.resumedFrom`; line 87: `this.startNode(run, resumedFrom.startNodeIndex)` |
| `NodeStateList.tsx` | `runStore.ts` | resumeRun action on button click | WIRED | NodeStateList calls onResumeFromNode; RunDetailPanel wires it to handleResumeFromNode -> resumeRun store action |
| `runStore.ts` | `runs-api.ts` | createRun with resume params | WIRED | Line 103: `createRun(workflowId, mode, undefined, sourceRunId, startNodeIndex)` |
| `runs-api.ts` | POST /runs | API call with resume body fields | WIRED | Lines 28-34: apiPost with resumeFromRunId and startNodeIndex in body |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| run-resume | 22-01, 22-02 | Resume run from any node N, reusing prior outputs | SATISFIED | Full backend (validation, copying, relay, runner start) and frontend (button, dialog, store, API, metadata display) implemented |

Note: REQUIREMENTS.md does not contain a `run-resume` entry directly, but the ROADMAP references `run-resume` pointing to `openspec/changes/cli-parity-enhancements/specs/run-resume/`. Both plans declare this requirement completed, and all success criteria from the ROADMAP are satisfied.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | - | - | - | No anti-patterns found in any modified file |

### Human Verification Required

### 1. Resume from Here button visibility

**Test:** Open a completed/errored/cancelled run in Run History. Each node row in NodeStateList should show a "Resume from here" button.
**Expected:** Acid-green bordered buttons appear on every node row. Buttons do not appear for active (RUNNING/PENDING) runs.
**Why human:** Visual layout and conditional rendering based on run state requires browser verification.

### 2. Confirmation dialog content

**Test:** Click "Resume from here" on node 3 of a 5-node completed run.
**Expected:** Dialog shows "Nodes 1-3: reuse outputs. Nodes 4-5: re-execute." with correct interpolated values.
**Why human:** i18n interpolation with dynamic node counts needs visual confirmation.

### 3. End-to-end resume flow

**Test:** Complete a multi-node run, then click "Resume from here" on node 2 and confirm. Verify a new run is created, prior nodes show COMPLETE, execution starts at node 2, and user is navigated to canvas.
**Expected:** New run appears with nodes 0-1 pre-marked COMPLETE, node 2 starts executing, output.md files copied from source run, context relayed to node 2.
**Why human:** Full round-trip involving DB operations, file copying, process spawning, and navigation cannot be verified statically.

### 4. RunListItem metadata display

**Test:** After creating a resumed run, check the Run History list.
**Expected:** The resumed run shows "Resumed from {sourceRunId} @ node {N}" in acid-green text below the duration.
**Why human:** Visual styling and data correctness require browser verification.

### Gaps Summary

No gaps found. All 5 success criteria from the ROADMAP are verified in the codebase:

1. POST /runs accepts resumeFromRunId and startNodeIndex -- confirmed in router validators and handler
2. Source run validated with output.md checks -- confirmed in run-service with INCOMPLETE_SOURCE_NODES and SOURCE_RUN_NOT_FOUND errors
3. New run pre-marks prior nodes COMPLETE with copied artifacts -- confirmed via setupContext + fsCopyFile + updateOne loop
4. Execution begins at startNodeIndex with relayed context -- confirmed via relayOutput + workflow-runner resume detection
5. Resume from here button on nodes in RunDetailPanel and execution panel -- confirmed in NodeStateList, RunDetailPanel, and NodeActions

TypeScript compiles cleanly for both shared and server packages.

---

_Verified: 2026-03-28T14:30:00Z_
_Verifier: Claude (gsd-verifier)_
