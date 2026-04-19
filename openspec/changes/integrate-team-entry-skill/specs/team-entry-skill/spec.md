## ADDED Requirements

### Requirement: Entry-skill detection on team import

The system SHALL scan each imported team folder for A-Team-style entry-point skills and persist the discovered identifier on the team record. Detection applies to every import path: zip upload, git clone, local filesystem path, and demo seeding.

Detection algorithm (3 layers, short-circuiting on the first decisive result):

- **L1 — discovery.** Glob `<teamFsPath>/.claude/skills/*/SKILL.md`. For each match, parse YAML frontmatter and keep entries whose `disable-model-invocation` is exactly boolean `true`. The skill identifier is the immediate parent directory name (kebab-case).
- **L2 — disambiguation.** If L1 yields one candidate, use it. If it yields multiple and `boss` is among them, pick `boss` (A-Team canonical name). If it yields multiple and `boss` is absent, pick the alphabetically first candidate and log a warning so the importer can see that an arbitrary choice was made.
- **L3 — fallback.** If L1 yields zero candidates, or the team has no `.claude/skills/` directory, the persisted value is `null`.

Detection errors (unreadable file, malformed YAML, missing `SKILL.md` content) SHALL be skipped silently for that individual candidate but MUST NOT abort the overall import; they SHALL be written to the server log with the offending path.

#### Scenario: Single canonical boss skill detected

- **GIVEN** a team folder containing `.claude/skills/boss/SKILL.md` with frontmatter `disable-model-invocation: true`
- **WHEN** the team is imported
- **THEN** the resulting team record has `entrySkill: "boss"`

#### Scenario: Single branded alias detected

- **GIVEN** a team folder whose only entry skill is at `.claude/skills/levi/SKILL.md` with `disable-model-invocation: true`
- **WHEN** the team is imported
- **THEN** the resulting team record has `entrySkill: "levi"`

#### Scenario: Multiple candidates with boss wins

- **GIVEN** a team folder containing entry-point skills at both `.claude/skills/boss/SKILL.md` and `.claude/skills/levi/SKILL.md`
- **WHEN** the team is imported
- **THEN** the resulting team record has `entrySkill: "boss"`

#### Scenario: Multiple candidates without boss falls back alphabetically

- **GIVEN** a team folder containing entry-point skills at `.claude/skills/levi/SKILL.md` and `.claude/skills/a-team/SKILL.md` with no `boss` skill
- **WHEN** the team is imported
- **THEN** the resulting team record has `entrySkill: "a-team"` and the server log records a warning naming both candidates

#### Scenario: No entry-point skill present

- **GIVEN** a team folder whose SKILL.md files all have `disable-model-invocation: false` or omit the field
- **WHEN** the team is imported
- **THEN** the resulting team record has `entrySkill: null`

#### Scenario: No `.claude/skills/` directory at all

- **GIVEN** a team folder without a `.claude/skills/` subdirectory
- **WHEN** the team is imported
- **THEN** the resulting team record has `entrySkill: null` and detection logs no errors

#### Scenario: Malformed YAML frontmatter on one candidate

- **GIVEN** a team folder with two SKILL.md files, one with valid `disable-model-invocation: true` frontmatter and one with syntactically broken YAML
- **WHEN** the team is imported
- **THEN** the valid skill is used as `entrySkill`, the broken file is skipped, and a server warning is logged naming the broken path
- **AND** import completes successfully

### Requirement: Entry-skill persistence on team documents

The Team persistence layer SHALL expose an optional `entrySkill` field of type `string | null`. The field SHALL default to `null` for all newly created teams and MUST remain `null` for every team record that existed before this change is deployed until such a team is re-imported.

#### Scenario: New team default value

- **WHEN** a team is created without detection producing a candidate
- **THEN** the stored document has `entrySkill: null`

#### Scenario: Pre-existing team unchanged until re-import

- **GIVEN** a team record written to the database before this change was deployed
- **WHEN** the application is deployed
- **THEN** the record's `entrySkill` reads as `null` without any migration running
- **AND** re-importing the same team from its source overwrites `entrySkill` with the freshly detected value

### Requirement: Entry-skill surfaced in team API response

The team detail endpoint SHALL include `entrySkill` in its response body. The team list endpoint MAY include it as well for clients that render library-level badges.

#### Scenario: Team detail response includes entry skill

- **GIVEN** a team whose stored `entrySkill` is `"boss"`
- **WHEN** a client fetches the team detail endpoint
- **THEN** the response JSON includes the field `entrySkill: "boss"`

#### Scenario: Plain-prompt team detail response

