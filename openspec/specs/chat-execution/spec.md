## ADDED Requirements

### Requirement: Chat-based node execution
When a node starts execution, the system SHALL spawn `claude -p "<prompt>" --output-format stream-json --verbose` for each node execution. The node's prompt (from NodeConfig.prompt) SHALL be passed as the `-p` argument. If context/input.md exists in the working directory, its content SHALL be prepended to the prompt. The process SHALL run in the team's fsPath working directory. Before spawning, the system SHALL save the fully-assembled prompt (including all suffixes and context instructions) to `{workingDir}/{runId}/prompt.md`.

#### Scenario: Node starts with prompt
- **WHEN** a node begins execution
- **AND** the node has a prompt configured
- **THEN** the system spawns `claude -p "<prompt>" --output-format stream-json --verbose` in the team's working directory
- **AND** the frontend displays the user's prompt as a chat bubble

#### Scenario: Prompt saved before execution
- **WHEN** a node transitions from PENDING to RUNNING
- **THEN** the assembled prompt is written to `{workingDir}/{runId}/prompt.md` before the claude process is spawned

#### Scenario: Follow-up prompt appended
- **WHEN** a follow-up prompt is sent to a paused node
- **THEN** the follow-up text is appended to prompt.md with a `---` separator and ISO timestamp

#### Scenario: Node starts with upstream context
- **WHEN** a node begins execution
- **AND** context/input.md exists in the working directory (from previous node relay)
- **THEN** the prompt includes the upstream context content
- **AND** the frontend displays AI streaming output in chat bubbles

### Requirement: Structured JSON stream parsing
The backend SHALL parse each line of stdout as JSON. For each parsed object, the system SHALL emit structured Socket.IO events based on the `type` field: `assistant` messages emit `chat:message` with content array, `result` objects emit `chat:complete` with final result and metadata (duration, cost, tool usage).

#### Scenario: AI text response streaming
- **WHEN** the backend receives a JSON line with `type=assistant` and `content[].type=text`
- **THEN** it emits `chat:message` with `{runId, nodeId, contentType: "text", text: "..."}`
- **AND** the frontend appends text to the current assistant chat bubble

#### Scenario: AI tool use
- **WHEN** the backend receives a JSON line with `type=assistant` and `content[].type=tool_use`
- **THEN** it emits `chat:message` with `{runId, nodeId, contentType: "tool_use", toolName: "...", input: {...}}`
- **AND** the frontend displays a tool-use indicator in the chat (e.g., "🔧 Reading package.json...")

#### Scenario: Execution complete
- **WHEN** the backend receives a JSON line with `type=result`
- **THEN** it emits `chat:complete` with `{runId, nodeId, result, durationMs, isError, numTurns}`
- **AND** the frontend marks the current bubble as complete (removes streaming indicator)
- **AND** enables the Approve button (step-by-step) or auto-advances (auto-proceed)

### Requirement: Chat UI as primary execution view
The ExecutionPanel SHALL display a chat interface as the only execution view — no Terminal Tab. The chat area SHALL show: the user's prompt as the first bubble, followed by streaming AI response bubbles with tool-use indicators. An input bar at the bottom SHALL allow follow-up prompts after execution completes.

#### Scenario: Execution panel layout
- **WHEN** a run is active
- **THEN** the ExecutionPanel shows a chat view with message list, input bar, and Approve button
- **AND** there is no Terminal Tab or terminal toggle

#### Scenario: Follow-up prompt
- **WHEN** a node execution completes (chat:complete received)
- **AND** the node is in step-by-step mode (not auto-proceed)
- **THEN** the user can type a follow-up prompt in the input bar
- **AND** submitting spawns a new `claude -p` process with the follow-up prompt
- **AND** the new response streams into the same chat view as additional bubbles

### Requirement: Auto-proceed chat display
For nodes with autoProceed=true, the system SHALL run the prompt automatically and display results in the chat view. After completion, the system SHALL auto-approve and advance to the next node without user interaction.

#### Scenario: Auto-proceed node
- **WHEN** an auto-proceed node starts
- **THEN** the chat displays the prompt and streaming response
- **AND** when chat:complete is received, the node auto-transitions to COMPLETE
- **AND** the next node begins execution automatically

### Requirement: Cost tracking on chat completion
The system SHALL extract `costUsd` and `durationMs` from `chat:complete` events and persist them on the RunNode document. Multiple completions for the same node (reruns, follow-ups) SHALL accumulate cost. The `run:node:state` Socket.IO event SHALL include `costUsd` and `durationMs` fields.

#### Scenario: Chat complete updates node cost
- **WHEN** a `chat:complete` event is received with `costUsd: 0.05`
- **THEN** the RunNode's `costUsd` field is incremented by 0.05
- **AND** the updated cost is emitted in the next `run:node:state` event

## REMOVED Requirements

### Requirement: Terminal Tab in ExecutionPanel
The Terminal Tab (xterm.js terminal view) SHALL be removed from the ExecutionPanel. All execution output SHALL be displayed through the chat interface.
