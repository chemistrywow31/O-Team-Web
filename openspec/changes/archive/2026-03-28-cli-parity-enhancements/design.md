## Context

O-Team Web is a visual orchestration platform for multi-team AI pipelines built as a monorepo (shared/server/client). The server runs Express + Socket.IO + node-pty, executing nodes via `claude -p --output-format stream-json --verbose`. The client is React + Zustand + @xyflow/react. The CLI version (O-Team) has proven several UX patterns that the Web version lacks. This design covers 7 feature areas being ported.

Current architecture handles: team management, canvas-based workflow building, sequential node execution with chat UI, context relay via output.md/input.md, gate nodes with approve/rerun, and run history.

## Goals / Non-Goals

**Goals:**
- Port CLI's proven UX patterns to Web without disrupting existing architecture
- Maintain backward compatibility — existing runs, workflows, and teams continue to work
- Each feature is independently deployable (no all-or-nothing)
- Reuse existing patterns (command-assembler, context-relay, Socket.IO events)

**Non-Goals:**
- DAG/parallel execution (future phase)
- Multi-user authentication
- Real-time collaborative editing of workflows
- CLI-style statusline integration (Web has its own UI)

## Decisions

### D1: Prompt Auto-Generation via Server-Side Claude Call

**Decision**: Add `POST /api/v1/workflows/:workflowId/generate-prompts` that spawns `claude -p` with a meta-prompt. The meta-prompt includes workflow objective, team CLAUDE.md content, pipeline topology, and existing node prompts. Returns generated prompts as JSON.

**Why not client-side generation**: The server already manages team filesystem paths and CLAUDE.md files. Generating on server avoids shipping team data to client and reuses the existing Claude CLI infrastructure.

**Why not a separate LLM API call**: Using `claude -p` keeps the dependency surface identical to node execution. No new API keys or SDK integrations needed.

**Implementation**:
- Server reads workflow + team data, assembles meta-prompt
- Spawns `claude -p` with structured output instruction (JSON array of prompts)
- Parses response, returns `{ prompts: [{ nodeId, prompt }] }`
- Client adds "Auto-generate" button in NodeConfigPanel + "Generate All" in toolbar
- Generated prompts populate the prompt textarea for user review/edit

### D2: Resume from Node via Extended Run Creation

**Decision**: Extend `POST /api/v1/runs` with optional `resumeFromRunId` and `startNodeIndex` fields. The server copies output artifacts from the source run, marks preceding nodes COMPLETE, and starts execution at the target node.

**Why not modify existing runs**: Creating a new run preserves the source run as an immutable record. No risk of corrupting historical data.

**Implementation**:
- `RunService.createRun()` checks for resume params
- Validates source run exists and all prior nodes have output.md
- Creates run-scoped directories for prior nodes, copies output.md files
- Marks nodes 0..N-1 as COMPLETE with timestamps from source
- Calls `contextRelay.relayOutput()` from node N-1 to node N
- WorkflowRunner.start() detects pre-completed nodes, jumps to startNodeIndex
- UI: "Resume from here" button on nodes in RunDetailPanel and execution panel
- RunListItem shows `resumedFrom` metadata when present

**Schema additions** (shared/types/run.ts):
```typescript
// On Run interface
resumedFrom?: { runId: string; startNodeIndex: number }

// On POST /runs request
resumeFromRunId?: string
startNodeIndex?: number
```

### D3: Guided Onboarding with Bundled Assets

**Decision**: Bundle demo teams as static JSON/Markdown in `packages/server/assets/demo-teams/`. On first launch (0 teams + 0 workflows), auto-register teams and create sample workflow template. Client shows a step-by-step overlay.

**Why bundled assets over external download**: Zero network dependency for onboarding. Works offline. Predictable behavior.

**Why auto-detect vs. explicit setup**: CLI requires manual `/ot:demo` invocation. Web can do better — detect empty state and offer guided setup proactively.

**Implementation**:
- Server: `assets/demo-teams/{scout,analyst,advisor}/CLAUDE.md` + `.claude/` dirs
- `ConfigService.getOnboardingStatus()` returns `{ needsOnboarding, teamCount, workflowCount }`
- `DemoService.loadDemoTeams()` registers teams (idempotent by slug check)
- `DemoService.createSampleWorkflow()` creates "Quick Insight" template
- Client: `OnboardingOverlay` component with step wizard
- Steps: Welcome → Load Teams → Open Canvas → Explain Controls → Run Demo
- Skip at any step, flag stored in `localStorage`

### D4: Gate Edit + Skip via New Endpoints

**Decision**: Add three new endpoints: `GET /runs/:runId/nodes/:nodeId/output` (read), `PUT /runs/:runId/nodes/:nodeId/output` (write), `POST /runs/:runId/nodes/:nodeId/skip` (skip). Edit and skip are paused-node-only actions.

**Why separate edit endpoint vs. chat**: Editing output.md is a file operation, not a conversation. It modifies the handoff artifact directly. Chat follow-ups are for asking Claude to refine; edit is for human override.

