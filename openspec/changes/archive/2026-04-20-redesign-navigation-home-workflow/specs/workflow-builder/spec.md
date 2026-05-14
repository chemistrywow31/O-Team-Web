## ADDED Requirements

### Requirement: Unified workflow workspace layout

The Workflow page (`/w` and `/w/:workflowId`) SHALL render a full-height, full-width layout with three columns and a top toolbar, always mounted in the same relative positions regardless of editing vs. execution mode:

```
┌──────────────────────────────────────────────────┐
│ WorkflowToolbar                                  │
├────────┬────────────────────────────┬────────────┤
│Library │    xyflow canvas           │Right panel │
│ rail/  │                            │ Config|Run │
│ panel  │                            │ |Live tabs │
└────────┴────────────────────────────┴────────────┘
```

The canvas SHALL remain the visual centrepiece. The left column SHALL hold a collapsible Node Library. The right column SHALL hold the permanent three-tab panel described below.

#### Scenario: Columns persist across editing and execution

- **GIVEN** a user has a workflow loaded in edit mode
- **WHEN** the user triggers a run
- **THEN** the left library and right panel remain mounted at the same pixel positions; only the right-panel tab content switches.

### Requirement: Collapsible node library with Team and Prompt sources

The left Node Library SHALL be collapsed to a vertical rail (48 px wide) by default. When expanded (260 px wide) it SHALL present two tabs — `Team` and `Prompt` — with a shared search input above the list and a drag hint below.

The `Team` tab SHALL list all imported teams as draggable items, each exposing drag payload MIME `application/oteam-team` (`{ teamId, teamSlug, teamName }`).

The `Prompt` tab SHALL list built-in prompt presets (at minimum: Summarize, Extract facts, Rewrite, Blank prompt) as draggable items, each exposing drag payload MIME `application/oteam-prompt` (`{ presetId, label, prompt }`).

Both item types SHALL be droppable onto the canvas. Drop coordinates SHALL translate via xyflow's `screenToFlowPosition`.

#### Scenario: Library rail expands on user action

- **GIVEN** the library is in its default collapsed rail state
- **WHEN** the user clicks the expand button
- **THEN** the library panel grows to 260 px, revealing tabs, search, and the list.

#### Scenario: Dragging a team to the canvas creates a team node

- **GIVEN** the library Team tab is visible
- **WHEN** the user drags a team item onto the canvas
- **THEN** `workflowStore.addNode(teamId, teamSlug, teamName, position)` is called with the drop coordinates, a team node appears at that position, and the workflow is marked dirty.

#### Scenario: Dragging a prompt preset creates a prompt node

- **GIVEN** the library Prompt tab is visible
- **WHEN** the user drags the "Summarize" preset onto the canvas
- **THEN** `workflowStore.addPromptNode("Summarize", "<preset prompt>", position)` is called, a prompt-kind node appears at that position, and the workflow is marked dirty.

### Requirement: Permanent right panel with Config / Run / Live tabs

The right panel SHALL always be mounted while on the Workflow page, with three tabs in this fixed order: `Config`, `Run`, `Live`. The tab bar SHALL sit at the top of the panel; the active tab's content fills the remainder.

The panel SHALL auto-select the active tab based on context, unless the user has manually picked a tab in the current session:

- When an active run exists → default to `Live`
- Otherwise, when a node is selected on the canvas → default to `Config`
- Otherwise → default to `Run`

User clicks on a tab SHALL override auto-selection for the remainder of the session, except that when a run completes and the user is still on `Live` with no manual pick, the panel MAY return to auto-selection.

#### Scenario: Config tab shows node fields when a node is selected

- **GIVEN** a workflow with at least one team node and no active run
- **WHEN** the user clicks a node on the canvas
- **THEN** the right panel switches to the Config tab and renders the `NodeConfigForm` for that node, showing at minimum: label, prompt, model, effort, auto-continue toggle.

#### Scenario: Live tab auto-activates on run start

- **GIVEN** a saved workflow is loaded and the user is on the Run tab
- **WHEN** the user clicks the primary Run button and `runStore.activeRun` becomes non-null
- **THEN** the right panel switches to the Live tab and mounts the activity monitor, chat, and node actions.

#### Scenario: Live tab disabled without a run

- **GIVEN** there is no `activeRun`
- **WHEN** the right panel renders
- **THEN** the Live tab is disabled (cannot be clicked) and, if forced active somehow, shows an empty-state placeholder with instructions to start from the Run tab.

### Requirement: Single primary Save-and-Run CTA

The Workflow toolbar SHALL expose exactly one primary call-to-action button on the right side. Its behaviour depends on state:

| State                               | Label           | Action |
|-------------------------------------|-----------------|--------|
| No workflow, or unsaved new one     | "Save & Run"    | Prompt for name, create workflow, then signal the right panel to open the Run tab |
| Existing workflow, dirty            | "Save & Run"    | Call `updateWorkflow()`, then signal the right panel to open the Run tab |
| Existing workflow, clean            | "Run"           | Signal the right panel to open the Run tab |
| Active run ongoing                  | "Running…"      | Disabled, shows a pulsing indicator |

The button SHALL have acid-green fill and glow. When dirty, it SHALL gain a gradient accent and a subtle glow pulse animation.

Keyboard shortcut `⌘S` / `Ctrl+S` SHALL save (when dirty). `⌘Enter` / `Ctrl+Enter` SHALL start a step-by-step run (when the workflow is clean and saved).

#### Scenario: Dirty workflow save-and-run flow

- **GIVEN** an existing saved workflow with unsaved edits
- **WHEN** the user clicks the primary CTA
- **THEN** `updateWorkflow()` is called, the dirty dot disappears, and the right panel switches to the Run tab.

### Requirement: Inline workflow rename

The workflow name rendered in the toolbar SHALL be click-to-edit: clicking the name converts it into an input focused at cursor position. Committing on `Enter` or blur SHALL update `currentWorkflow.name` and mark the workflow dirty. `Escape` SHALL revert.

The name SHALL be followed by a pulsing acid-green dot (`data-testid="dirty-dot"`) whenever `isDirty === true`.

#### Scenario: Renaming marks dirty

- **GIVEN** a saved clean workflow named "Research"
- **WHEN** the user clicks the name, types "Research v2", and presses Enter
- **THEN** the workflow's `currentWorkflow.name` becomes "Research v2", `isDirty` becomes `true`, and the pulsing dirty dot appears.

### Requirement: Secondary toolbar actions collected under overflow

The toolbar SHALL surface only: workflow name + dirty dot (left), `New`, `Open`, `⋯` overflow menu trigger, primary Save-and-Run CTA (right).

The overflow menu SHALL contain, in order: Save as Template, Generate All Prompts, export YAML, import YAML. No other actions SHALL be exposed as standalone toolbar buttons.

#### Scenario: Overflow menu holds import/export

- **GIVEN** the toolbar is mounted
- **WHEN** the user clicks the `⋯` overflow button
- **THEN** a menu opens containing at minimum "Export YAML" and "Import YAML" items, and no top-level toolbar button exposes these actions.

### Requirement: No blocking unsaved-changes dialog on route change

Previously, in-app route changes while the workflow was dirty popped a confirmation dialog. Under this change, that blocker SHALL NOT fire. The inline pulsing dirty dot, together with the browser's native `beforeunload` prompt for tab close, SHALL be the only unsaved-state signals.

#### Scenario: Navigation away from dirty workflow does not block

- **GIVEN** a workflow is dirty
- **WHEN** the user clicks the Home link in the top nav
- **THEN** the router navigates to `/` without showing a confirmation dialog.
