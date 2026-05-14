## ADDED Requirements

### Requirement: Prompt-node detection by sentinel

The server SHALL classify a workflow node as a prompt node when `node.teamSlug === "__prompt__"` or `node.teamId === "__prompt__"`. The helper `isPromptNode(node)` SHALL be the single source of truth for this check in the runner, the assembler, and the run snapshot logic.

Node classification SHALL NOT require a schema migration — the sentinel encoding introduced in the client-side `redesign-navigation-home-workflow` change remains the persistent representation.

#### Scenario: Node with sentinel slug classified as prompt

- **GIVEN** a workflow node with `teamSlug === "__prompt__"` and `teamId === "some-legacy-id"`
- **WHEN** `isPromptNode(node)` is called
- **THEN** it returns `true`

#### Scenario: Regular team node classified as team

- **GIVEN** a workflow node with `teamSlug === "scout"` and any non-sentinel `teamId`
- **WHEN** `isPromptNode(node)` is called
- **THEN** it returns `false`

### Requirement: Prompt-node runner bypasses team lookup

When the workflow runner encounters a prompt node, it SHALL:

1. Skip the team lookup that team nodes perform (no `TeamModel.findById`)
2. Use the run's workspace root as the node's `workingDir` (the team's `fsPath` is unavailable and irrelevant)
3. Ignore any `entrySkill` — prompt nodes are invoked as plain prompts
4. Not apply any team-specific env overrides; only run-level env overrides defined on the run SHALL propagate
5. Assemble the CLI command via `assembleCommand` with `isPromptNode: true`
6. Spawn the process in the run's workspace root, stream output back, and update node state exactly as for team nodes

#### Scenario: Prompt node uses workspace root as working directory

- **GIVEN** a run with workspace root `/tmp/runs/r-123`
- **WHEN** the runner executes a prompt node within that run
- **THEN** the spawned process is started with `cwd = "/tmp/runs/r-123"` regardless of what `node.config.workingDir` contains

#### Scenario: Prompt node ignores entry skills

- **GIVEN** a workflow containing both a team node whose team has `entrySkill = "boss"` and a prompt node
- **WHEN** the runner executes the prompt node
- **THEN** the assembled command does NOT contain `/boss ` anywhere — only the prompt text (optionally preceded by the initial input) and the configured suffix

### Requirement: Assembler skips entry-skill prefix for prompt nodes

`assembleCommand` SHALL accept an optional `isPromptNode: boolean` in `AssembleOptions`. When `isPromptNode === true`, the assembler SHALL NOT prepend `/<entrySkill> ` to the raw prompt, even if an `entrySkill` value is supplied.

All other assembly behaviour SHALL be unchanged:

- `{{node:<id>}}` reference expansion still runs on the user prompt
- Follow-up suffix selection still depends on whether this is the last node, a gating node, etc.
- Model flag, shell escaping, and trimming rules are identical

#### Scenario: Prompt node with reference expansion

- **GIVEN** a prompt node with prompt `Summarize this: {{node:01-research}}` following a completed node with id `01-research` and output `Alpha Beta Gamma`
- **WHEN** `assembleCommand({ isPromptNode: true, rawPrompt, entrySkill: "boss", ... })` runs
- **THEN** the assembled command contains `"Summarize this: Alpha Beta Gamma"` and does NOT contain `/boss `

#### Scenario: Prompt node with empty prompt fails validation

- **GIVEN** a prompt node whose `config.prompt` is empty
- **WHEN** the runner prepares to execute it
- **THEN** the node transitions to `ERROR` with an error message "Prompt node has no instructions" and the run pauses for user review; the process is NOT spawned

### Requirement: Run node snapshot records node kind

The server SHALL include a `kind: "team" | "prompt"` field on each `RunNode` written during run creation and state updates. The field SHALL be derived from `isPromptNode(workflowNode)`.

Runs saved before this change SHALL continue to load correctly; for those, `kind` SHALL be `undefined` and consumers SHALL fall back to team rendering.

#### Scenario: New runs record kind

- **GIVEN** a user starts a run on a workflow containing one team node followed by one prompt node
- **WHEN** the run document is created
- **THEN** `run.nodes[0].kind === "team"` and `run.nodes[1].kind === "prompt"`

#### Scenario: Old runs omit kind safely

- **GIVEN** a run document saved before this change (no `kind` field on any node)
- **WHEN** the client fetches the run
- **THEN** the Live panel renders every node as a team node (the pre-change default) without crashing
