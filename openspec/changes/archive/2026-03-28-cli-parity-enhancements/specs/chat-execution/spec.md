## MODIFIED Requirements

### Requirement: Spawn CLI and parse streaming output
The system SHALL spawn `claude -p "<prompt>" --output-format stream-json --verbose` for each node execution. Before spawning, the system SHALL save the fully-assembled prompt (including all suffixes and context instructions) to `{workingDir}/{runId}/prompt.md`. The system SHALL parse each stdout line as JSON and emit typed Socket.IO events.

#### Scenario: Prompt saved before execution
- **WHEN** a node transitions from PENDING to RUNNING
- **THEN** the assembled prompt is written to `{workingDir}/{runId}/prompt.md` before the claude process is spawned

#### Scenario: Follow-up prompt appended
- **WHEN** a follow-up prompt is sent to a paused node
- **THEN** the follow-up text is appended to prompt.md with a `---` separator and ISO timestamp

## ADDED Requirements

### Requirement: Cost tracking on chat completion
The system SHALL extract `costUsd` and `durationMs` from `chat:complete` events and persist them on the RunNode document. Multiple completions for the same node (reruns, follow-ups) SHALL accumulate cost. The `run:node:state` Socket.IO event SHALL include `costUsd` and `durationMs` fields.

#### Scenario: Chat complete updates node cost
- **WHEN** a `chat:complete` event is received with `costUsd: 0.05`
- **THEN** the RunNode's `costUsd` field is incremented by 0.05
- **AND** the updated cost is emitted in the next `run:node:state` event
