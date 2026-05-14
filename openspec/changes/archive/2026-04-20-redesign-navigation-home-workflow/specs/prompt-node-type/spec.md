## ADDED Requirements

### Requirement: Prompt node as a second canvas node kind

The canvas SHALL support two node kinds that can coexist in the same workflow and be freely connected by edges:

- **Team node** — the existing AgentNode kind, backed by an imported team record.
- **Prompt node** — a pure-prompt step with no team backing.

Node kind SHALL be derived from the persisted data, NOT from an extra schema field:

- A node is a Prompt node iff `teamSlug === "__prompt__"` (equivalently `teamId === "__prompt__"`).
- Any other value of `teamSlug` indicates a Team node.

This sentinel convention keeps the existing `WorkflowNode` schema unchanged and preserves backward compatibility: legacy workflows with real team slugs continue to render as Team nodes with zero migration.

#### Scenario: Prompt node round-trips through save/load

- **GIVEN** a workflow with one team node and one prompt node
- **WHEN** the user saves the workflow and reloads it from the server
- **THEN** both nodes are persisted with their respective `teamSlug` values, and on load the canvas renders the team node with its team chrome and the prompt node with its prompt chrome.

#### Scenario: Prompt node connects to team node via edge

- **GIVEN** a prompt node and a team node on the canvas
- **WHEN** the user drags an edge from the prompt node's source handle to the team node's target handle
- **THEN** a new edge is created and `workflowStore.edges` contains `{ source: <prompt-id>, target: <team-id> }`.

### Requirement: Visually distinct PromptNode rendering

The `PromptNode` React Flow node SHALL render with a cyan accent (matching `--color-cyan`) to visually distinguish it from the acid-green Team node accent. Its card SHALL show:

- A `PROMPT` kind chip with icon at the top
- The node label
- A single-line preview of the first 80 characters of `config.prompt`, or a placeholder "Empty prompt — add instructions below." when prompt is empty
- An auto-continue badge when `config.autoProceed === true`
- A delete button (only in edit mode, on hover or when selected)
- Top and bottom connection handles

During a run, the node SHALL render an execution-state label (RUNNING / PAUSED_FOR_REVIEW / COMPLETE / ERROR / CHECKING) styled with the corresponding semantic colour tokens.

#### Scenario: Empty prompt shows placeholder

- **GIVEN** a newly dropped prompt node with `config.prompt === ""`
- **WHEN** the canvas renders
- **THEN** the prompt node's preview area shows the localised placeholder text instead of being blank.

### Requirement: Prompt-node configuration form adapts kind

The right-panel `NodeConfigForm` SHALL detect node kind via the same sentinel rule and adapt its fields:

- Both kinds: label, prompt (with auto-resize textarea), model, effort, auto-continue toggle
- Team node only: Advanced section (command, workingDir, readPaths, writePaths), File Preview section
- Prompt node: the "Auto-generate prompt" button SHALL NOT appear, because prompt presets have no upstream pipeline context the generator uses

#### Scenario: Advanced section hidden for prompt nodes

- **GIVEN** a prompt node is selected
- **WHEN** the Config tab renders
- **THEN** no element with `data-testid="advanced-toggle"` exists in the DOM and no `data-testid="preview-toggle"` exists either.

#### Scenario: Team node retains advanced section

- **GIVEN** a team node is selected
- **WHEN** the Config tab renders
- **THEN** the `advanced-toggle` button is visible and, when expanded, exposes command / workingDir / readPaths / writePaths fields.

### Requirement: Prompt-node creation via drag-drop

Dragging a prompt preset from the library onto the canvas SHALL create a prompt node through `workflowStore.addPromptNode(label, prompt, position)`. The action SHALL:

- Generate a new `nanoid` for `node.id`
- Set `node.teamId = "__prompt__"` and `node.teamSlug = "__prompt__"`
- Set `node.label` to the preset label (or `"Prompt Step"` if empty)
- Set `node.config` to the default node config with `prompt` pre-filled from the preset
- Mark the workflow dirty

#### Scenario: Prompt node creation sets sentinel values

- **GIVEN** the library Prompt tab is visible with the "Blank prompt" preset
- **WHEN** the user drops it onto the canvas at `{x: 100, y: 200}`
- **THEN** `workflowStore.nodes` contains a new node with `teamId === "__prompt__"`, `teamSlug === "__prompt__"`, `label === "Blank prompt"`, `position === {x: 100, y: 200}`, and `config.prompt === ""`.