- **GIVEN** a team whose stored `entrySkill` is `null`
- **WHEN** a client fetches the team detail endpoint
- **THEN** the response JSON includes the field `entrySkill: null`

### Requirement: Entry-skill invocation in node command assembly

The command assembler SHALL accept an optional `entrySkill` input. When `entrySkill` is a non-empty string, the assembled `rawPrompt` MUST begin with `/<entrySkill> ` (the literal slash, the skill name, a single space) before any user-supplied prompt text and before the handoff suffix. When `entrySkill` is `null`, empty, or omitted, the assembler MUST produce the exact byte sequence it produces today (no leading slash, no extra whitespace).

The prefix MUST NOT be applied to node-reference expansion output (the `{{node:<id>}}` expansion continues to operate on the rawPrompt after prefixing, which yields the same expanded text either way).

Shell escaping SHALL remain byte-for-byte identical to the current implementation; the slash character requires no additional escaping.

#### Scenario: Team with entry skill produces prefixed command

- **GIVEN** a team with `entrySkill: "boss"` and a user prompt `"Implement login form"`
- **WHEN** the runner assembles the CLI command for a non-last node with upstream context
- **THEN** the resulting `rawPrompt` starts with the line `/boss Implement login form`
- **AND** the handoff suffix appears after exactly one blank line
- **AND** the shell command string embeds the prefixed prompt inside the same `claude -p "..."` invocation used today

#### Scenario: Team with entry skill but empty user prompt

- **GIVEN** a team with `entrySkill: "boss"` and no user prompt configured for the node
- **WHEN** the runner assembles the command
- **THEN** the resulting `rawPrompt` starts with a line containing exactly `/boss` (no trailing space, no user text)
- **AND** the handoff suffix appears after exactly one blank line

#### Scenario: Team without entry skill preserves legacy output

- **GIVEN** a team with `entrySkill: null` and a user prompt `"Implement login form"`
- **WHEN** the runner assembles the command
- **THEN** the resulting `rawPrompt` and CLI command string are byte-for-byte identical to the output the current assembler produces for the same inputs

#### Scenario: Follow-up prompt with entry skill

- **GIVEN** a team with `entrySkill: "boss"` and a follow-up prompt to an already-running node
- **WHEN** the runner assembles the follow-up command
- **THEN** the resulting `rawPrompt` starts with `/boss ` followed by the user's follow-up text
- **AND** the follow-up suffix (lighter handoff-update instruction) is preserved unchanged after the prompt body

#### Scenario: Node-reference expansion still runs after prefixing

- **GIVEN** a team with `entrySkill: "boss"` and a user prompt containing `{{node:upstream-1}}`
- **WHEN** the runner assembles the command with upstream outputs available
- **THEN** the resulting `rawPrompt` starts with `/boss ` and the `{{node:upstream-1}}` token has been expanded into the corresponding `<output>` block

### Requirement: Re-import refreshes entry-skill detection

The system SHALL re-run entry-skill detection whenever an existing team is re-imported or its source files are replaced on disk by the user. The stored `entrySkill` value MUST reflect the result of the latest detection, including transitioning from a value to `null` when the entry skill is removed from the team folder.

#### Scenario: Newly added boss skill picked up on re-import

- **GIVEN** an already-imported team with `entrySkill: null`
- **WHEN** the user re-imports the same team after adding `.claude/skills/boss/SKILL.md` with `disable-model-invocation: true`
- **THEN** the stored `entrySkill` becomes `"boss"`

#### Scenario: Removed entry skill transitions back to null

- **GIVEN** an already-imported team with `entrySkill: "boss"`
- **WHEN** the user re-imports the same team after deleting `.claude/skills/boss/`
- **THEN** the stored `entrySkill` becomes `null`

### Requirement: UI indicator for entry-skill state

The client SHALL render a visual indicator on each team card (and in the team detail panel) that shows the current entry-skill state. A non-null `entrySkill` renders as a slash-prefixed badge (e.g., `/boss`, `/levi`). A null `entrySkill` renders as a low-emphasis "plain prompt" label. The indicator MUST be readable without hover and MUST not obscure other team metadata (name, agent count).

#### Scenario: Team with entry skill shows slash badge

- **GIVEN** a team with `entrySkill: "boss"` appearing in the team library view
- **WHEN** the user views the team card
- **THEN** a badge labelled `/boss` is visible on the card

#### Scenario: Team without entry skill shows plain-prompt indicator

- **GIVEN** a team with `entrySkill: null` appearing in the team library view
- **WHEN** the user views the team card
- **THEN** a low-emphasis label reading "plain prompt" is visible on the card
