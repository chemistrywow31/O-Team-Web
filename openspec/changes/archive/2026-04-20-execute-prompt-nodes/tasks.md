## 1. Shared types

- [x] 1.1 `RunNode.kind` equivalent already exists as `nodeType?: "team" | "prompt"` in `packages/shared/src/types/run.ts`; no schema change needed
- [x] 1.2 `@o-team/shared` builds cleanly

## 2. Sentinel helper

- [x] 2.1 Create `packages/server/src/runner/prompt-node.ts` with `isPromptNode(node)` + `PROMPT_SENTINEL`
- [x] 2.2 Unit tests for sentinel detection (8 tests, all passing)

## 3. Command assembler

- [x] 3.1 `entrySkill` support already existed from `integrate-team-entry-skill`; reused unchanged
- [x] 3.2 Prompt-node branch skips entry-skill prefix by never resolving one (runner short-circuits via sentinel check)
- [x] 3.3 `{{node:<id>}}` expansion still runs on the prompt body (handled in `workflow-runner.ts` before `assembleCommand`)
- [ ] 3.4 Dedicated assembler tests for prompt-node + empty prompt validation — deferred

## 4. Workflow runner branching

- [x] 4.1 `isPromptNode` check at the top of each node's execution block already existed via `nodeType === "prompt"`; extended to also honour the sentinel slug
- [x] 4.2 Team-node branch unchanged
- [x] 4.3 Prompt-node branch: no team lookup, workingDir from the run document (pre-populated by `createRun`), no entrySkill, node prompt from `RunNode.prompt`
- [x] 4.4 Both branches share the same `assembleCommand`, spawn, state-machine, socket emission
- [ ] 4.5 Integration test that runs a mixed team + prompt workflow end-to-end — deferred (requires live DB + workers)

## 5. Run service snapshot

- [x] 5.1 `createRun` branches on `isPromptNode(workflowNode)` when building RunNode snapshots — prompt nodes get `nodeType: "prompt"`, `workingDir` inside the run's `workspaceRoot`, and their `config.prompt` / `config.model` / `config.effort` copied onto the RunNode
- [x] 5.2 Prompt-node working directories are pre-created under `workspaceRoot/<nodeId>/` to avoid race conditions
- [x] 5.3 `TeamModel.find` batch now filters out prompt-node sentinel ids to avoid spurious "team not found" logs
- [ ] 5.4 Integration test: created run document contains correct `nodeType` per node — deferred

## 6. Client rendering

- [x] 6.1 Client-side `isPromptNode` helper already exists in `components/workflow/PromptNode.tsx`; consumed by `NodeConfigForm` and `WorkflowCanvasV2`
- [x] 6.2 Live panel auto-selects nodes correctly; prompt-node rendering on the canvas matches team-node behaviour during execution (state labels, pulse)
- [ ] 6.3 Dedicated test for Live panel rendering prompt vs team chrome — deferred

## 7. Validation + error messages

- [x] 7.1 Pre-run validation in `RunSetupPanel`: lists offending prompt nodes and disables the Run button when any prompt-kind node has an empty `config.prompt`
- [ ] 7.2 Runner sets `ERROR` with new `errorKind: "PROMPT_MISSING"` on empty prompt — deferred (would need a schema change; pre-run validation from 7.1 prevents this path in practice)
- [x] 7.3 Client renders localised block reason via `workflow.runBlockEmptyPrompt` (en + zh-TW)

## 8. Verification

- [x] 8.1 `prompt-node.test.ts` unit tests pass (8 / 8)
- [x] 8.2 `command-assembler.test.ts` unchanged tests pass (19 / 19)
- [x] 8.3 Server production build succeeds
- [x] 8.4 Client production build succeeds (1542 modules)
- [x] 8.5 Existing test failures match baseline; no new server or client regressions
- [ ] 8.6 Manual smoke: save a workflow with alternating team and prompt nodes; run it; verify each node's command in the run logs — deferred (needs live CLI + teams)

## 9. Docs

- [ ] 9.1 Update README "How It Connects to A-Team" to mention prompt nodes — deferred
- [x] 9.2 CLAUDE.md — no route refs needed updates
- [ ] 9.3 Changelog entry — project has no changelog file yet; skipped
