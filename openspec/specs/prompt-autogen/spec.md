## Purpose

AI-assisted prompt generation for workflow nodes, using workflow context, team capabilities, and pipeline position to produce contextual prompts automatically.

## Requirements

### Requirement: AI-assisted prompt generation for workflow nodes
The system SHALL provide an auto-generate prompt action for any workflow node. When triggered, the system SHALL call Claude to generate a contextual prompt based on: (1) the workflow name/description as objective, (2) the target team's CLAUDE.md content, (3) the node's position in the pipeline (first, middle, last), and (4) upstream node labels and prompts for context. The generated prompt SHALL be presented in an editable text area for user review before saving to the node config.

#### Scenario: User triggers auto-generate on a middle node
- **WHEN** user clicks "Auto-generate prompt" on a node that has upstream and downstream connections
- **THEN** the system calls the prompt generation API with workflow objective, team CLAUDE.md, node position info, and upstream node context
- **AND** displays the generated prompt in the node's prompt editor for review and editing

#### Scenario: User triggers auto-generate on the first node
- **WHEN** user clicks "Auto-generate prompt" on the first node in the pipeline (no upstream)
- **THEN** the system generates a prompt that focuses on initiating the workflow objective using the team's capabilities
- **AND** the prompt includes instructions to write output.md for downstream handoff

#### Scenario: User triggers auto-generate on the last node
- **WHEN** user clicks "Auto-generate prompt" on the last node in the pipeline (no downstream)
- **THEN** the system generates a prompt that focuses on producing the final deliverable
- **AND** the prompt references reading input.md from the upstream node

#### Scenario: Workflow has no objective set
- **WHEN** user triggers auto-generate but the workflow has no name or description
- **THEN** the system SHALL prompt the user to provide a workflow objective before generating

#### Scenario: Auto-generate for all empty nodes
- **WHEN** user clicks "Auto-generate all prompts" from the workflow toolbar
- **THEN** the system generates prompts for all nodes that have empty prompt fields, in pipeline order
- **AND** presents a summary for user to review all generated prompts before applying

### Requirement: Prompt generation API endpoint
The server SHALL provide `POST /api/v1/workflows/:workflowId/generate-prompts` that accepts `{ nodeIds?: string[], objective?: string }`. If nodeIds is omitted, generate for all nodes with empty prompts. The endpoint SHALL return `{ prompts: Array<{ nodeId: string, prompt: string }> }`. The generation SHALL use `claude -p` with a meta-prompt that includes team capabilities, pipeline structure, and objective context.

#### Scenario: Generate prompt for specific nodes
- **WHEN** client sends POST with `{ nodeIds: ["node-1", "node-3"] }`
- **THEN** the server generates prompts only for the specified nodes
- **AND** returns the generated prompts keyed by nodeId

#### Scenario: Generate prompts for all empty nodes
- **WHEN** client sends POST with no nodeIds
- **THEN** the server identifies all nodes with empty prompt config
- **AND** generates prompts for each in topological order
