## ADDED Requirements

### Requirement: Activity hub with three tabs

The Activity page at `/activity` SHALL render a single-page hub with three tabs in this fixed order: `Live`, `History`, `Schedules`. The tab bar SHALL sit below a page header containing the title "Activity" and a compact summary (e.g., "2 live · 34 total this week").

Tab selection SHALL be reflected in the URL via the `tab` query parameter (`?tab=live | history | schedules`). Navigating with a tab query SHALL select the corresponding tab on mount. If `tab` is absent, the `Live` tab SHALL be the default.

#### Scenario: Default tab is Live

- **GIVEN** the user navigates to `/activity`
- **WHEN** the page mounts
- **THEN** the Live tab is active and its content is visible.

#### Scenario: Tab selection is URL-addressable

- **GIVEN** the user navigates directly to `/activity?tab=schedules`
- **WHEN** the page mounts
- **THEN** the Schedules tab is active and its content is visible without a visible tab-switch animation.

### Requirement: Live tab mirrors the legacy Dashboard behaviour

The Live tab SHALL list all runs whose state is `RUNNING`, `PAUSED_FOR_REVIEW`, or `CHECKING`. Each row SHALL show:

- A pulsing status dot (colour depends on state)
- Workflow name
- Progress fraction (e.g., `2/7`)
- Elapsed time since start
- Action buttons: `Open` (opens the run detail drawer), `Cancel` (disabled unless state is `RUNNING`), `Delete`

The Live tab SHALL subscribe to the dashboard socket rooms for all currently active runs so state updates are reflected in real time.

#### Scenario: Live tab empty state

- **GIVEN** no runs are in an active state
- **WHEN** the Live tab renders
- **THEN** the tab shows an empty-state card with text "No runs right now" and a CTA "Start one from Workflows" linking to `/w`.

#### Scenario: Cancel disabled while paused for review

- **GIVEN** an active run in state `PAUSED_FOR_REVIEW`
- **WHEN** the Live tab renders its row
- **THEN** the Cancel button is disabled and a tooltip explains "Approve or skip this node first".

### Requirement: History tab with day grouping and state filter chips

The History tab SHALL fetch completed runs via `fetchRuns` with pagination (20 per page) and group visible rows by day (YYYY-MM-DD) with a sticky header per group showing the date and the count of runs in that group.

A filter chip row above the list SHALL expose: `All`, `Complete`, `Failed`, `Cancelled`. Selecting a chip SHALL re-fetch with the corresponding state filter and reflect the selection in the `state` query parameter.

Pagination SHALL render as Prev / Next buttons and show the current page number.

#### Scenario: History day grouping

- **GIVEN** three runs finishing on 2026-04-19 and two on 2026-04-18
- **WHEN** the History tab renders
- **THEN** the list shows two groups: a header "2026-04-19 · 3 runs" followed by the 2026-04-19 rows, then a header "2026-04-18 · 2 runs" followed by the 2026-04-18 rows.

#### Scenario: State filter chip changes query

- **GIVEN** the History tab is on the All chip
- **WHEN** the user clicks the Failed chip
- **THEN** the URL becomes `/activity?tab=history&state=ERROR`, the list refetches, and only runs with state `ERROR` appear.

### Requirement: Run detail drawer

Any tab that lists runs SHALL open a right-side slide-over drawer when a row's primary action is triggered. The drawer SHALL:

- Be mounted at the Activity page level (not re-mounted per row)
- Animate in from the right edge in under 240 ms
- Be closable via the close button, outside click, or Escape key
- Reflect the selected run in the `run` query parameter (`?run=<runId>`)
- Contain the same content sections as today's RunDetailPanel: header (state, name, times), progress bar, node list with per-node resume links, workspace tree, cost summary

Navigating to `/activity?run=<runId>` directly SHALL auto-open the drawer on mount with that run selected. The tab selection in this case SHALL default to `Live` if the run is active, else `History`.

#### Scenario: Drawer URL preserves selection

- **GIVEN** the user clicks `Open` on a History tab row with run id `r-123`
- **WHEN** the drawer opens
- **THEN** the URL becomes `/activity?tab=history&run=r-123` and the run's detail is visible in the drawer.

#### Scenario: Drawer closes on Escape

- **GIVEN** the drawer is open
- **WHEN** the user presses Escape
- **THEN** the drawer animates closed and the `run` query param is removed from the URL.

### Requirement: Schedules tab with inline enable toggle

The Schedules tab SHALL list all saved schedules in a card layout (one card per schedule) with the following content per card:

- Schedule name and linked workflow name
- Cron expression in mono font, plus a human-readable next-fire time
- Last-fire timestamp
- An inline toggle switch for `enabled` that persists immediately via `scheduleStore.update`
- A `Run now` button
- An `Edit` button (opens the existing schedule dialog)
- A `Delete` button with confirm

The tab SHALL show a New Schedule CTA above the list that opens the existing schedule-create dialog.

#### Scenario: Inline enable toggle persists without modal

- **GIVEN** a disabled schedule
- **WHEN** the user clicks its enable toggle
- **THEN** the toggle flips to "on", `updateSchedule({ enabled: true })` is called, and a success toast appears — without opening a dialog.

### Requirement: Legacy route redirects into Activity

The router SHALL redirect legacy run/schedule paths to the new Activity hub with appropriate query params:

| Legacy path         | Redirect target                                 |
|---------------------|-------------------------------------------------|
| `/runs`             | `/activity?tab=history`                         |
| `/runs/:runId`      | `/activity?tab=history&run=:runId`              |
| `/schedules`        | `/activity?tab=schedules`                       |

#### Scenario: Deep-linked run history page redirects

- **GIVEN** a user navigates to `/runs/r-123`
- **WHEN** the router resolves
- **THEN** the browser URL becomes `/activity?tab=history&run=r-123` and the Activity hub loads with the History tab active and the run drawer open on `r-123`.
