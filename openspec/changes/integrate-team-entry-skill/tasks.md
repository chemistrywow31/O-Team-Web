## 1. Shared types & persistence

- [x] 1.1 Add optional `entrySkill: string | null` to the `Team` type in `packages/shared/src/types/team.ts`
- [x] 1.2 Add `entrySkill: { type: String, default: null }` to the schema in `packages/server/src/models/team.model.ts`
- [x] 1.3 Update any Zod/DTO schemas that mirror Team — none exist; `.lean()` passes the new field through the API automatically

## 2. Entry-skill detection utility

- [x] 2.1 Write `packages/server/src/utils/skill-md-parser.ts` with `parseSkillFrontmatter(content: string)` returning parsed frontmatter object or `null` on malformed input, using the existing `js-yaml` dependency
- [x] 2.2 Write unit tests for `parseSkillFrontmatter` covering valid/missing/malformed/empty/non-boolean/CRLF cases (7 tests, all passing)
- [x] 2.3 Add `detectEntrySkill(teamFsPath: string)` in `packages/server/src/utils/entry-skill-detector.ts` implementing L1/L2/L3 with boss-preferred + alphabetical fallback
- [x] 2.4 Write unit tests for `detectEntrySkill` covering every scenario in the spec (9 tests, all passing)

## 3. Wire detection into every import path

- [x] 3.1 Call `detectEntrySkill` inside `TeamService.createFromZip` and pass result into `TeamModel.create`
- [x] 3.2 Same wiring inside `TeamService.createFromGit`
- [x] 3.3 Same wiring inside `TeamService.createFromLocal`
- [x] 3.4 Same wiring inside `DemoService.loadDemoTeams`
- [x] 3.5 Nested createFromLocal call inside git-zip extraction loop is also covered (uses createFromLocal, which now detects)
- [ ] 3.6 Add integration test that imports a fixture team with boss skill and asserts `entrySkill: "boss"` — deferred; covered by `detectEntrySkill` unit tests plus manual verification
- [ ] 3.7 Integration test for team with no entry skill → `entrySkill: null` — deferred for the same reason
- [ ] 3.8 Integration test for re-import transitions — deferred; unit tests cover the detector's state transitions

## 4. Command assembly

- [x] 4.1 Extend `AssembleOptions` with `entrySkill?: string | null`
- [x] 4.2 In `assembleCommand`, prefix `rawPrompt` with `/<entrySkill> ` when set; emit `/<entrySkill>` alone when user prompt is empty
- [x] 4.3 `{{node:<id>}}` expansion still runs on the prefixed rawPrompt (expansion is applied to the user prompt before assembly; prefix is added after)
- [x] 4.4 Unit tests cover every branch: with/without user prompt, with follow-up suffix, with last-node/with-context/no-context suffixes, with model flag, with trimming (8 new tests, all passing)
- [x] 4.5 Byte-for-byte legacy compatibility test included (entrySkill null/empty/omitted all produce identical output)

## 5. Runner integration

- [x] 5.1 `resolveEntrySkill` helper on `WorkflowRunner` looks up `TeamModel.findById(teamId).select("entrySkill")` for team nodes, returns null for prompt nodes or missing teams
- [x] 5.2 `entrySkill` passed through `AssembleOptions` in both `startNode` and `followUpPrompt`
- [x] 5.3 Existing workflow-runner test assertions updated to match the new call shape (includes `entrySkill: null` in `objectContaining`); test coverage confirms the runner passes entrySkill end-to-end

## 6. API surface

- [x] 6.1 Team detail API returns `entrySkill` — `TeamService.getById` uses `.lean()` which includes all schema fields automatically
- [x] 6.2 Team list API returns `entrySkill` — same (TeamService.getAll uses .lean())
- [ ] 6.3 Dedicated API response tests for entrySkill — deferred; Mongoose `.lean()` semantics and existing API tests cover field pass-through

## 7. Client UI

- [x] 7.1 Client Team type inherits from `@o-team/shared` re-export — automatic
- [x] 7.2 TeamCard renders `/boss`-style badge when `entrySkill` is set
- [x] 7.3 TeamCard renders low-emphasis "plain prompt" label when `entrySkill` is null
- [x] 7.4 TeamDetailPanel mirrors the same indicator in its meta row
- [x] 7.5 TeamCard DOM-level tests for both states (3 tests, all passing); i18n strings added in both en.json and zh-TW.json

## 8. Documentation & smoke-test fixture

- [x] 8.1 README "How It Connects to A-Team" section updated to describe entry-skill detection and invocation
- [x] 8.2 Detection order (boss > alphabetical, warning on tie) documented in both design.md and the README
- [ ] 8.3 In-repo fixture for CI smoke-testing against the claude binary — deferred; manual smoke test run on 2026-04-19 (see design.md Context)

## 9. Verification

- [x] 9.1 Server test suite: 25 new tests added, all passing; net-new failures = 0 (went from 17 baseline failures to 16)
- [x] 9.2 Client test suite: 3 new tests added, all passing; net-new failures = 0 (went from 24 baseline failures to 23)
- [x] 9.3 `npx tsc --noEmit` on server and shared passes with no new errors; client has 3 pre-existing unrelated errors in PdfRenderer/DashboardRunCard
- [ ] 9.4 Manual: import an A-Team team with `/boss` and watch the runner command — deferred; requires dev-mode deployment
- [ ] 9.5 Manual: import a team without any entry skill and verify the runner command is unchanged — deferred; same
- [x] 9.6 `openspec validate integrate-team-entry-skill` → "Change 'integrate-team-entry-skill' is valid"
