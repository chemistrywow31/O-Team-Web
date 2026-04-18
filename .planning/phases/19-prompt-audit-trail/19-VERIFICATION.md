---
phase: 19-prompt-audit-trail
verified: 2026-03-28T19:15:00Z
status: passed
score: 5/5 must-haves verified
---

# Phase 19: Prompt Audit Trail Verification Report

**Phase Goal:** Save the fully-assembled prompt as prompt.md per node execution for full traceability of what each node received
**Verified:** 2026-03-28T19:15:00Z
**Status:** passed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | assembleCommand() returns { command, fullPrompt } instead of just string | VERIFIED | `AssembledCommand` interface exported at command-assembler.ts:90-95. `assembleCommand` returns `{ command, fullPrompt: rawPrompt }` at lines 141-144. 25 tests pass including 5 dedicated fullPrompt tests. |
| 2 | prompt.md is written to {workingDir}/{runId}/prompt.md before claude process spawns | VERIFIED | workflow-runner.ts:491-495: `fs.writeFileSync(promptPath, fullPromptText, "utf-8")` placed BEFORE `chatPtyManager.spawnChat` call at line 520. Directory creation via `mkdirSync` at line 493. |
| 3 | Follow-up prompts are appended to prompt.md with separator and timestamp | VERIFIED | workflow-runner.ts:152-156: `fs.appendFileSync` with separator `\n---\n[Follow-up: ${new Date().toISOString()}]\n` + followUpText. Uses `assembleCommand` destructured result at line 149. |
| 4 | GET /runs/:runId/nodes/:nodeId/prompt returns prompt.md content | VERIFIED | runs.router.ts:301-338: Full endpoint with param validation, run/node lookup, `fsPromises.readFile` for prompt.md, returns `{ content: string | null }`. Graceful fallback to `{ content: null }` on missing file. |
| 5 | "View Prompt" button in execution panel opens read-only viewer | VERIFIED | NodeActions.tsx:103-113: View Prompt button with `data-testid="view-prompt-btn"`, shown for non-PENDING/non-SKIPPED nodes (line 39). PromptViewer.tsx: full overlay component (74 lines) with monospace pre-formatted content, Escape key handler, backdrop click to close, loading/empty states. Wired via `fetchNodePrompt` API call (line 65) and conditional `PromptViewer` render (lines 115-121). |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/server/src/runner/command-assembler.ts` | AssembledCommand interface, dual return | VERIFIED | 146 lines. `AssembledCommand` interface at lines 90-95. `assembleCommand` returns `{ command, fullPrompt }`. `rawPrompt` stores unescaped prompt (line 131-138). |
| `packages/server/src/runner/workflow-runner.ts` | prompt.md write before spawn, append on follow-up | VERIFIED | 863 lines. `writeFileSync` for initial prompt at line 494. `appendFileSync` for follow-up at line 155. Both use `path.join(node.workingDir, runId, "prompt.md")`. |
| `packages/server/src/api/runs.router.ts` | GET prompt endpoint | VERIFIED | 339 lines. Endpoint at lines 301-338. Imports `path` and `fsPromises` at lines 4-5. Returns `{ content }` or `{ content: null }`. |
| `packages/client/src/components/execution/PromptViewer.tsx` | Read-only prompt viewer overlay | VERIFIED | 75 lines. Full component with `useEffect` Escape handler, backdrop click, `role="dialog"`, monospace `<pre>` content, loading/empty states. |
| `packages/client/src/components/execution/PromptViewer.css` | Styling for prompt viewer | VERIFIED | 80 lines. Fixed overlay, dialog box, monospace pre, loading/empty states. Follows project Graffiti theme variables. |
| `packages/client/src/lib/runs-api.ts` | fetchNodePrompt API function | VERIFIED | Lines 119-140. `fetchNodePrompt(runId, nodeId)` calls `apiGet<PromptResponse>` to `/runs/${runId}/nodes/${nodeId}/prompt`. Returns `string | null`. |
| `packages/client/src/components/execution/NodeActions.tsx` | View Prompt button | VERIFIED | 125 lines. `handleViewPrompt` handler at lines 61-72. Button rendered for `showViewPrompt` condition (non-PENDING, non-SKIPPED). PromptViewer opened via `promptOpen` state. |
| `packages/client/src/components/execution/NodeActions.css` | View-prompt button styling | VERIFIED | Lines 46-57. `.node-actions__btn--view-prompt` with `margin-left: auto` separation. |
| `packages/client/src/i18n/en.json` | EN translations | VERIFIED | Lines 143-145. `execution.viewPrompt`, `execution.promptViewerTitle`, `execution.promptNotAvailable`. |
| `packages/client/src/i18n/zh-TW.json` | zh-TW translations | VERIFIED | Lines 143-145. Matching keys with Traditional Chinese text. |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| command-assembler.ts | workflow-runner.ts | assembleCommand returns AssembledCommand | WIRED | workflow-runner.ts:6 imports `assembleCommand`. Line 480: `const assembled = assembleCommand(...)`, line 481-482: destructures `.command` and `.fullPrompt`. Line 149: follow-up also destructures `{ command, fullPrompt: followUpText }`. |
| workflow-runner.ts | filesystem | fs.writeFileSync writes fullPrompt to prompt.md | WIRED | Line 494: `fs.writeFileSync(promptPath, fullPromptText, "utf-8")` placed before `chatPtyManager.spawnChat` at line 520. |
| workflow-runner.ts | filesystem | fs.appendFileSync appends follow-up | WIRED | Line 155: `fs.appendFileSync(promptPath, separator + followUpText + "\n", "utf-8")` with ISO timestamp separator at line 154. |
| runs.router.ts | filesystem | readFile reads prompt.md | WIRED | Line 328: `fsPromises.readFile(promptPath, "utf-8")` with `promptPath = path.join(node.workingDir, runId, "prompt.md")` at line 326. |
| NodeActions.tsx | runs-api.ts | fetchNodePrompt called on click | WIRED | Line 5: imports `fetchNodePrompt`. Line 65: `const content = await fetchNodePrompt(runId, nodeId)`. |
| NodeActions.tsx | PromptViewer.tsx | PromptViewer rendered conditionally | WIRED | Line 6: imports `PromptViewer`. Lines 115-121: `{promptOpen && <PromptViewer content={promptContent} loading={promptLoading} onClose={...} />}`. |
| i18n en.json | NodeActions.tsx | t('execution.viewPrompt') | WIRED | en.json:143 defines key. NodeActions.tsx:111 uses `t("execution.viewPrompt")`. PromptViewer.tsx:44,49 uses `t("execution.promptViewerTitle")`. |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| prompt-audit | 19-01, 19-02 | Save fully-assembled prompt per node execution for traceability | SATISFIED | Full end-to-end implementation: command-assembler returns raw prompt, workflow-runner writes prompt.md before spawn and appends on follow-up, REST endpoint reads prompt.md, frontend View Prompt button fetches and displays in overlay viewer. |

Note: The `prompt-audit` requirement ID is referenced in the ROADMAP and OpenSpec specs but does not have an entry in REQUIREMENTS.md (which covers v1 requirements defined 2026-03-23). This is expected -- phase 19 is a post-v1 enhancement tracked via OpenSpec change specs rather than the original requirements document.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | -- | -- | -- | No anti-patterns found in any phase 19 files |

All phase 19 files are clean: no TODOs, FIXMEs, placeholders, console.logs, empty implementations, or hardcoded empty data.

### Test Coverage

- **command-assembler.test.ts**: 25 tests all passing, including 5 dedicated `fullPrompt` field tests verifying raw unescaped content, follow-up suffix, last-node exclusion, and empty prompt handling.
- **workflow-runner.test.ts**: 10 tests all passing. Mock for `assembleCommand` correctly returns `{ command, fullPrompt }` object. fs mock includes `writeFileSync` and `appendFileSync`.
- **Server TypeScript**: Compiles clean with zero errors.
- **Client TypeScript**: Phase 19 source files compile clean. Pre-existing TS errors exist in unrelated test files (NodeActions.test.tsx mock types, NodeConfig missing `prompt` field in older test fixtures) -- these predate phase 19.

### Commits Verified

| Commit | Message | Plan |
|--------|---------|------|
| `ba03d4b` | feat(19-01): assembleCommand returns { command, fullPrompt } with prompt.md audit trail | 19-01 Task 1 |
| `63183aa` | feat(19-01): add GET /runs/:runId/nodes/:nodeId/prompt endpoint | 19-01 Task 2 |
| `5988e96` | feat(19-02): add fetchNodePrompt API, PromptViewer overlay, and View Prompt button in NodeActions | 19-02 Task 1 |
| `2fb5925` | feat(19-02): add i18n keys for prompt viewer (EN + zh-TW) | 19-02 Task 2 |

### Human Verification Required

### 1. View Prompt Overlay Visual Appearance

**Test:** Click "View Prompt" on a RUNNING or COMPLETE node during a real pipeline execution.
**Expected:** Overlay appears with dark backdrop, centered dialog box, monospace-formatted prompt text, title "Assembled Prompt" in acid green, close button (x) in top right.
**Why human:** Visual styling (colors, spacing, overlay appearance) cannot be verified programmatically.

### 2. Prompt Content Accuracy

**Test:** Run a pipeline, then click "View Prompt" to compare the displayed prompt against what was actually sent to the claude -p process.
**Expected:** The prompt.md content matches the full prompt text that would be assembled from the user's prompt + suffix (without shell escaping).
**Why human:** Requires a real running pipeline to generate prompt.md files and verify content matches expectations.

### 3. Follow-up Prompt Append Behavior

**Test:** Send a follow-up prompt to a PAUSED_FOR_REVIEW node, then click "View Prompt."
**Expected:** The viewer shows the original prompt followed by a `---` separator, a `[Follow-up: ISO timestamp]` header, and the follow-up prompt text.
**Why human:** Requires real multi-interaction workflow to generate follow-up appends.

### Gaps Summary

No gaps found. All 5 success criteria are fully implemented and verified:

1. `assembleCommand()` returns `{ command, fullPrompt }` via exported `AssembledCommand` interface
2. `prompt.md` is written to `{workingDir}/{runId}/prompt.md` via `writeFileSync` before `spawnChat`
3. Follow-up prompts are appended with `\n---\n[Follow-up: ISO timestamp]\n` separator via `appendFileSync`
4. `GET /runs/:runId/nodes/:nodeId/prompt` returns `{ content: string | null }` with proper error handling
5. "View Prompt" button appears for non-PENDING/non-SKIPPED nodes, fetches prompt via API, and opens a read-only PromptViewer overlay with monospace formatting, Escape/backdrop close, and loading/empty states

The implementation is complete, well-tested, properly wired end-to-end, and follows established project patterns.

---

_Verified: 2026-03-28T19:15:00Z_
_Verifier: Claude (gsd-verifier)_
