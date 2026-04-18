## Purpose

Enable exporting and importing workflows as human-readable YAML files for version control, sharing, and portability across installations.

## Requirements

### Requirement: Export workflow as YAML
The system SHALL provide an "Export YAML" action in the canvas toolbar and workflow browser. Exporting SHALL produce a YAML file containing the workflow definition: name, description, nodes (with team slug, label, position, config including prompt), and edges. The YAML format SHALL be human-readable, git-committable, and version-tagged (version: "1").

#### Scenario: User exports a saved workflow
- **WHEN** user clicks "Export YAML" on a saved workflow
- **THEN** the browser downloads a `{workflow-slug}.yaml` file
- **AND** the file contains the complete workflow definition in a portable format

#### Scenario: Export includes all node config
- **WHEN** workflow is exported
- **THEN** each node in the YAML includes: teamSlug, label, position, prompt, autoProceed, timeoutSeconds, envOverrides
- **AND** edges define source/target connections

#### Scenario: Export unsaved workflow
- **WHEN** user attempts to export a workflow with unsaved changes
- **THEN** the system exports the current canvas state (including unsaved changes)

### Requirement: Import workflow from YAML
The system SHALL provide an "Import YAML" action in the canvas toolbar and workflow browser. Importing SHALL parse the YAML file, validate its structure, resolve team slugs to registered teams, and populate the canvas with the workflow nodes and edges. If a referenced team is not registered, the system SHALL warn the user with a list of missing teams.

#### Scenario: Import valid YAML with all teams registered
- **WHEN** user selects a valid workflow YAML file for import
- **THEN** the canvas is populated with nodes and edges from the YAML
- **AND** the workflow is set to unsaved state (isDirty=true)
- **AND** team references are resolved to registered team IDs

#### Scenario: Import YAML with missing teams
- **WHEN** user imports YAML that references team slugs not in the registry
- **THEN** the system shows a warning dialog listing missing teams: "Teams not found: scout, analyst"
- **AND** offers to proceed anyway (nodes will have unresolved team references) or cancel

#### Scenario: Import invalid YAML
- **WHEN** user selects a file that is not valid YAML or does not match the workflow schema
- **THEN** the system shows an error toast with a description of the validation failure

### Requirement: Export API endpoint
The server SHALL provide `GET /api/v1/workflows/:workflowId/export` returning the workflow as YAML with `Content-Type: application/x-yaml` and `Content-Disposition: attachment; filename="{slug}.yaml"`.

#### Scenario: Export API call
- **WHEN** client calls export endpoint
- **THEN** server returns YAML representation of the workflow
- **AND** response headers trigger file download

### Requirement: Import API endpoint
The server SHALL provide `POST /api/v1/workflows/import` accepting YAML body or file upload. The endpoint SHALL validate the YAML schema, resolve team slugs, and return a preview of the workflow (nodes, edges, unresolved teams) without saving. The client SHALL then use the standard workflow create/update API to save.

#### Scenario: Import API with valid YAML
- **WHEN** client sends YAML content to import endpoint
- **THEN** server parses, validates, resolves teams, and returns preview
- **AND** includes `unresolvedTeams: string[]` for any missing team slugs

### Requirement: YAML schema definition
The workflow YAML SHALL follow this schema:
```yaml
version: "1"
name: string
description: string
nodes:
  - id: string
    teamSlug: string
    label: string
    position: { x: number, y: number }
    config:
      prompt: string
      autoProceed: boolean
      timeoutSeconds: number
      envOverrides: Record<string, string>
edges:
  - id: string
    source: string
    target: string
```

#### Scenario: YAML schema validation
- **WHEN** imported YAML is missing required fields (version, name, nodes)
- **THEN** the validation returns specific errors identifying which fields are missing
