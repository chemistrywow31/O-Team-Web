## ADDED Requirements

### Requirement: Unified import dialog with source auto-detection

The Teams page SHALL expose a single "Import Team" CTA that opens one unified import dialog. The dialog SHALL contain one combined input region plus a file-drop zone, both active simultaneously, and SHALL auto-detect the import source from user input:

| Detected source | Trigger condition |
|-----------------|-------------------|
| `zip` | The user drops or picks one or more `.zip` files |
| `git` | The text input starts with `http://`, `https://`, or `git@` |
| `local` | The text input starts with `/` or `~` |
| `batch-local` | The text input contains newline-separated local paths |
| `batch-zip` | Multiple files are dropped or picked |

The dialog SHALL display the detected source as a live-updating pill near the input (e.g., "Detected: Git URL") so the user can see how their input will be interpreted before submitting.

The dialog SHALL NOT require the user to pick a tab, mode, or radio button before providing input.

#### Scenario: Dropping a ZIP triggers ZIP import

- **GIVEN** the import dialog is open and the text input is empty
- **WHEN** the user drops a file named `my-team.zip` onto the drop zone
- **THEN** the "Detected: ZIP file" pill appears and the Import button becomes enabled. Submitting calls `teamStore.uploadTeam("zip", file)`.

#### Scenario: Git URL detected from text input

- **GIVEN** the import dialog is open
- **WHEN** the user types `https://github.com/user/agent.git` into the input
- **THEN** the "Detected: Git URL" pill appears. Submitting calls `teamStore.importTeam("git", { gitUrl })`.

#### Scenario: Batch paste detects multiple local paths

- **GIVEN** the import dialog is open
- **WHEN** the user pastes two lines `/path/to/alpha` and `/path/to/beta` into the input
- **THEN** the "Detected: 2 local paths (batch)" pill appears. Submitting calls `teamStore.batchImportLocal` for each path, surfacing per-line success/failure.

#### Scenario: Ambiguous input shows validation hint

- **GIVEN** the import dialog is open
- **WHEN** the user types `github.com/user/agent` (without protocol)
- **THEN** no source is confidently detected; the Import button is disabled and a validation hint explains "Prefix Git URLs with `https://` or drop a ZIP file".

### Requirement: Team grid with Graffiti-aligned cards

The Teams page SHALL render imported teams in a responsive grid where each card shows:

- An initial-letter avatar with an acid-to-cyan gradient
- The team name and slug
- The agent count (e.g., "3 agents")
- An entry-skill badge: `/<entrySkill>` in acid green, or a pale "plain prompt" chip when `entrySkill` is `null`
- A source-type chip (ZIP / GIT / LOCAL / DEMO)

Cards SHALL translate upward by 2 px on hover with a soft shadow. Clicking a card SHALL open the team detail drawer described below.

#### Scenario: Card shows entry-skill badge when present

- **GIVEN** a team with `entrySkill === "boss"`
- **WHEN** its card renders
- **THEN** the badge text is `/boss` with the acid colour and glow.

#### Scenario: Card shows plain-prompt indicator when no entry skill

- **GIVEN** a team with `entrySkill === null`
- **WHEN** its card renders
- **THEN** the badge text is the localised "plain prompt" label in the secondary colour.

### Requirement: Team detail as slide-out drawer

The Teams page SHALL open a right-side slide-out drawer when a card is clicked, replacing the former fixed side panel. The drawer SHALL:

- Animate in from the right edge in under 240 ms
- Be closable via a close button, outside click, or Escape key
- Render sections: header (name, slug, entry-skill badge, source-type chip), metadata (created, path), rendered CLAUDE.md, delete action
- NOT block the grid from being visible behind it (the grid remains partially visible)

#### Scenario: Opening drawer does not remount on re-selection

- **GIVEN** the drawer is open for team A
- **WHEN** the user clicks team B's card
- **THEN** the drawer remains mounted and its content transitions to team B; the close-on-outside-click handler is unaffected.

### Requirement: Empty state and Load Demo

When the Teams page lists zero teams, the page SHALL render an empty state containing:

- A welcome headline
- A descriptive paragraph explaining what a team is and how to import one
- Two side-by-side CTAs: "Load Demo" (calls the existing `/api/onboarding/load-demo`) and "Import Team" (opens the unified import dialog)
- An optional illustration that is purely decorative (CSS art, no external image)

The empty state SHALL NOT show a team grid header or a search bar, to keep visual noise minimal.

#### Scenario: Empty state renders with both CTAs

- **GIVEN** no teams exist
- **WHEN** the Teams page mounts
- **THEN** neither the team grid nor the import dialog are mounted. Both "Load Demo" and "Import Team" buttons are visible. Clicking "Load Demo" shows a loading state and then populates the grid on success.
