## Purpose

Provide an audit trail of the exact prompts sent to Claude during node execution, enabling users to inspect, debug, and understand what was sent.

## Requirements

### Requirement: Save assembled prompt per node execution
The system SHALL save the fully-assembled prompt (including prompt suffixes, context relay instructions, and user prompt) as `prompt.md` in the node's run-scoped directory (`{workingDir}/{runId}/prompt.md`) before spawning the `claude -p` process. This file SHALL serve as an audit trail of exactly what was sent to Claude.

#### Scenario: Node executes with assembled prompt
- **WHEN** a node begins execution (PENDING -> RUNNING transition)
- **THEN** the system writes the complete assembled prompt to `{workingDir}/{runId}/prompt.md`
- **AND** the prompt.md contains the full text including any context relay suffixes

#### Scenario: Follow-up prompt recorded
- **WHEN** a follow-up prompt is sent to a paused node
- **THEN** the system appends the follow-up prompt to `prompt.md` with a separator and timestamp
- **AND** marks it as "Follow-up prompt" distinct from the initial prompt

#### Scenario: Rerun overwrites prompt
- **WHEN** a node is rerun
- **THEN** the previous prompt.md is overwritten with the new assembled prompt

### Requirement: Prompt audit API endpoint
The server SHALL provide `GET /api/v1/runs/:runId/nodes/:nodeId/prompt` returning `{ content: string | null }`. Returns null if prompt.md does not exist.

#### Scenario: Read prompt for completed node
- **WHEN** client requests prompt for a completed node
- **THEN** server reads and returns the prompt.md content

### Requirement: Prompt viewer in execution panel
The system SHALL add a "View Prompt" action in the node detail section of the execution panel. Clicking it SHALL display the prompt.md content in a read-only code viewer.

#### Scenario: User views assembled prompt
- **WHEN** user clicks "View Prompt" on a running or completed node
- **THEN** the system fetches prompt.md via API and displays it in a read-only viewer
- **AND** the viewer shows the full assembled prompt with syntax highlighting
