## ADDED Requirements

### Requirement: Cancel run from history
The RunDetailPanel SHALL display a Cancel button when the selected run's state is RUNNING or PAUSED. Clicking Cancel SHALL call `POST /runs/:runId/cancel` and update the UI to reflect the CANCELLED state.

#### Scenario: Cancel a running run
- **WHEN** user views a run with state RUNNING or PAUSED in RunDetailPanel
- **AND** clicks the Cancel button
- **THEN** the system calls the cancel API
- **AND** the run state updates to CANCELLED in the UI
- **AND** a success toast is shown

### Requirement: Delete run from history
The system SHALL provide a `DELETE /runs/:runId` endpoint that removes the run document from MongoDB and deletes the run's workspace directory. The RunDetailPanel SHALL display a Delete button when the run is in a terminal state (COMPLETE, ERROR, CANCELLED). Deletion SHALL require a confirmation dialog.

#### Scenario: Delete a completed run
- **WHEN** user views a run with state COMPLETE, ERROR, or CANCELLED
- **AND** clicks Delete and confirms
- **THEN** the system calls `DELETE /runs/:runId`
- **AND** the run is removed from the list
- **AND** the detail panel closes
- **AND** a success toast is shown

#### Scenario: Delete fails
- **WHEN** the delete API returns an error
- **THEN** the system shows an error toast with the message

### Requirement: Run list item detail
Each RunListItem SHALL display: workflow name, run state with status icon, start time, duration (if finished), and node progress (e.g., "2/5 nodes"). This gives users enough information to identify stale or stuck runs.

#### Scenario: Run list item display
- **WHEN** the run list is rendered
- **THEN** each item shows workflow name, state icon, start time, duration, and node progress count

### Requirement: Allow concurrent runs
The system SHALL allow creating new runs for a workflow even if previous runs are still active. The 409 WORKFLOW_ALREADY_RUNNING guard SHALL be removed.

#### Scenario: Create run with existing active run
- **WHEN** user starts a new run for a workflow
- **AND** that workflow already has an active run
- **THEN** the new run is created successfully
- **AND** both runs exist independently

### Requirement: Resume run from node
The system SHALL support creating a run that resumes from a specific node of a prior run. The `POST /runs` endpoint SHALL accept `{ resumeFromRunId, startNodeIndex }`. Nodes before startNodeIndex SHALL be pre-marked COMPLETE with artifacts copied from the source run. The run list and run detail SHALL indicate resumed runs with a reference to the source run.

#### Scenario: Create resumed run via API
- **WHEN** client creates a run with `{ workflowId, resumeFromRunId: "2026-03-28-001", startNodeIndex: 2 }`
- **THEN** server creates a new run where nodes 0-1 are COMPLETE (artifacts copied)
- **AND** execution begins at node 2 with relayed context from node 1

#### Scenario: RunListItem shows resume source
- **WHEN** a run was created via resume
- **THEN** the RunListItem displays "Resumed from {sourceRunId} @ node {N}"

### Requirement: Skip node in run management
The system SHALL provide `POST /runs/:runId/nodes/:nodeId/skip` endpoint. The node MUST be in PAUSED_FOR_REVIEW state. Skipping SHALL transition the node to SKIPPED and advance the pipeline. If the skipped node had upstream context, it SHALL be passed through to the next node.

#### Scenario: Skip node via API
- **WHEN** client calls skip on a PAUSED_FOR_REVIEW node
- **THEN** node transitions to SKIPPED
- **AND** pipeline advances to next node with pass-through context

### Requirement: Cost and duration in run list
Each RunListItem SHALL display total run cost (sum of all node costs) and total duration. These SHALL be computed from the run's node data.

#### Scenario: Run list displays cost
- **WHEN** user views the runs page
- **THEN** each run shows total cost formatted as "$X.XX"
- **AND** total duration formatted as human-readable time
