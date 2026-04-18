## ADDED Requirements

### Requirement: Workflow list panel
The Canvas page SHALL display a collapsible drawer/panel that lists all saved workflows (where `isTemplate=false`). Each list item SHALL show the workflow name, node count, and relative last-updated time. The list SHALL be sorted by `updatedAt` descending (most recent first). The panel SHALL refresh its list when opened.

#### Scenario: User opens workflow browser
- **WHEN** user clicks the workflow browser toggle button in the Toolbar
- **THEN** a drawer panel opens showing all saved non-template workflows sorted by most recently updated

#### Scenario: Empty state
- **WHEN** user opens the workflow browser and no workflows exist
- **THEN** the panel displays an empty state message indicating no saved workflows

### Requirement: Load workflow from list
The system SHALL navigate to `/canvas/:workflowId` when the user clicks a workflow item in the list. If the current canvas has unsaved changes (`isDirty`), the system SHALL prompt the user with a confirmation dialog before navigating away.

#### Scenario: Load saved workflow
- **WHEN** user clicks a workflow item in the list
- **AND** the current canvas has no unsaved changes
- **THEN** the system navigates to `/canvas/:workflowId` and loads the selected workflow

#### Scenario: Load with unsaved changes
- **WHEN** user clicks a workflow item in the list
- **AND** the current canvas has unsaved changes
- **THEN** the system shows a confirmation dialog warning about unsaved changes
- **AND** if user confirms, the system navigates to the selected workflow
- **AND** if user cancels, the system stays on the current workflow

### Requirement: Delete workflow from list
The system SHALL allow users to delete a workflow from the browser list. Deletion SHALL require a confirmation step. After successful deletion, the workflow SHALL be removed from the list. If the deleted workflow is the currently loaded workflow, the canvas SHALL reset to a new empty workflow.

#### Scenario: Delete a workflow
- **WHEN** user clicks the delete action on a workflow item
- **AND** confirms the deletion
- **THEN** the system calls `DELETE /api/v1/workflows/:id`
- **AND** removes the item from the list
- **AND** shows a success toast

#### Scenario: Delete currently loaded workflow
- **WHEN** user deletes the workflow that is currently loaded on the canvas
- **THEN** the canvas resets to a new empty workflow
- **AND** the URL navigates to `/canvas`

#### Scenario: Delete blocked by active run
- **WHEN** user attempts to delete a workflow that has an active run
- **THEN** the system shows an error toast with the 409 conflict message

### Requirement: New workflow action
The Toolbar SHALL include a "New" button that resets the canvas to an empty state and navigates to `/canvas`. If the current canvas has unsaved changes, the system SHALL prompt for confirmation before resetting.

#### Scenario: Create new workflow
- **WHEN** user clicks the "New" button
- **AND** the current canvas has no unsaved changes
- **THEN** the canvas resets to empty and the URL changes to `/canvas`

#### Scenario: New with unsaved changes
- **WHEN** user clicks the "New" button
- **AND** the current canvas has unsaved changes
- **THEN** the system shows a confirmation dialog
- **AND** proceeds only if the user confirms
