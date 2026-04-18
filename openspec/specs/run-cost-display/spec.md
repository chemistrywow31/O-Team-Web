## Purpose

Track and display per-node cost and duration for pipeline executions, providing visibility into resource usage at both the node and run level.

## Requirements

### Requirement: Per-node cost and duration tracking
The system SHALL track cost (USD) and duration (ms) for each node execution. When a `chat:complete` event is received with `costUsd` and `durationMs`, these values SHALL be stored on the RunNode document and emitted via Socket.IO. Multiple executions of the same node (reruns, follow-ups) SHALL accumulate cost and update duration to total elapsed.

#### Scenario: Node completes with cost data
- **WHEN** a node's `chat:complete` event includes `costUsd: 0.05` and `durationMs: 12000`
- **THEN** the RunNode's cost and duration fields are updated
- **AND** a `run:node:state` event includes `costUsd` and `durationMs`

#### Scenario: Follow-up adds to cost
- **WHEN** a follow-up prompt completes with `costUsd: 0.02`
- **THEN** the node's accumulated cost becomes `0.05 + 0.02 = 0.07`

### Requirement: Cumulative run cost calculation
The system SHALL calculate total run cost as the sum of all node costs. The total SHALL be available on the Run document as a virtual field or computed on read.

#### Scenario: Run with 3 completed nodes
- **WHEN** nodes have costs $0.05, $0.03, $0.02
- **THEN** the total run cost is $0.10
- **AND** it is included in the run detail response

### Requirement: Cost display in execution panel
The system SHALL display per-node cost and duration in the execution panel's node status area. A running cost counter SHALL show cumulative run cost in the execution panel header. Format: `$0.05` for cost, `12s` or `2m 30s` for duration.

#### Scenario: Execution panel shows running cost
- **WHEN** a run is in progress with 2 completed nodes ($0.05, $0.03)
- **THEN** the execution panel header shows "Total: $0.08"
- **AND** each completed node shows its individual cost and duration

#### Scenario: Running node shows elapsed time
- **WHEN** a node is currently RUNNING
- **THEN** the node displays a live elapsed timer counting up

### Requirement: Cost display in run history
The system SHALL display total cost and total duration in each RunListItem in the runs page. Format: cost as `$X.XX`, duration as human-readable elapsed time.

#### Scenario: Run list shows cost
- **WHEN** user views the runs page
- **THEN** each completed run shows total cost and duration
- **AND** runs without cost data (pre-upgrade) show "—" instead

### Requirement: Cost fields on RunNode model
The RunNode schema SHALL include `costUsd: number` (default 0) and `durationMs: number` (default 0) fields. These SHALL be persisted to MongoDB and included in API responses.

#### Scenario: RunNode includes cost in API response
- **WHEN** client fetches a run via `GET /runs/:runId`
- **THEN** each node in the response includes `costUsd` and `durationMs` fields
