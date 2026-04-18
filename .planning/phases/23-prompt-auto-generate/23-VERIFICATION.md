---
phase: 23-prompt-auto-generate
verified: 2026-03-28T22:35:00Z
status: passed
score: 5/5 must-haves verified
---

# Phase 23: Prompt Auto-Generate Verification Report

**Phase Goal:** AI-assisted prompt generation for workflow nodes based on objective, team capabilities, and pipeline context
**Verified:** 2026-03-28T22:35:00Z
**Status:** passed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | `POST /workflows/:workflowId/generate-prompts` generates contextual prompts via claude -p | VERIFIED | Route registered at `workflows.router.ts:64`, handler calls `PromptGenService.generatePrompts()` which spawns `claude -p` via `execFile` at `prompt-gen-service.ts:146-153`. Returns `{ prompts }` JSON response. |
| 2 | "Auto-generate prompt" button in NodeConfigPanel | VERIFIED | Button at `NodeConfigPanel.tsx:153-163` with `data-testid="generate-prompt-btn"`, calls `generateNodePrompt(selectedNodeId)` from workflowStore, shows "Generating..." when `isGenerating` is true. CSS styling via `config-panel__generate-btn` class in `NodeConfigPanel.css:241-264`. |
| 3 | "Generate All Prompts" button in canvas toolbar | VERIFIED | Button at `Toolbar.tsx:154-162` with `data-testid="generate-all-btn"`, calls `generateAllPrompts()` from workflowStore, disabled when `isGenerating || isLoading || !currentWorkflow`. Shows "Generating..." during generation. |
| 4 | Generated prompts shown for user review before saving | VERIFIED | Both `generateNodePrompt` (workflowStore:247) and `generateAllPrompts` (workflowStore:270) call `updateNodeConfig(nodeId, { prompt: result.prompt })` which sets local state with `isDirty: true` but does NOT call `updateWorkflow()` (the API save). User must explicitly click Save to persist. Prompts populate the existing textarea in NodeConfigPanel. |
| 5 | Handles edge cases: no objective, missing CLAUDE.md, generation failure | VERIFIED | **No objective:** `prompt-gen-service.ts:61-66` throws `ServiceError("NO_OBJECTIVE", ..., 400)` when workflow has no name/description and no override objective. Router returns 400 with error JSON. **Missing CLAUDE.md:** `prompt-gen-service.ts:95-103` uses try/catch with fallback string "No team instructions available." when team not found or `claudeMdFull` is empty. **Generation failure:** `prompt-gen-service.ts:160-164` and `187-197` catch parse errors and subprocess failures, throwing `ServiceError("GENERATION_FAILED", ..., 500)`. Frontend shows error toast via `useUIStore.getState().addToast()`. All 14 unit tests pass covering these scenarios. |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/server/src/services/prompt-gen-service.ts` | PromptGenService with assembleMetaPrompt and generatePrompts methods | VERIFIED | 368 lines. Exports `PromptGenService` class with `generatePrompts`, `assembleMetaPrompt`, `resolveTopologicalOrder` (static), `determinePosition` (private static). Uses `execFile` via `child_process` for claude -p spawning. |
| `packages/server/src/api/workflows.router.ts` | POST /workflows/:workflowId/generate-prompts endpoint | VERIFIED | Route at line 64 with express-validator validation for `workflowId` (isMongoId), `nodeIds` (optional array), `objective` (optional string). Calls `PromptGenService.generatePrompts()`, returns `{ prompts }`. |
| `packages/server/src/services/__tests__/prompt-gen-service.test.ts` | Unit tests for PromptGenService | VERIFIED | 415 lines. 14 tests covering assembleMetaPrompt (4 tests), generatePrompts (8 tests), resolveTopologicalOrder (2 tests). All pass. |
| `packages/client/src/lib/workflows-api.ts` | generatePrompts API function | VERIFIED | Function at line 109 with `GeneratePromptsRequest`/`GeneratePromptsResponse` types. Calls `apiPost` to `/workflows/${workflowId}/generate-prompts`. |
| `packages/client/src/stores/workflowStore.ts` | generateNodePrompt and generateAllPrompts store actions | VERIFIED | `isGenerating` state (line 32/62), `generateNodePrompt` (line 236-255), `generateAllPrompts` (line 257-280). Both use toast feedback and set `isGenerating` flag. |
| `packages/client/src/components/canvas/NodeConfigPanel.tsx` | Auto-generate prompt button below prompt textarea | VERIFIED | Button at line 153-163 with correct store bindings (line 28-29). |
| `packages/client/src/components/canvas/Toolbar.tsx` | Generate All Prompts button in toolbar | VERIFIED | Button at line 154-162 between "Save as Template" and `<RunControls />` with correct store bindings (line 38-39). |
| `packages/client/src/i18n/en.json` | i18n keys for generate UI | VERIFIED | 9 keys added: canvas.generatePrompt, generatePromptTooltip, generateAllPrompts, generateAllPromptsTooltip, generating, generatedPrompts, allNodesHavePrompts, saveFirstToGenerate, noNodesForGeneration. |
| `packages/client/src/i18n/zh-TW.json` | zh-TW translations for generate UI | VERIFIED | 9 matching keys with Chinese translations. |
| `packages/client/src/components/canvas/NodeConfigPanel.css` | CSS for generate button | VERIFIED | `config-panel__generate-btn` styles at line 241-264 with acid green border, hover, and disabled states. |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| workflows.router.ts | prompt-gen-service.ts | `PromptGenService.generatePrompts()` call | WIRED | Import at line 5, call at line 75 |
| prompt-gen-service.ts | team-service.ts | `TeamService.getById()` call | WIRED | Import at line 5, call at line 97 |
| NodeConfigPanel.tsx | workflowStore.ts | `generateNodePrompt` action call | WIRED | Store selector at line 29, onClick at line 156 |
| Toolbar.tsx | workflowStore.ts | `generateAllPrompts` action call | WIRED | Store selector at line 39, onClick at line 156 |
| workflowStore.ts | workflows-api.ts | `workflowsApi.generatePrompts` API call | WIRED | Import via `* as workflowsApi` at line 4, calls at lines 244 and 265 |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| prompt-autogen | 23-01, 23-02 | AI-assisted prompt generation for workflow nodes | SATISFIED | Full server-side service (PromptGenService), API endpoint, client API function, store actions, and UI buttons all implemented and wired end-to-end. 14 unit tests pass. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | - | - | - | No anti-patterns detected in any phase 23 files |

### Human Verification Required

### 1. Auto-generate prompt button generates contextual prompt

**Test:** Open a saved workflow with nodes, select a node with empty prompt, click "Auto-generate" button below the prompt textarea.
**Expected:** Button shows "Generating..." during API call, then the textarea populates with a contextual prompt referencing the workflow objective and team capabilities. The prompt should not auto-save (dirty indicator should appear).
**Why human:** Requires running application with Claude CLI available, visual confirmation of button behavior, and qualitative assessment of generated prompt quality.

### 2. Generate All Prompts button batch-generates for empty nodes

**Test:** Open a saved workflow with multiple nodes (some with empty prompts, some pre-filled). Click "Generate All Prompts" in the toolbar.
**Expected:** Button shows "Generating...", a success toast shows "Generated prompts for N nodes" (where N is the count of previously empty nodes). Pre-filled nodes should remain unchanged. A dirty indicator should appear.
**Why human:** Requires running application end-to-end with backend service, visual confirmation of toast feedback and batch behavior.

### 3. Error handling for unsaved workflow

**Test:** Create a new workflow (not yet saved), try clicking "Generate All Prompts" in toolbar.
**Expected:** Button should be disabled (grayed out) since `!currentWorkflow` is true.
**Why human:** Requires visual confirmation of disabled button state in running application.

### 4. Error handling for workflow with no objective

**Test:** Save a workflow with an empty name and no description, then attempt prompt generation via the API directly.
**Expected:** API returns 400 with `{ error: "NO_OBJECTIVE", message: "Workflow has no name or description. Please provide an objective." }`.
**Why human:** The UI enforces name on save (express-validator requires `name` to be non-empty), so this edge case is hard to trigger through the UI. API-level testing needed.

### Gaps Summary

No gaps found. All 5 success criteria are verified with full evidence across all three levels (exists, substantive, wired).

**Note:** The client TypeScript compilation shows 9 pre-existing errors in test files and PdfRenderer from earlier phases (missing `prompt` field in test fixtures from phase 14 NodeConfig addition, `slug` property in Workflow test mocks, PdfRenderer `data` prop type). None of these errors are in files modified by phase 23, and all phase 23 source files compile cleanly.

---

_Verified: 2026-03-28T22:35:00Z_
_Verifier: Claude (gsd-verifier)_
