## Purpose

Allow users to resume a pipeline run from a specific node, reusing completed artifacts from a prior run to avoid re-executing successful nodes.

## Requirements

### Requirement: Resume run from a specific node
The system SHALL allow creating a new run that starts execution from node N of a pipeline, reusing completed output artifacts from a specified prior run for all nodes before N. The prior run's output.md files for nodes 1..N-1 SHALL be copied into the new run's workspace, and those nodes SHALL be marked COMPLETE with their context relayed to node N.

#### Scenario: Resume from node 3 of a 5-node pipeline
- **WHEN** user selects "Resume from here" on node 3 of a completed or errored run
- **THEN** the system creates a new run where nodes 1-2 are pre-marked COMPLETE
- **AND** copies output.md from the source run's nodes 1-2 into the new run's context directories
- **AND** relays node 2's output as node 3's input.md
- **AND** begins execution at node 3

#### Scenario: Resume from the first node
- **WHEN** user selects "Resume from here" on node 1
- **THEN** the system creates a fresh run equivalent to a normal run start
- **AND** no artifacts are copied from the source run

#### Scenario: Source run has incomplete nodes before resume point
- **WHEN** user attempts to resume from node 4 but node 2 of the source run has state ERROR (no output.md)
- **THEN** the system SHALL reject the resume with an error indicating which prior nodes lack output

### Requirement: Resume run API endpoint
The server SHALL extend `POST /api/v1/runs` to accept optional fields `{ resumeFromRunId?: string, startNodeIndex?: number }`. When both are provided, the server SHALL validate the source run exists, validate all nodes before startNodeIndex have output.md, create the new run, copy artifacts, and mark preceding nodes COMPLETE.

#### Scenario: API creates resumed run
- **WHEN** client sends `POST /runs` with `{ workflowId, resumeFromRunId: "2026-03-28-001", startNodeIndex: 2 }`
- **THEN** server creates a new run, copies node 0-1 outputs from source run, marks them COMPLETE
- **AND** returns the new run with node 2 ready for execution

#### Scenario: Invalid source run
- **WHEN** client sends resume request with a non-existent resumeFromRunId
- **THEN** server returns 404 with error code `SOURCE_RUN_NOT_FOUND`

### Requirement: Resume UI in run detail and canvas
The system SHALL show a "Resume from here" button on each node in the RunDetailPanel and in the canvas execution panel when viewing a completed, errored, or cancelled run. Clicking it SHALL open a confirmation dialog showing which nodes will be reused vs. re-executed, then create the resumed run.

#### Scenario: User initiates resume from RunDetailPanel
- **WHEN** user views a completed run in RunDetailPanel and clicks "Resume from here" on node 3
- **THEN** a confirmation dialog shows "Nodes 1-2: reuse outputs, Nodes 3-5: re-execute"
- **AND** upon confirmation, the system creates and starts the resumed run
