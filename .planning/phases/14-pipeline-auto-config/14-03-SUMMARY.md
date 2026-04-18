---
phase: 14-pipeline-auto-config
plan: 03
subsystem: ui
tags: [react, i18n, zustand, canvas, prompt-config, task-name]

# Dependency graph
requires:
  - phase: 14-pipeline-auto-config
    provides: "Shared types (NodeConfig.prompt, Run.taskName) and workflowStore DEFAULT_NODE_CONFIG"
provides:
  - "Prompt-centric NodeConfigPanel with Advanced toggle for power-user fields"
  - "Task name input in RunControls passed through runStore to runs-api"
  - "i18n keys for prompt, advanced, taskName in en.json and zh-TW.json"
affects: [pipeline-auto-config, execution-ui]

# Tech tracking
tech-stack:
  added: []
  patterns: [advanced-toggle-collapsed-by-default, prompt-centric-config-layout]

key-files:
  created: []
  modified:
    - packages/client/src/components/canvas/NodeConfigPanel.tsx
    - packages/client/src/components/canvas/NodeConfigPanel.css
    - packages/client/src/components/canvas/RunControls.tsx
    - packages/client/src/components/canvas/RunControls.css
    - packages/client/src/stores/runStore.ts
    - packages/client/src/lib/runs-api.ts
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json
    - packages/client/src/__tests__/NodeConfigPanel.test.tsx
    - packages/client/src/__tests__/RunControls.test.tsx
    - packages/client/src/__tests__/runStore.test.ts
    - packages/client/src/__tests__/runs-api.test.ts

key-decisions:
  - "Advanced toggle collapsed by default hiding command/workingDir/readPaths/writePaths"
  - "Prompt textarea as second field after Label with 5 rows and vertical resize"
  - "Empty taskName converted to undefined before API call to avoid sending empty strings"
  - "Updated existing tests for new layout rather than writing separate test files"

patterns-established:
  - "Advanced toggle pattern: useState(false) with conditional render for power-user fields"
  - "Optional API parameter pattern: spread conditional inclusion in POST body"

requirements-completed: [prompt-config, context-relay]

# Metrics
duration: 6min
completed: 2026-03-24
---

# Phase 14 Plan 03: UI Changes Summary

**Prompt-centric NodeConfigPanel with Advanced toggle for power-user fields and task name input in RunControls wired to API**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-24T08:51:59Z
- **Completed:** 2026-03-24T08:58:29Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments
- Restructured NodeConfigPanel to show prompt textarea as primary field below Label, with autoProceed/timeout/envVars visible by default
- Hidden command/workingDir/readPaths/writePaths behind an Advanced toggle (collapsed by default)
- Added task name text input to RunControls between mode toggle and run button
- Updated runStore.startRun and runs-api.createRun to accept and pass optional taskName
- Added 6 new i18n keys to both en.json and zh-TW.json
- Updated all affected tests (NodeConfigPanel, RunControls, runStore, runs-api) with 5 new test cases

## Task Commits

Each task was committed atomically:

1. **Task 1: Restructure NodeConfigPanel with prompt textarea and Advanced toggle** - `72682cf` (feat)
2. **Task 2: Add task name input to RunControls + update runStore and runs-api** - `93e16bc` (feat)

## Files Created/Modified
- `packages/client/src/components/canvas/NodeConfigPanel.tsx` - Restructured with prompt textarea and Advanced toggle
- `packages/client/src/components/canvas/NodeConfigPanel.css` - Added textarea and advanced-toggle styles
- `packages/client/src/components/canvas/RunControls.tsx` - Added task name input and taskName state
- `packages/client/src/components/canvas/RunControls.css` - Added task-name input styles
- `packages/client/src/stores/runStore.ts` - Extended startRun with optional taskName parameter
- `packages/client/src/lib/runs-api.ts` - Extended createRun with optional taskName in POST body
- `packages/client/src/i18n/en.json` - Added 6 new canvas i18n keys
- `packages/client/src/i18n/zh-TW.json` - Added 6 new canvas i18n keys (Traditional Chinese)
- `packages/client/src/__tests__/NodeConfigPanel.test.tsx` - Updated for Advanced toggle layout, added prompt tests
- `packages/client/src/__tests__/RunControls.test.tsx` - Added taskName tests, updated startRun expectations
- `packages/client/src/__tests__/runStore.test.ts` - Added taskName passthrough test
- `packages/client/src/__tests__/runs-api.test.ts` - Added taskName inclusion/exclusion tests

## Decisions Made
- Advanced toggle collapsed by default: Power-user fields (command, workingDir, readPaths, writePaths) are hidden since prompt-centric workflow auto-generates commands
- Prompt textarea uses 5 rows with vertical resize for comfortable input
- Empty taskName converted to `undefined` before API call using `taskName || undefined` pattern
- Task name input disabled when `!canRun && !isDirty` to match visual state feedback
- Updated existing test files rather than creating new ones to keep test organization consistent
- Added `prompt` field to test defaultConfig fixture for type compliance

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated existing test fixtures for new NodeConfig.prompt field**
- **Found during:** Task 1
- **Issue:** NodeConfigPanel test defaultConfig was missing the `prompt` field added in Plan 14-01 to NodeConfig type
- **Fix:** Added `prompt: "Analyze the codebase"` to test fixture, restructured test assertions for Advanced toggle layout
- **Files modified:** packages/client/src/__tests__/NodeConfigPanel.test.tsx
- **Verification:** All 300+ client tests pass
- **Committed in:** 72682cf (Task 1 commit)

**2. [Rule 1 - Bug] Updated RunControls and runs-api test expectations for taskName parameter**
- **Found during:** Task 2
- **Issue:** startRun now passes `undefined` as third arg, tests expected exactly 2 args; mockRun missing taskName field
- **Fix:** Updated test expectations to include `undefined` third argument, added taskName to mock fixtures
- **Files modified:** packages/client/src/__tests__/RunControls.test.tsx, packages/client/src/__tests__/runStore.test.ts, packages/client/src/__tests__/runs-api.test.ts
- **Verification:** All 305 client tests pass
- **Committed in:** 93e16bc (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs in test fixtures)
**Impact on plan:** Both auto-fixes necessary for type compliance and test correctness. No scope creep.

## Issues Encountered
- Server tests (run-service, runs.router, zip-validator, team-service) failing with missing `prompt`/`taskName` fields in test fixtures, but these are pre-existing failures from Plan 14-01's type changes, not caused by this plan. Out of scope for this plan.

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all data flows are wired end-to-end (prompt textarea to workflowStore, taskName input through runStore to runs-api).

## Next Phase Readiness
- All client-side UI for prompt-centric config is complete
- Server-side support for prompt and taskName fields depends on Plan 14-01 and 14-02
- Ready for integration testing once server changes are committed

## Self-Check: PASSED

All 9 files verified present. Both task commits (72682cf, 93e16bc) verified in git log.

---
*Phase: 14-pipeline-auto-config*
*Completed: 2026-03-24*
