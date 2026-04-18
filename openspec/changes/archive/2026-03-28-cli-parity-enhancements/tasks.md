## 1. Prompt Audit Trail (Foundation — needed by other features)

- [x] 1.1 Modify `assembleCommand()` in `command-assembler.ts` to return `{ command: string, fullPrompt: string }` instead of just string
- [x] 1.2 Update `workflow-runner.ts` to write `fullPrompt` to `{workingDir}/{runId}/prompt.md` before spawning claude process
- [x] 1.3 Append follow-up prompts to prompt.md with `---` separator and ISO timestamp in `followUpPrompt()`
- [x] 1.4 Add `GET /api/v1/runs/:runId/nodes/:nodeId/prompt` endpoint to read prompt.md content
- [x] 1.5 Add "View Prompt" button in execution panel NodeActions, open read-only viewer modal
- [x] 1.6 Write tests for assembleCommand return type change and prompt.md write/read

## 2. Run Cost Display

- [x] 2.1 Add `costUsd: number` (default 0) and `durationMs: number` (default 0) fields to RunNode schema in `run.model.ts` and shared types
- [x] 2.2 Update `workflow-runner.ts` to persist costUsd and durationMs on RunNode when `chat:complete` is received
- [x] 2.3 Include `costUsd` and `durationMs` in `run:node:state` Socket.IO events
- [x] 2.4 Add `formatCost()` and `formatDuration()` utility functions in client `lib/`
- [x] 2.5 Display per-node cost/duration badge in execution panel node status area
- [x] 2.6 Display cumulative run cost in execution panel header
- [x] 2.7 Display total cost and duration in RunListItem on the runs page
- [x] 2.8 Write tests for cost accumulation logic and format utilities

## 3. Gate Node Edit Output + Skip

- [x] 3.1 Add `GET /api/v1/runs/:runId/nodes/:nodeId/output` endpoint to read output.md content
- [x] 3.2 Add `PUT /api/v1/runs/:runId/nodes/:nodeId/output` endpoint to write output.md (paused nodes only)
- [x] 3.3 Add `POST /api/v1/runs/:runId/nodes/:nodeId/skip` endpoint with state transition and pass-through context relay
- [x] 3.4 Implement `skipNode(runId, nodeId)` method in `workflow-runner.ts` with PAUSED_FOR_REVIEW → SKIPPED transition
- [x] 3.5 Handle pass-through context: copy skipped node's input.md as next node's input.md
- [x] 3.6 Add "Edit Output" button in NodeActions, open modal with textarea pre-populated from output API
- [x] 3.7 Add "Save & Approve" and "Save" actions in edit output modal
- [x] 3.8 Add "Skip" button in NodeActions with confirmation dialog
- [x] 3.9 Update `runStore` to handle skip and edit-output actions
- [x] 3.10 Write tests for skip endpoint, edit output endpoint, and pass-through relay

## 4. Resume from Node

- [x] 4.1 Add `resumedFrom?: { runId: string; startNodeIndex: number }` to Run shared type and Mongoose schema
- [x] 4.2 Extend `POST /api/v1/runs` to accept `resumeFromRunId` and `startNodeIndex` optional fields
- [x] 4.3 Implement resume logic in RunService: validate source run, check output.md existence for prior nodes
- [x] 4.4 Copy output artifacts from source run to new run's workspace for nodes 0..N-1
- [x] 4.5 Mark pre-completed nodes as COMPLETE and relay context from node N-1 to node N
- [x] 4.6 Update `WorkflowRunner.start()` to detect pre-completed nodes and jump to startNodeIndex
- [x] 4.7 Add "Resume from here" button on each node in RunDetailPanel (for terminal-state runs)
- [x] 4.8 Add "Resume from here" context in execution panel for completed/errored nodes
- [x] 4.9 Show confirmation dialog: "Nodes 1-N reuse outputs, Nodes N+1..end re-execute"
- [x] 4.10 Display `resumedFrom` metadata in RunListItem when present
- [x] 4.11 Write tests for resume run creation, artifact copying, and execution start

## 5. Prompt Auto-Generate

- [x] 5.1 Add `POST /api/v1/workflows/:workflowId/generate-prompts` endpoint
- [x] 5.2 Implement prompt generation logic: read workflow + teams + CLAUDE.md, assemble meta-prompt, spawn `claude -p`
- [x] 5.3 Parse structured JSON response from Claude, return `{ prompts: [{ nodeId, prompt }] }`
- [x] 5.4 Add "Auto-generate prompt" button in NodeConfigPanel prompt textarea area
- [x] 5.5 Add "Generate All Prompts" button in canvas toolbar
- [x] 5.6 Show loading state during generation (spinner on button, disable interactions)
- [x] 5.7 Populate generated prompt into textarea for user review — do not auto-save
- [x] 5.8 Handle error cases: no workflow objective, team CLAUDE.md not found, Claude call failure
- [x] 5.9 Write tests for prompt generation endpoint and meta-prompt assembly

## 6. Workflow YAML Export/Import

- [x] 6.1 Add `js-yaml` dependency to server package
- [x] 6.2 Implement `WorkflowService.exportYaml(workflowId)` producing version "1" YAML schema
- [x] 6.3 Add `GET /api/v1/workflows/:workflowId/export` endpoint with YAML content-type and download headers
- [x] 6.4 Implement `WorkflowService.importYaml(yamlString)` with schema validation and team slug resolution
- [x] 6.5 Add `POST /api/v1/workflows/import` endpoint returning preview with unresolved teams list
- [x] 6.6 Add "Export YAML" button in canvas toolbar (downloads .yaml file)
- [x] 6.7 Add "Import YAML" button in canvas toolbar (file picker → upload → preview → confirm)
- [x] 6.8 Show warning dialog for unresolved team slugs during import, with proceed/cancel options
- [x] 6.9 Write tests for YAML serialization/deserialization, schema validation, and team resolution

## 7. Guided Demo / Onboarding

- [x] 7.1 Create demo team assets in `packages/server/assets/demo-teams/{scout,analyst,advisor}/CLAUDE.md`
- [x] 7.2 Implement `DemoService.loadDemoTeams()` — register demo teams (idempotent by slug)
- [x] 7.3 Implement `DemoService.createSampleWorkflow()` — create "Quick Insight" template with 3 pre-prompted nodes
- [x] 7.4 Add `GET /api/v1/config/onboarding-status` endpoint returning `{ needsOnboarding, teamCount, workflowCount }`
- [x] 7.5 Create `OnboardingOverlay` component with step wizard (Welcome → Load Teams → Open Canvas → Explain → Run)
- [x] 7.6 Add onboarding detection in App.tsx — check onboarding-status on mount, show overlay if needed
- [x] 7.7 Store onboarding completion/skip flag in localStorage
- [x] 7.8 Add "Load Demo Teams" button in Teams page as secondary entry point
- [x] 7.9 Write tests for DemoService (team registration, workflow creation, idempotency)
