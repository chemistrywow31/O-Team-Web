## Context

O-Team orchestrates AI agent teams into linear pipelines. Each node spawns a CLI process via node-pty. Currently nodes require manual command/workingDir configuration. The primary CLI tool is Claude Code (`claude`), which supports `-p "prompt"` for non-interactive single-shot mode and interactive terminal mode for human-in-the-loop scenarios.

The existing Chat tab (Phase 8) already provides a chat-bubble UI for interacting with agents during `PAUSED_FOR_REVIEW` state. This infrastructure is reused for interactive nodes.

## Goals / Non-Goals

**Goals:**
- Users configure nodes with just a prompt and autoProceed toggle
- System auto-assembles CLI commands at runtime
- Context flows between pipeline nodes via a single markdown file relay
- Task name provides directory structure for organizing context files

**Non-Goals:**
- Supporting CLI tools other than Claude Code (future work)
- Multi-file context transfer between nodes (single .md file is sufficient)
- LLM-powered context summarization or file selection (orchestrator is not an LLM)
- Changing the existing Chat tab or PTY infrastructure

## Decisions

### 1. Command assembly at runtime, not at save time

**Decision**: The `command` field is computed by WorkflowRunner at `startNode` time, not stored in the workflow. `NodeConfig` gains a `prompt` field. The saved config stores the prompt; the runner assembles the full command.

**Why**: Decouples user intent (prompt) from execution mechanics (CLI flags). Allows command format to change without re-saving workflows.

**Command templates:**
- `autoProceed=true`: `claude -p "{prompt}\n\n## Instructions\nRead context/input.md if it exists for upstream context.\nWrite your conclusions and output to output.md."`
- `autoProceed=false`: `claude` (interactive mode — user interacts via terminal/chat, prompt is injected as initial context file)

For interactive mode, the prompt is written to `context/task-prompt.md` before spawning, so the agent can read it.

**Alternatives considered:**
- Store assembled command in workflow — rejected: couples user config to CLI syntax
- Always use `-p` — rejected: loses interactive capability for review nodes

### 2. Context relay via output.md → input.md

**Decision**: After each node completes (exit 0), the orchestrator:
1. Checks if `output.md` exists in the node's working directory
2. If yes, copies it to the next node's `context/input.md`
3. If no, the next node starts without upstream context

Each team only receives the immediately previous team's `output.md`. No accumulation.

**Why**: Simple, predictable, no LLM needed. Each team decides what to put in `output.md`. Keeps context focused and prevents token explosion.

**Alternatives considered:**
- Accumulate all previous outputs — rejected: context grows linearly, will eventually exceed limits
- Copy entire workspace between nodes — rejected: too large, includes irrelevant files
- Shared workspace (current design) — insufficient: teams in their own directories can't easily access shared workspace

### 3. Working directory = team's fsPath

**Decision**: Each node's `workingDir` is automatically set to the team's `fsPath` (the symlinked or extracted directory). The context subdirectory `context/` is created within the team folder.

**Why**: Claude Code works best when run inside the project directory. The team folder contains CLAUDE.md which Claude reads for instructions.

**Directory layout during execution:**
```
teams/{team-slug}/
├── CLAUDE.md
├── .claude/agents/...
├── context/
│   ├── input.md          ← upstream output (copied by orchestrator)
│   └── task-prompt.md    ← node prompt (for interactive mode)
└── output.md             ← this team's output (read by orchestrator)
```

### 4. Task name on Run document

**Decision**: Add `taskName` field to the Run model. Provided by user at run creation time (via a text input in RunControls). If empty, auto-generate as `task-{nanoid(6)}`. Used for organizing context directories: `{yyyymmdd}/{taskName}/`.

**Why**: Allows users to identify runs meaningfully. The date/name structure prevents collisions across runs.

### 5. Prompt suffix injection

**Decision**: The system appends a standard suffix to the user's prompt:
```
## Context
Read `context/input.md` if it exists — it contains output from the previous team in the pipeline.

## Output
Write your conclusions and deliverables to `output.md` in the current directory.
```

**Why**: Standardizes the handoff protocol without requiring users to remember it. The suffix is appended by the runner, not stored in the config.

### 6. NodeConfigPanel simplification

**Decision**: The config panel shows:
- **Prompt** (textarea, required) — what you want this team to do
- **Auto Proceed** (toggle) — run automatically or pause for review
- **Timeout** (number) — execution timeout
- **Environment Variables** (key-value editor) — optional overrides

Fields hidden from default view: command (auto-generated), workingDir (auto = team fsPath), readPaths, writePaths. An "Advanced" toggle can reveal them for power users.

**Why**: Reduces cognitive load. Most users only need prompt + autoProceed.

## Risks / Trade-offs

- **[Flexibility]** Hardcoding `claude` as the CLI tool limits other tools — Mitigation: The prompt field and command assembly are abstracted enough to support other tools later. Advanced users can still override command manually.
- **[Context quality]** If a team's `output.md` is poor, all downstream teams suffer — Mitigation: Use `autoProceed=false` on critical nodes for human review before passing context forward.
- **[File conflicts]** `context/` and `output.md` written to team folder could conflict with team's own files — Mitigation: `context/` is a conventional directory name unlikely to conflict. Clean up after run completion.
- **[Cleanup]** Context files left in team folders — Mitigation: Orchestrator cleans `context/` and `output.md` from team folders after run completes (or on next run start).
