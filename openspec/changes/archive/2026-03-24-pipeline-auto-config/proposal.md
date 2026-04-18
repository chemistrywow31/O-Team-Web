## Why

O-Team currently requires users to manually fill command, workingDir, readPaths, and writePaths for each pipeline node. This is tedious and error-prone — users need to know CLI syntax and filesystem layout. Since O-Team targets Claude Code as the primary CLI tool, the system should auto-configure these fields and provide a simplified "prompt + autoProceed" interface. Additionally, there is no mechanism to pass context between teams in a pipeline; each node runs in isolation with no awareness of upstream output.

## What Changes

- **Prompt-centric node config**: Replace the manual command field with a prompt textarea. The system auto-assembles the final CLI command based on the prompt and autoProceed setting (`claude -p "..."` for auto, `claude` for interactive).
- **Auto-populated defaults**: When a team is dragged onto the canvas, command, workingDir, readPaths, writePaths are auto-filled. Users only configure prompt and autoProceed.
- **Context relay**: After each node completes, the orchestrator reads `output.md` from the team's working directory and copies it to the next team's `context/input.md`. Each team only sees the previous team's output.
- **Task name field**: Run creation dialog adds a task name input (defaults to auto-generated). Used to construct `{yyyymmdd}/{task-name}/` directory structure for context files.
- **Prompt suffix injection**: The system appends instructions to each node's prompt telling the agent to read `context/input.md` (if present) and write conclusions to `output.md`.

## Capabilities

### New Capabilities
- `prompt-config`: Prompt-centric node configuration with automatic command assembly based on autoProceed mode
- `context-relay`: Cross-team context handoff via output.md/input.md file relay managed by the orchestrator

### Modified Capabilities

## Impact

- **Shared types**: `NodeConfig` gains `prompt` field; `command` becomes auto-generated at runtime
- **Backend runner**: WorkflowRunner modified to assemble commands and relay context files between nodes
- **Frontend**: NodeConfigPanel simplified to prompt + autoProceed; RunControls gains task name input
- **Run model**: `Run` gains `taskName` field for directory structure
- **No new dependencies**
