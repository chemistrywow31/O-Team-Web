## ADDED Requirements

### Requirement: Three-destination top navigation

The application SHALL present a single horizontal top navigation bar (56 px tall, fixed) exposing exactly three primary destinations — Home, Workflow, Activity — labelled in the user's active language. The left cluster holds a brand mark + wordmark that navigates to Home on click. The right cluster holds a command-palette trigger and a language switcher.

The previous left-edge icon-only sidebar SHALL NOT be mounted on any page.

#### Scenario: Primary destinations render on every authenticated page

- **GIVEN** the app is loaded at any route
- **WHEN** the top navigation mounts
- **THEN** the DOM exposes nav links with `data-testid` values `nav-home`, `nav-workflow`, and `nav-activity`, each containing a localised label and an icon.

#### Scenario: Active destination indicated visually

- **GIVEN** the user is viewing the `/w` route
- **WHEN** the top navigation renders
- **THEN** the Workflow link receives the `active` / `--active` class, an acid-green accent colour, and an underline glow; the other two links remain in the secondary-text colour.

#### Scenario: Brand mark returns to Home

- **GIVEN** the top nav is mounted on any route
- **WHEN** the user clicks the brand mark
- **THEN** the router navigates to `/`.

### Requirement: Canonical routes and legacy redirects

The router SHALL define four canonical routes that the redesigned surfaces occupy:

| Path          | Component     |
|---------------|---------------|
| `/`           | `HomePage`    |
| `/w`          | `WorkflowPage` (new, unsaved workflow) |
| `/w/:workflowId` | `WorkflowPage` (load-by-id) |
| `/activity`   | Activity view (initially aliases `RunsPage` until Round 2 ships) |

The router SHALL redirect legacy paths to the new canonical ones without loss of information:

| Legacy path              | Redirect target |
|--------------------------|-----------------|
| `/dashboard`             | `/`             |
| `/canvas`                | `/w`            |
| `/canvas/:workflowId`    | `/w/:workflowId` |

Legacy pages that are not yet redesigned (`/teams`, `/chains`, `/runs`, `/runs/:runId`, `/schedules`) SHALL remain reachable at their current paths with their current components.

#### Scenario: Legacy canvas deep link preserves the workflow id

- **GIVEN** a user navigates to `/canvas/abc123`
- **WHEN** the router resolves
- **THEN** the browser URL becomes `/w/abc123` and the Workflow page loads that workflow.

#### Scenario: Legacy dashboard redirects to Home

- **GIVEN** a user navigates to `/dashboard`
- **WHEN** the router resolves
- **THEN** the browser URL becomes `/` and the Home page renders.

### Requirement: Command palette

The top nav SHALL expose a command palette that opens on `⌘K` (macOS) or `Ctrl+K` (other platforms), or by clicking the palette trigger button.

The palette SHALL:

- Display an always-focused search input
- List at minimum: New workflow → navigates to `/w`, Go to Home → `/`, Go to Activity → `/activity`, Manage Teams → `/teams`
- Filter the list as the user types (case-insensitive substring match on label)
- Close on `Escape`, on outside-click, or after selecting a command
- Render above other UI with a blurred backdrop

#### Scenario: Keyboard shortcut opens the palette

- **GIVEN** the user is on any page with the top nav mounted
- **WHEN** the user presses `⌘K` (or `Ctrl+K`)
- **THEN** the palette dialog appears, its input is focused, and the default command list is visible.

#### Scenario: Selecting a command navigates and closes the palette

- **GIVEN** the palette is open with the default command list
- **WHEN** the user clicks "New workflow"
- **THEN** the router navigates to `/w` and the palette unmounts.

### Requirement: Active-run badge on Activity destination

The Activity destination SHALL display a small pulsing badge whose text is the count of active runs (`dashboardRuns.length`) whenever that count is greater than zero. The badge SHALL NOT render when the count is zero.

#### Scenario: Badge appears when runs are active

- **GIVEN** the `runStore.dashboardRuns` array has two entries
- **WHEN** the top nav renders
- **THEN** a badge with text "2" is visible on the Activity link with `data-testid="topnav-active-badge"`.

#### Scenario: Badge hidden when no active runs

- **GIVEN** the `runStore.dashboardRuns` array is empty
- **WHEN** the top nav renders
- **THEN** no element with `data-testid="topnav-active-badge"` exists in the DOM.
