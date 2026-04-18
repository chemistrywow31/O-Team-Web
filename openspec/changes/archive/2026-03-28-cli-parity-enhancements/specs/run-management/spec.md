## ADDED Requirements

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