**Why pass-through on skip**: If node B is skipped between A and C, C should still receive A's output. The skip action copies B's input.md as C's input.md rather than leaving C with no context.

**Implementation**:
- Server: Read/write output.md at `{workingDir}/{runId}/output.md`
- Skip: transition PAUSED_FOR_REVIEW → SKIPPED, relay input as pass-through
- Client: "Edit Output" button opens a modal with textarea, "Skip" button with confirmation
- WorkflowRunner: new `skipNode(runId, nodeId)` method handles state + relay
- NodeActions component: add Edit Output and Skip alongside existing Approve/Rerun

### D5: Workflow YAML Export/Import

**Decision**: Use `js-yaml` for serialization. Export via `GET /workflows/:id/export` returns YAML with download headers. Import via `POST /workflows/import` accepts YAML, validates schema, resolves team slugs, returns preview without saving.

**Why YAML over JSON**: CLI uses YAML. Human-readable, git-friendly diffs, comments supported. Maintains consistency with CLI format.

**YAML schema** (version "1"):
```yaml
version: "1"
name: string
description: string
nodes:
  - id: string
    teamSlug: string
    label: string
    position: { x, y }
    config: { prompt, autoProceed, timeoutSeconds, envOverrides }
edges:
  - id: string
    source: string
    target: string
```

**Implementation**:
- Server: `WorkflowService.exportYaml(workflowId)` and `WorkflowService.importYaml(yamlString)`
- Import resolves team slugs → teamIds, flags unresolved teams
- Client: "Export" and "Import" buttons in canvas toolbar
- Import flow: file picker → upload → preview (show unresolved warnings) → confirm → load to canvas

### D6: Prompt Audit Trail in Command Assembler

**Decision**: Modify `command-assembler.ts` to return the full prompt text alongside the command string. `workflow-runner.ts` writes this to `{workingDir}/{runId}/prompt.md` before spawning. Follow-ups append with separator.

**Why in command-assembler**: The assembler already constructs the full prompt. Returning it as a separate value (not just embedded in the shell command) makes it trivially saveable.

**Implementation**:
- `assembleCommand()` returns `{ command: string, fullPrompt: string }` instead of just `string`
- WorkflowRunner writes `fullPrompt` to prompt.md before spawn
- Follow-up prompts append to prompt.md with `\n---\n[Follow-up: {ISO timestamp}]\n`
- New endpoint: `GET /runs/:runId/nodes/:nodeId/prompt` reads prompt.md
- Client: "View Prompt" button in execution panel opens read-only viewer

### D7: Run Cost Display via RunNode Schema Extension

**Decision**: Add `costUsd: number` (default 0) and `durationMs: number` (default 0) to RunNode schema. Updated on `chat:complete` events. Cumulative run cost computed as sum of node costs.

**Why store on RunNode vs. separate collection**: Cost is per-node data, naturally belongs on RunNode. No new collection needed. Simple aggregation.

**Implementation**:
- RunNode schema: add `costUsd` and `durationMs` fields
- WorkflowRunner: on chat:complete, update RunNode with `$inc: { costUsd }` and set durationMs
- API: include cost fields in run responses (already present via schema)
- Socket.IO: `run:node:state` events include costUsd and durationMs
- Client execution panel: cost badge per node + total in header
- Client run list: total cost and duration columns in RunListItem
- Format helpers: `formatCost($0.05)`, `formatDuration(12000 → "12s")`

## Risks / Trade-offs

**[Prompt auto-generation latency]** → Generation requires a full claude -p round-trip (5-30s). Mitigation: Show loading spinner, generate in background, allow cancel. Consider caching team CLAUDE.md content.

**[Resume artifact integrity]** → Source run's output.md files may have been modified or deleted. Mitigation: Validate all required files exist before creating resumed run. Return clear error listing missing files.

**[Demo team version drift]** → Bundled demo teams are static; they may become stale. Mitigation: Version tag demo assets. Update as part of release process. Demo is for onboarding, not production use.

**[YAML schema evolution]** → Future workflow features (DAG, conditions) will need schema v2. Mitigation: Include `version: "1"` field. Import validates version and rejects unsupported versions with clear message.

**[Cost accuracy]** → Claude CLI cost reporting may be approximate. Mitigation: Display with disclaimer "estimated cost". Store raw values for potential recalculation.

**[Large prompt.md files]** → Follow-up-heavy nodes may accumulate large prompt.md. Mitigation: Read with pagination in API. Frontend shows truncated with "load more".

## Migration Plan

All changes are additive — no breaking changes to existing data:
- New RunNode fields (`costUsd`, `durationMs`) default to 0 for existing documents
- New Run fields (`resumedFrom`) are optional
- Existing workflows work without YAML export metadata
- Demo teams are registered alongside user teams with no conflict
- Prompt.md files only exist for new runs; old runs simply return null from the API
- No database migrations required; Mongoose defaults handle new fields
