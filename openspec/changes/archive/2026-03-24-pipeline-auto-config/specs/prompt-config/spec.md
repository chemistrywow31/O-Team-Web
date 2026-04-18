## ADDED Requirements

### Requirement: Prompt field on NodeConfig
The `NodeConfig` interface SHALL include a `prompt` field (string) for specifying what the team should accomplish.

#### Scenario: Node created with prompt
- **WHEN** user drags a team onto the canvas and enters a prompt
- **THEN** the prompt is stored in `NodeConfig.prompt` and persisted with the workflow

### Requirement: Auto-generated command at runtime
The WorkflowRunner SHALL assemble the CLI command at node start time based on `NodeConfig.prompt` and `NodeConfig.autoProceed`.

#### Scenario: Auto-proceed node command
- **WHEN** a node with `autoProceed=true` starts execution
- **THEN** the command is assembled as `claude -p "{prompt}\n\n{suffix}"` where suffix instructs reading input.md and writing output.md

#### Scenario: Interactive node command
- **WHEN** a node with `autoProceed=false` starts execution
- **THEN** the command is `claude` (interactive mode) and the prompt is written to `context/task-prompt.md` in the team's working directory before spawning

#### Scenario: Prompt suffix injection
- **WHEN** any node command is assembled
- **THEN** the system appends standard instructions about reading `context/input.md` and writing to `output.md`

### Requirement: Simplified NodeConfigPanel
The NodeConfigPanel SHALL display prompt (textarea) and autoProceed (toggle) as the primary fields, with command, workingDir, readPaths, writePaths hidden under an Advanced section.

#### Scenario: Default config panel view
- **WHEN** user clicks a node to open the config panel
- **THEN** the panel shows prompt textarea, autoProceed toggle, timeout input, and environment variables editor

#### Scenario: Advanced config toggle
- **WHEN** user clicks "Advanced" in the config panel
- **THEN** command, workingDir, readPaths, writePaths fields become visible and editable

### Requirement: Auto-populated defaults on node creation
When a team is dragged onto the canvas, the node SHALL be created with sensible defaults: empty prompt, `autoProceed=true`, `workingDir` set to team's fsPath.

#### Scenario: Team dropped on canvas
- **WHEN** user drags a team from the library to the canvas
- **THEN** the new node has `prompt=""`, `autoProceed=true`, `command=""` (auto-generated at runtime), `workingDir` defaulting to the team's directory path

### Requirement: Task name on run creation
The run creation flow SHALL accept an optional `taskName` parameter. If empty, a random name is auto-generated.

#### Scenario: User provides task name
- **WHEN** user starts a run with taskName "new-feature"
- **THEN** the Run document stores `taskName: "new-feature"`

#### Scenario: Empty task name
- **WHEN** user starts a run without filling task name
- **THEN** the Run document stores `taskName: "task-{random6chars}"`

### Requirement: Task name UI in run controls
The RunControls component SHALL include a task name text input field alongside the existing mode toggle and run button.

#### Scenario: Task name input visible
- **WHEN** user is on the canvas page with a saved workflow
- **THEN** a task name input field is visible in the run controls area
