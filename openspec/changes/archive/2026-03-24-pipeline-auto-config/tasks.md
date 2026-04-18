## 1. Shared Types & Model Updates

- [ ] 1.1 Add `prompt` field to `NodeConfig` in `packages/shared/src/types/workflow.ts` (string, default empty)
- [ ] 1.2 Add `taskName` field to `Run` interface in `packages/shared/src/types/run.ts`
- [ ] 1.3 Update `Run` Mongoose schema in `packages/server/src/models/run.model.ts` to include `taskName` field
- [ ] 1.4 Update `DEFAULT_NODE_CONFIG` in `workflowStore.ts` to include `prompt: ""`

## 2. Backend: Command Assembly & Context Relay

- [ ] 2.1 Create `packages/server/src/runner/command-assembler.ts` — function `assembleCommand(prompt, autoProceed, hasInput)` that builds the CLI command string with prompt suffix injection
- [ ] 2.2 Create `packages/server/src/runner/context-relay.ts` — functions: `setupContext(workingDir, prompt, inputMd?)` to create context/ dir and write task-prompt.md + input.md; `relayOutput(fromWorkingDir, toWorkingDir)` to copy output.md → context/input.md; `cleanupContext(workingDirs[])` to remove context/ and output.md
- [ ] 2.3 Modify `WorkflowRunner.startNode()` in `workflow-runner.ts` — call `assembleCommand()` to generate command from node prompt instead of using stored command; call `setupContext()` before PTY spawn
- [ ] 2.4 Modify `WorkflowRunner.handleNodeExit()` — after successful exit (code 0), call `relayOutput()` to copy output.md to next node's working directory before advancing
- [ ] 2.5 Modify `WorkflowRunner` finalization (COMPLETE/CANCELLED) — call `cleanupContext()` for all node working directories
- [ ] 2.6 Resolve node working directory from team fsPath — in `RunService.createRun()`, set each `RunNode.workingDir` to the team's `fsPath` (fetched from Team document) instead of relying on workflow config

## 3. Backend: Task Name & Run Creation

- [ ] 3.1 Update `RunService.createRun()` to accept `taskName` parameter, auto-generate if empty (`task-{nanoid(6)}`)
- [ ] 3.2 Update `POST /api/v1/runs` endpoint to accept `taskName` in request body
- [ ] 3.3 Write tests for command-assembler (autoProceed=true/false, with/without input)
- [ ] 3.4 Write tests for context-relay (setup, relay, cleanup, missing output.md graceful skip)

## 4. Frontend: NodeConfigPanel Simplification

- [ ] 4.1 Add prompt textarea to `NodeConfigPanel.tsx` as primary field — large textarea at the top of the panel
- [ ] 4.2 Add "Advanced" toggle that shows/hides command, workingDir, readPaths, writePaths fields (hidden by default)
- [ ] 4.3 Update `addNode()` in `workflowStore.ts` to set default prompt and auto-resolve workingDir from team
- [ ] 4.4 Add i18n keys for new UI strings (prompt label, advanced toggle, placeholder text) to en.json and zh-TW.json

## 5. Frontend: Task Name in Run Controls

- [ ] 5.1 Add task name text input to `RunControls.tsx` — between mode toggle and run button
- [ ] 5.2 Update `runStore.startRun()` to accept and pass `taskName` to the API
- [ ] 5.3 Update `runs-api.ts` to include `taskName` in POST /runs request body
- [ ] 5.4 Add i18n keys for task name placeholder and label

## 6. Testing

- [ ] 6.1 Write integration tests for command assembly flow — startNode uses assembled command, not stored command
- [ ] 6.2 Write integration tests for context relay — output.md copied between nodes, cleanup on run completion
- [ ] 6.3 Update existing NodeConfigPanel tests for new prompt-centric layout
- [ ] 6.4 Update RunControls tests for task name input
