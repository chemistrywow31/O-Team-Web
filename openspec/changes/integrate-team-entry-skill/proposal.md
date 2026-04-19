## Why

A-Team now ships every generated team with a mandatory entry-point skill at `.claude/skills/boss/SKILL.md` (canonical name) or a branded alias such as `/levi`, `/a-team`. These skills carry `disable-model-invocation: true`, which means the team's coordinator workflow only runs when the invoker explicitly prepends `/<skill>` to the prompt. O-Team-Web's runner currently ships plain prompts through `claude -p "<prompt>"`, so for any A-Team team that now requires an entry skill the coordinator never fires — the node drops into ad-hoc model behaviour and the phased workflow A-Team promised never executes.

Smoke-tested on 2026-04-19 against Claude Code CLI 2.1.114: prepending `/skillname ` to the first line of a multi-line `claude -p` prompt triggers `disable-model-invocation: true` skills exactly once and leaves trailing handoff blocks intact. Without the slash, the skill is invisible to the model. Fixing this requires detecting the entry skill at team-import time and wiring the prefix into command assembly.

## What Changes

- **New** 3-layer entry-skill detection during team import:
  - L1 — glob `<teamFsPath>/.claude/skills/*/SKILL.md`, parse frontmatter, select entries whose `disable-model-invocation` is `true`
  - L2 — if multiple candidates, prefer the folder named `boss` (A-Team canonical); otherwise the lone match; otherwise null
  - L3 — no match → `entrySkill = null` (old behaviour preserved byte-for-byte)
- **New** `entrySkill: string | null` persisted on Team (shared type + Mongoose schema, default `null`)
- **Modified** command-assembler (`packages/server/src/runner/command-assembler.ts`): when `entrySkill` is supplied, the rawPrompt is prefixed with `/<entrySkill> ` ahead of the user prompt and handoff suffix; the rest of the assembly logic (suffix selection, node-ref expansion, shell escaping) is unchanged
- **Modified** workflow runner (`packages/server/src/runner/workflow-runner.ts`): look up the executing team's `entrySkill` and pass it through `AssembleOptions`
- **New** team detail API response surfaces `entrySkill` so clients can render it
- **New** team card / detail UI badge showing `/boss`, `/levi`, etc. — or a "plain prompt" indicator when `entrySkill` is null
- **New** re-scan on (re-)import, so replacing a team folder picks up newly added or renamed entry skills
- Backward compatibility: existing teams in the database default to `null` until re-imported; their node executions produce the exact same command string as today

## Capabilities

### New Capabilities

- `team-entry-skill`: detection, persistence, surfacing, and invocation of A-Team entry-point skills so O-Team-Web pipelines activate each team's coordinator workflow instead of bypassing it with plain prompts

### Modified Capabilities

_None._ The team-service module has no live spec file today, and `chat-execution` governs chat-turn flow above the assembler's prompt-concatenation layer; neither needs requirement changes for this work.

## Impact

- **Affected code**
  - `packages/server/src/services/team-service.ts` — add `detectEntrySkill(teamPath)`; call from every import path (zip, git, local, demo)
  - `packages/shared/src/types/team.ts` — add `entrySkill?: string | null`
  - `packages/server/src/models/team.model.ts` — new schema field with default `null`
  - `packages/server/src/runner/command-assembler.ts` — `AssembleOptions.entrySkill`, prefix handling
  - `packages/server/src/runner/workflow-runner.ts` — fetch team entrySkill, forward to assembler
  - `packages/server/src/api/*` (team detail route) — include `entrySkill` in response
  - `packages/client/src/**` (team card + detail panel) — entry-skill badge
- **Tests**
  - unit: `detectEntrySkill` for L1 (single skill), L2 (multiple, `boss` wins), L3 (none), malformed frontmatter, missing `.claude` directory
  - unit: `assembleCommand` with and without `entrySkill`, with empty user prompt, with follow-up suffix, with `{{node:<id>}}` references preserved after prefix
  - integration: `workflow-runner` happy path produces a CLI command that starts with `/boss ` for a team whose `entrySkill` is `"boss"`, and a command without any leading slash for a team whose `entrySkill` is `null`
- **APIs**: team detail response grows by one optional field (non-breaking)
- **Dependencies**: YAML frontmatter parsing — confirm existing parser (e.g., `gray-matter`, `js-yaml`) during design; add only if not already available
- **Runtime**: detection runs once per import; no background sweep; existing DB rows show "plain prompt" until re-uploaded
- **Documentation**: update the README section "How It Connects to A-Team" to mention that teams with entry-point skills are now invoked through their coordinator

## Out of Scope

- Giving O-Team-Web its own `/boss` launcher — this repo is the product being built by D-Team, not a coordinator-style team
- Auto-invocable skills (those without `disable-model-invocation`) — the model handles those without a prefix, no O-Team-Web change needed
- Per-node manual override of `entrySkill` in the canvas UI — deferred to a follow-up change if users ask for it
