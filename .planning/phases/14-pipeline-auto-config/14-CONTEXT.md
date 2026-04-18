# Phase 14: Pipeline Auto-Config - Context

**Gathered:** 2026-03-24
**Status:** Ready for planning
**Source:** OpenSpec change artifacts (openspec/changes/pipeline-auto-config/)

<domain>
## Phase Boundary

This phase delivers prompt-centric node configuration with auto-generated CLI commands and cross-team context relay. Users configure pipeline nodes with just a prompt and autoProceed toggle instead of manually entering CLI commands and paths. The system assembles commands at runtime and relays context between nodes automatically via output.md→input.md.

</domain>

<decisions>
## Implementation Decisions

### Command Assembly
- WorkflowRunner assembles CLI command at `startNode` time, NOT stored in workflow
- `autoProceed=true` → `claude -p "{prompt}\n\n{suffix}"` where suffix instructs reading input.md and writing output.md
- `autoProceed=false` → `claude` (interactive mode), prompt written to `context/task-prompt.md`
- Standard suffix appended: instructions to read `context/input.md` and write to `output.md`

### Context Relay
- After node exit code 0, orchestrator checks for `output.md` in node's working directory
- If exists, copies to next node's `{workingDir}/context/input.md`
- If not exists, next node starts without upstream context (graceful skip)
- Last node: no relay. Failed node: no relay (pipeline pauses)
- `context/` directory created before spawning each node
- Interactive nodes get `context/task-prompt.md` with user's prompt text

### Context Cleanup
- On terminal state (COMPLETE, CANCELLED, ERROR), clean `context/` and `output.md` from all team directories
- Cleanup failure is non-fatal (logged but doesn't block completion)

### Working Directory
- Each node's workingDir = team's `fsPath` (symlinked/extracted directory)
- Context subdirectory `context/` created within team folder

### Shared Types
- `NodeConfig` gains `prompt` field (string, default empty)
- `Run` gains `taskName` field
- `command` field remains but is auto-generated at runtime

### NodeConfigPanel UI
- Prompt textarea as primary field (large, at top)
- AutoProceed toggle + Timeout + Env vars visible by default
- "Advanced" toggle reveals: command, workingDir, readPaths, writePaths
- Hidden fields are for power users only

### Task Name
- Text input in RunControls between mode toggle and run button
- If empty, auto-generate as `task-{nanoid(6)}`
- Stored on Run document

### Claude's Discretion
- How to handle command-assembler module structure (new file vs inline)
- How to handle context-relay module structure (new file vs inline)
- Error handling details for file copy operations
- Test organization and mock patterns

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### OpenSpec Requirements
- `openspec/changes/pipeline-auto-config/specs/prompt-config/spec.md` — 7 requirements for prompt field, command assembly, panel UI, defaults, task name
- `openspec/changes/pipeline-auto-config/specs/context-relay/spec.md` — 5 requirements for context relay, directory setup, prompt file, cleanup

### OpenSpec Design
- `openspec/changes/pipeline-auto-config/design.md` — Technical design decisions, command templates, directory layout, risks
- `openspec/changes/pipeline-auto-config/tasks.md` — 20 tasks in 6 groups

### Existing Implementation
- `packages/shared/src/types/workflow.ts` — NodeConfig interface (add prompt field)
- `packages/shared/src/types/run.ts` — Run interface (add taskName field)
- `packages/server/src/runner/workflow-runner.ts` — WorkflowRunner (modify startNode, handleNodeExit, finalization)
- `packages/server/src/models/run.model.ts` — Run Mongoose schema
- `packages/client/src/components/canvas/NodeConfigPanel.tsx` — Config panel UI
- `packages/client/src/stores/workflowStore.ts` — DEFAULT_NODE_CONFIG
- `packages/client/src/components/canvas/RunControls.tsx` — Run controls UI
- `packages/client/src/stores/runStore.ts` — Run store
- `packages/client/src/lib/runs-api.ts` — Runs API client

</canonical_refs>

<specifics>
## Specific Ideas

- Command template for auto-proceed: `claude -p "{prompt}\n\n## Context\nRead context/input.md if it exists...\n\n## Output\nWrite your conclusions to output.md"`
- Command for interactive: plain `claude`, prompt goes to `context/task-prompt.md`
- Directory layout during execution: teams/{slug}/context/input.md, teams/{slug}/context/task-prompt.md, teams/{slug}/output.md
- Task name generates `task-{nanoid(6)}` format when empty

</specifics>

<deferred>
## Deferred Ideas

- Supporting CLI tools other than Claude Code (future work)
- Multi-file context transfer between nodes
- LLM-powered context summarization
- Task name used for `{yyyymmdd}/{taskName}/` directory structure (future organizational use)

</deferred>

---

*Phase: 14-pipeline-auto-config*
*Context gathered: 2026-03-24 via OpenSpec change artifacts*
