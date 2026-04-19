## Context

O-Team-Web's runner invokes each pipeline node via `claude -p "<prompt>" --output-format stream-json --verbose --dangerously-skip-permissions`, where `<prompt>` is assembled by `packages/server/src/runner/command-assembler.ts` from an optional user prompt plus a handoff suffix. A-Team's generated teams now require every pipeline to start with a slash-prefixed entry-skill invocation (canonical `/boss`, branded variants `/levi`, `/a-team`, etc.) because the entry skill carries `disable-model-invocation: true` and the coordinator workflow only runs when the invoker types the slash explicitly.

A 2026-04-19 smoke test against Claude Code CLI 2.1.114 confirmed:
- `claude -p "/entrysmoketest run"` triggers a `disable-model-invocation: true` skill (marker appears in assistant output and result line, `num_turns: 1`)
- `claude -p "entrysmoketest run"` does not trigger — the model does not even see the skill in its skill list
- Multi-line prompts with the slash on line 1 still trigger the skill and keep trailing handoff blocks intact

Team metadata is stored in MongoDB (`TeamModel`) with existing fields `name`, `slug`, `source`, `fsPath`, `claudeMdPreview`, `agentCount`. The `js-yaml` library is already a dependency at `packages/server`. Team imports have four creation sites: `TeamService.createFromZip`, a nested `createFromLocal` call inside git-zip-extraction, `TeamService.createFromGit`, `TeamService.createFromLocal`, plus `DemoService.createTeam` for demo seeding.

## Goals / Non-Goals

**Goals**
- Detect A-Team entry-point skills deterministically on every team import path
- Persist the detected skill identifier so runtime never has to re-scan the filesystem
- Produce the same CLI command as today for teams without an entry skill (byte-for-byte backwards compatibility)
- Produce a CLI command prefixed with `/<entrySkill> ` for teams with an entry skill, so the A-Team coordinator workflow fires
- Surface `entrySkill` in the API response and the UI so users know which teams run via a coordinator

**Non-Goals**
- Adding O-Team-Web's own launcher skill (this repo is a product, not a coordinator team)
- Handling auto-invocable skills (no `disable-model-invocation: true`) — the model already invokes those without a prefix
- Per-node manual override of entry skill in the canvas UI — can be a follow-up change if requested
- Historical migration that re-imports pre-existing teams — they stay at `entrySkill: null` until the user re-imports

## Decisions

### D1. Canonical name `boss` wins, alphabetical fallback, no abort on ambiguity

A-Team's `output-structure.md` rule #166 requires every generated team to ship `skills/boss/SKILL.md`, and that is the name most cross-team orchestrations will key on. When a team has multiple entry-point skills (canonical `boss` plus a branded alias, e.g. `levi`), we pick `boss`. When no `boss` is present, we pick the alphabetically first candidate and emit a warning to the server log so the user can see that an arbitrary choice was made. Returning `null` on ambiguity would strand teams whose author only used a branded name.

**Alternatives considered**
- Require human confirmation on ambiguous teams → adds UX friction to a background import path
- Treat ambiguity as an error and refuse import → breaks the entire team over a second entry skill the author almost certainly did not want to use as primary

### D2. Reuse `js-yaml` for frontmatter parsing, new `skill-md-parser` utility

`js-yaml` is already installed (`packages/server/package.json`). A small utility `packages/server/src/utils/skill-md-parser.ts` exports `parseSkillFrontmatter(content: string): { disableModelInvocation: boolean; [k: string]: unknown } | null`, which slices the leading `---\n…\n---` block with a regex and runs `yaml.load` on it. The utility handles missing frontmatter, malformed YAML, and non-boolean `disable-model-invocation` by returning `null`, which the caller interprets as "skip this candidate".

**Alternatives considered**
- Add `gray-matter` dependency → unnecessary; the shape we need is trivial and adding a dep costs install time plus a review burden
- Hand-rolled parsing without YAML → brittle against tabs, quoting, and multi-value `allowed-tools`

### D3. Detection lives in `TeamService` next to `claude-md-parser`

`detectEntrySkill(teamFsPath: string): Promise<string | null>` goes in `packages/server/src/services/team-service.ts` (or a sibling utility if the file grows too large). Every `TeamModel.create({...})` site calls it and stores the result. This keeps the import paths symmetric and avoids drift between zip / git / local / demo.

