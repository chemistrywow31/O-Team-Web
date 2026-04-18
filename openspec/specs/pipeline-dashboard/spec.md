## ADDED Requirements

### Requirement: Pipeline dashboard page
The system SHALL provide a Dashboard page accessible from the sidebar navigation at `/dashboard`. This page SHALL display all currently active pipeline runs across all workflows in a single view, enabling users to monitor multiple concurrent pipelines without switching between canvas pages.

#### Scenario: Dashboard shows active runs
- **WHEN** user navigates to `/dashboard`
- **THEN** the page displays a list/grid of all runs with state RUNNING or PAUSED
- **AND** each run card shows: workflow name, run state, current node label, start time, elapsed duration, and node progress (e.g., "2/5 nodes")
- **AND** runs are sorted by most recently started first

#### Scenario: No active runs
- **WHEN** no runs are currently active
- **THEN** the dashboard shows an empty state message: "No active pipelines"
- **AND** a link to the Canvas page to start a new run

### Requirement: Run card with live status
Each run card on the dashboard SHALL display real-time status updates via Socket.IO. The card SHALL show the currently executing node's label, its active tool (from `run:node:activity` events), and the node's state with visual indicators matching the canvas AgentNode style (colors, pulse animation).

#### Scenario: Live tool activity on dashboard
- **WHEN** a run's node is executing and using tools
- **THEN** the run card updates in real-time showing the active tool (e.g., "📄 Read", "⚡ Bash")
- **AND** a pulsing indicator shows the node is actively working

#### Scenario: Node state transitions
- **WHEN** a node transitions state (RUNNING → PAUSED_FOR_REVIEW)
- **THEN** the run card updates immediately via Socket.IO
- **AND** the visual indicator changes to match the new state

### Requirement: Navigate to flow canvas from dashboard
Each run card SHALL include a "Go to Canvas" action that navigates the user to the canvas page for that run's workflow, with the run active and visible in the right-side chat panel. This enables quick context-switching between monitoring and interaction.

#### Scenario: Navigate to canvas
- **WHEN** user clicks "Go to Canvas" on a run card
- **THEN** the browser navigates to `/canvas/:workflowId`
- **AND** the active run is loaded with its current state
- **AND** the right-side chat panel opens showing the current node's chat
- **AND** the canvas highlights the currently executing node

#### Scenario: Navigate to paused run
- **WHEN** user clicks "Go to Canvas" on a run card with state PAUSED
- **THEN** the browser navigates to the canvas
- **AND** the PAUSED_FOR_REVIEW node is selected
- **AND** the chat panel shows the input bar for follow-up or approval

### Requirement: Dashboard run management
The dashboard SHALL provide Cancel and Delete actions for each run. Cancel SHALL be available for RUNNING/PAUSED runs. Delete SHALL be available for terminal state runs (COMPLETE, ERROR, CANCELLED). These reuse the existing run management API endpoints.

#### Scenario: Cancel run from dashboard
- **WHEN** user clicks Cancel on a RUNNING run card
- **AND** confirms the action
- **THEN** `POST /runs/:runId/cancel` is called
- **AND** the run card updates to CANCELLED state
- **AND** a success toast is shown

#### Scenario: Delete run from dashboard
- **WHEN** user clicks Delete on a completed/failed/cancelled run card
- **AND** confirms the action
- **THEN** `DELETE /runs/:runId` is called
- **AND** the run card is removed from the dashboard
- **AND** a success toast is shown

### Requirement: Recent completed runs section
Below the active runs section, the dashboard SHALL show a "Recently Completed" section displaying the last 10 completed/failed/cancelled runs. This provides quick access to review recent pipeline results without navigating to the full Runs history page.

#### Scenario: Recently completed runs
- **WHEN** user views the dashboard
- **THEN** below active runs, a "Recently Completed" section shows the last 10 terminal-state runs
- **AND** each entry shows workflow name, final state, duration, and completion time
- **AND** clicking an entry navigates to `/runs/:runId` for detailed review

### Requirement: Sidebar navigation update
The sidebar SHALL include a Dashboard entry with a distinct icon, positioned above the existing Teams/Canvas/Runs entries. When active runs exist, the Dashboard sidebar entry SHALL show a badge count indicating the number of active pipelines.

#### Scenario: Sidebar badge
- **WHEN** 3 runs are currently in RUNNING or PAUSED state
- **THEN** the Dashboard sidebar entry shows a badge with "3"
- **AND** the badge updates in real-time as runs start or complete

#### Scenario: No active runs badge
- **WHEN** no runs are active
- **THEN** no badge is shown on the Dashboard sidebar entry

### Requirement: Auto-refresh and Socket.IO subscription
The dashboard SHALL subscribe to all active run rooms via Socket.IO to receive real-time state updates. On mount, the dashboard SHALL fetch all active runs via the existing `GET /runs?state=RUNNING&state=PAUSED` API. Socket.IO events SHALL update run cards without requiring page refresh.

#### Scenario: Real-time updates
- **WHEN** the dashboard is open
- **AND** a new run starts from another browser tab or session
- **THEN** the new run appears on the dashboard automatically via Socket.IO
- **AND** no manual refresh is needed

#### Scenario: Run completes while dashboard is open
- **WHEN** a run completes while the dashboard is displayed
- **THEN** the run card moves from "Active" to "Recently Completed" section
- **AND** the sidebar badge count decreases
