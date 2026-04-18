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
