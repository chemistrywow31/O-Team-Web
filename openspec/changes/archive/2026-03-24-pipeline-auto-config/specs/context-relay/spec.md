## ADDED Requirements

### Requirement: Context relay after node completion
The WorkflowRunner SHALL copy `output.md` from the completed node's working directory to the next node's `context/input.md` after a successful node exit (exit code 0).

#### Scenario: Node produces output.md
- **WHEN** a node completes with exit code 0 and `output.md` exists in its working directory
- **THEN** the orchestrator copies `output.md` to the next node's `{workingDir}/context/input.md`

#### Scenario: Node does not produce output.md
- **WHEN** a node completes with exit code 0 but `output.md` does not exist
- **THEN** the next node starts without `context/input.md` (no error, graceful skip)

#### Scenario: Last node in pipeline
- **WHEN** the final node completes
- **THEN** no context relay occurs (no next node)

#### Scenario: Node fails
- **WHEN** a node completes with non-zero exit code
- **THEN** no context relay occurs (pipeline pauses for review)

### Requirement: Context directory setup
The orchestrator SHALL create the `context/` directory in a node's working directory before spawning the process.

#### Scenario: Context directory created
- **WHEN** a node is about to start
- **THEN** `{workingDir}/context/` directory exists (created if not present)

### Requirement: Task prompt file for interactive nodes
For nodes with `autoProceed=false`, the orchestrator SHALL write the node's prompt to `context/task-prompt.md` before spawning the interactive CLI process.

#### Scenario: Interactive node gets prompt file
- **WHEN** a node with `autoProceed=false` starts
- **THEN** `{workingDir}/context/task-prompt.md` contains the user's prompt text

### Requirement: Context cleanup
The orchestrator SHALL clean up `context/` directory and `output.md` from team directories when a run reaches a terminal state (COMPLETE, CANCELLED, ERROR).

#### Scenario: Run completes
- **WHEN** a run transitions to COMPLETE state
- **THEN** `context/` and `output.md` are removed from all participating team directories

#### Scenario: Cleanup failure is non-fatal
- **WHEN** cleanup of context files fails (e.g., permission denied)
- **THEN** the failure is logged but does not prevent the run from completing
