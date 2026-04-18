## Purpose

Enable users to edit output and skip nodes that are paused at review gates, providing fine-grained control over pipeline execution flow.

## Requirements

### Requirement: Edit output.md for paused gate nodes
The system SHALL provide an "Edit Output" action for nodes in PAUSED_FOR_REVIEW state. Clicking it SHALL open an inline editor (textarea or code editor) pre-populated with the node's current output.md content. The user SHALL be able to modify and save the content. Saving SHALL overwrite the output.md file on disk and update the chat view with a system message noting the edit.

#### Scenario: User edits output of a paused node
- **WHEN** user clicks "Edit Output" on a node in PAUSED_FOR_REVIEW state
- **THEN** the system reads the node's output.md content via API
- **AND** displays it in an editable text area within the execution panel
- **AND** user can modify and click "Save & Approve" or "Save" (keep paused)

#### Scenario: Save and approve edited output
- **WHEN** user edits the output and clicks "Save & Approve"
- **THEN** the system writes the edited content to output.md on disk
- **AND** approves the node (transitions PAUSED_FOR_REVIEW -> COMPLETE)
- **AND** relays the edited output to the next node's input.md

#### Scenario: Output.md does not exist
- **WHEN** user clicks "Edit Output" but the node has no output.md (e.g., error before writing)
- **THEN** the editor opens with empty content
- **AND** user can write output from scratch

### Requirement: Edit output API endpoint
The server SHALL provide `PUT /api/v1/runs/:runId/nodes/:nodeId/output` accepting `{ content: string }`. The endpoint SHALL write the content to the node's output.md file. The node MUST be in PAUSED_FOR_REVIEW state.

#### Scenario: Write output content
- **WHEN** client sends PUT with content string
- **THEN** server writes content to `{workingDir}/{runId}/output.md`
- **AND** returns `{ written: true, path: string }`

#### Scenario: Node not paused
- **WHEN** client sends PUT for a node not in PAUSED_FOR_REVIEW state
- **THEN** server returns 409 with error code `NODE_NOT_PAUSED`

### Requirement: Read output API endpoint
The server SHALL provide `GET /api/v1/runs/:runId/nodes/:nodeId/output` returning `{ content: string | null }`. Returns null if output.md does not exist.

#### Scenario: Read existing output
- **WHEN** client requests output for a node with output.md
- **THEN** server returns the file content as a string

### Requirement: Skip node action for paused gate nodes
The system SHALL provide a "Skip" action for nodes in PAUSED_FOR_REVIEW state. Skipping SHALL transition the node to SKIPPED state, skip context relay for this node, and advance to the next node. If the skipped node had upstream input, the next node SHALL receive the skipped node's input (pass-through) rather than no context.

#### Scenario: User skips a paused node
- **WHEN** user clicks "Skip" on a node in PAUSED_FOR_REVIEW state
- **THEN** the node transitions to SKIPPED state
- **AND** the run advances to the next node
- **AND** the next node receives the skipped node's input.md as its own input (pass-through)

#### Scenario: Skip the last node
- **WHEN** user skips the last node in the pipeline
- **THEN** the node transitions to SKIPPED
- **AND** the run transitions to COMPLETE

### Requirement: Skip node API endpoint
The server SHALL provide `POST /api/v1/runs/:runId/nodes/:nodeId/skip`. The node MUST be in PAUSED_FOR_REVIEW state. The endpoint SHALL transition the node to SKIPPED and advance the pipeline.

#### Scenario: Skip API call
- **WHEN** client calls skip for a paused node
- **THEN** server transitions node to SKIPPED, advances pipeline
- **AND** returns updated run