**Alternatives considered**
- Detect at runtime in `workflow-runner` → the filesystem could change between import and run; we would re-parse YAML on every node spawn
- Detect in the DB layer via a hook → spreads logic across persistence concerns and makes it invisible to the demo path

### D4. Prefix is `/<entrySkill> ` placed before both prompt and suffix, inside rawPrompt

The prefix lives in `rawPrompt` (the same string passed to `escapeForShell`), not concatenated onto the shell command, so the existing shell-escaping logic applies unchanged. The slash is ASCII `0x2F` — `escapeForShell` does not transform it. Node-reference expansion (`{{node:<id>}}`) still runs on `rawPrompt` after prefixing, producing the identical expanded text either way because the reference tokens appear in the user prompt body, not in the prefix.

**Alternatives considered**
- Prepend outside `rawPrompt` (as a separate CLI argument) → Claude Code CLI has no separate "slash command" flag for `-p`; the slash must appear at the start of the prompt text itself
- Place the slash on its own line with a newline before user prompt → smoke test showed `/boss args` on the same line works, so keeping the natural inline form avoids an extra blank line and matches A-Team's documented examples

### D5. Schema default `null` on `entrySkill`, no migration script

Mongoose default `null` plus TypeScript `entrySkill?: string | null` means existing documents read as `null` without a backfill. Users who care about older teams can re-import them; the new field is therefore additive and rollback-safe (dropping the column from the schema also leaves all documents readable).

**Alternatives considered**
- Run a migration that walks every existing team's fsPath → would work, but timing-sensitive (folders may have been deleted) and offers no benefit over lazy re-import

### D6. UI indicator as a subtle badge on the team card; no redesign of team detail panel

Client work is scoped to the minimal signal needed: a `/boss`-style pill on the team card, a small label in the detail panel. No layout change to the existing cards — badge anchors to the agent-count row.

## Risks / Trade-offs

- **[Risk] Claude Code CLI changes slash-command parsing for `-p` prompts** → **Mitigation**: the smoke test fixture is kept in-repo as an integration test against the installed `claude` binary; CI runs it whenever the CLI version bumps
- **[Risk] A team declares `disable-model-invocation: true` on a non-coordinator skill** → **Mitigation**: L2 disambiguation picks `boss` when present; in the rare case of a branded alias colliding with an unrelated utility skill that also disables model invocation, the server logs the alphabetical fallback so the user sees the decision; team authors can resolve by adding a `boss` SKILL.md
- **[Risk] YAML frontmatter parsing on adversarial input** → **Mitigation**: `yaml.load` with default safe schema rejects `!!js/function` tags; wrap parse in try/catch and drop the offending candidate without aborting the import
- **[Risk] `escapeForShell` future change inadvertently transforms `/`** → **Mitigation**: assembler unit test pins the output for a known entrySkill; any regression flips a test
- **[Trade-off] We persist the skill name, not the full skill metadata** → keeping `entrySkill` as a string means we cannot later show the skill's description in the UI without re-scanning; acceptable for now because the user already reads SKILL.md when authoring the team
- **[Trade-off] Alphabetical fallback can surprise team authors** → accepting that risk because refusing to import or requiring interactive disambiguation is worse UX for a background detection step; warning log plus UI badge gives the author a clear signal

## Migration Plan

1. Deploy schema change — `entrySkill?: string | null` with default `null`. Zero-downtime; Mongoose silently treats missing fields as null on read.
2. Deploy new detection and assembler logic behind no feature flag (the `null` branch preserves legacy behaviour).
3. Communicate to users: "re-import your A-Team teams to activate coordinator workflows."
4. Rollback: revert code; `entrySkill` in stored documents becomes ignored. No data lost, no integrity issues.

## Open Questions

- Should we eventually expose a per-node override in the canvas UI so users can run a node "in plain-prompt mode" even when the team has an entry skill? Deferred to a follow-up; current assumption is that users who want plain-prompt mode will just upload a team without an entry skill.
- Should the team list endpoint include `entrySkill` alongside `name` / `agentCount` for library-level badges? The spec allows it; the implementation should include it unless response payload size becomes a concern (it will not at current scale).
