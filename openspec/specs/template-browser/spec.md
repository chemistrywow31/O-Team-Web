## ADDED Requirements

### Requirement: Template list section
The workflow browser panel SHALL include a separate section or tab for templates (where `isTemplate=true`). Each template item SHALL show the template name and node count. Templates SHALL be sorted by `updatedAt` descending.

#### Scenario: User views templates
- **WHEN** user switches to the templates section in the workflow browser
- **THEN** the panel displays all saved templates sorted by most recently updated

#### Scenario: Empty template state
- **WHEN** user views the templates section and no templates exist
- **THEN** the panel displays an empty state message indicating no templates

### Requirement: Create workflow from template
The system SHALL allow users to create a new workflow based on a template. When "Use Template" is clicked, the system SHALL duplicate the template's nodes and edges onto the canvas as a new unsaved workflow (no `currentWorkflow` set, `isDirty=true`). The new workflow SHALL NOT inherit the template's `_id`, `name`, or `isTemplate` flag.

#### Scenario: Use template on empty canvas
- **WHEN** user clicks "Use Template" on a template item
- **AND** the canvas is empty or has no unsaved changes
- **THEN** the canvas populates with the template's nodes and edges
- **AND** the workflow is in unsaved state (`isDirty=true`, no `currentWorkflow`)
- **AND** the URL is `/canvas` (not `/canvas/:id`)

#### Scenario: Use template with unsaved changes
- **WHEN** user clicks "Use Template" on a template item
- **AND** the canvas has unsaved changes
- **THEN** the system shows a confirmation dialog warning about unsaved changes
- **AND** proceeds only if the user confirms

### Requirement: Delete template
The system SHALL allow users to delete a template from the template list with a confirmation step, following the same behavior as workflow deletion.

#### Scenario: Delete a template
- **WHEN** user clicks the delete action on a template item
- **AND** confirms the deletion
- **THEN** the system calls `DELETE /api/v1/workflows/:id`
- **AND** removes the template from the list
- **AND** shows a success toast
