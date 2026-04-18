---
phase: 14-pipeline-auto-config
plan: 01
subsystem: api
tags: [typescript, node-pty, command-assembly, context-relay, nanoid, tdd]

# Dependency graph
requires:
  - phase: 03-canvas-workflow
    provides: NodeConfig interface, WorkflowNode, workflowStore DEFAULT_NODE_CONFIG
  - phase: 04-run-execution
    provides: Run interface, RunNode interface, WorkflowRunner structure
provides:
  - NodeConfig.prompt field on shared type
  - Run.taskName field on shared type
  - RunNode.prompt field on shared type
  - assembleCommand pure function for CLI command generation
  - PROMPT_SUFFIX constant with context/output instructions
  - setupContext for context directory and task-prompt.md creation
  - relayOutput for output.md to input.md file copy
  - cleanupContext for orchestrator-managed file removal
  - nanoid installed on server package
  - DEFAULT_NODE_CONFIG with prompt="" and autoProceed=true
affects: [14-02-PLAN, 14-03-PLAN]

# Tech tracking
tech-stack:
  added: [nanoid@^5.1.7 (server)]
  patterns: [pure-function module for command assembly, async IO module for context relay, targeted file cleanup]

key-files:
  created:
    - packages/server/src/runner/command-assembler.ts
    - packages/server/src/runner/context-relay.ts
    - packages/server/src/__tests__/command-assembler.test.ts
    - packages/server/src/__tests__/context-relay.test.ts
  modified:
    - packages/shared/src/types/workflow.ts
    - packages/shared/src/types/run.ts
    - packages/client/src/stores/workflowStore.ts
    - packages/server/package.json

key-decisions:
  - "Backslash escaping added before quote/dollar/backtick escaping to prevent double-escaping"
  - "Context cleanup uses targeted file removal (input.md, task-prompt.md, output.md) + rmdir, not recursive rm of context/"
  - "Updated existing test fixtures across 5 test files to include new prompt/taskName fields"

patterns-established:
  - "Pure function modules in runner/ for testable logic (command-assembler.ts)"
  - "Async IO modules in runner/ with fs/promises mocking for context relay"
  - "Non-fatal cleanup pattern: try-catch per directory with logger.warn"

requirements-completed: [prompt-config, context-relay]

# Metrics
duration: 15min
completed: 2026-03-24
---

# Phase 14 Plan 01: Types + Core Modules Summary

**Shared type extensions (NodeConfig.prompt, Run.taskName, RunNode.prompt), command-assembler pure function with shell escaping, and context-relay async IO module with targeted cleanup -- 16 new tests passing**

## Performance

- **Duration:** 15 min
- **Started:** 2026-03-24T08:31:53Z
- **Completed:** 2026-03-24T08:47:48Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments
- Extended shared types: NodeConfig gains `prompt`, Run gains `taskName`, RunNode gains `prompt`
- Created command-assembler.ts pure function that assembles `claude -p "..."` commands with proper shell escaping (quotes, dollar signs, backticks)
- Created context-relay.ts with setupContext/relayOutput/cleanupContext for file-based context passing between pipeline nodes
- Installed nanoid on server for task name auto-generation (Plan 02)
- Updated DEFAULT_NODE_CONFIG to prompt-centric defaults (prompt="", autoProceed=true)

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared types + command-assembler module with tests** - `5539b65` (feat)
2. **Task 2: Context relay module with tests + install nanoid** - `c0e66ae` (feat)

_Note: TDD tasks combined RED+GREEN in single commits since type changes were prerequisite dependencies_

## Files Created/Modified
- `packages/shared/src/types/workflow.ts` - Added `prompt: string` as first field in NodeConfig
- `packages/shared/src/types/run.ts` - Added `taskName: string` to Run, `prompt: string` to RunNode
- `packages/client/src/stores/workflowStore.ts` - Updated DEFAULT_NODE_CONFIG with prompt="" and autoProceed=true
- `packages/server/src/runner/command-assembler.ts` - Pure function: assembleCommand + PROMPT_SUFFIX constant
- `packages/server/src/runner/context-relay.ts` - Async functions: setupContext, relayOutput, cleanupContext
- `packages/server/src/__tests__/command-assembler.test.ts` - 9 unit tests covering all branches
- `packages/server/src/__tests__/context-relay.test.ts` - 7 unit tests covering all branches
- `packages/server/package.json` - Added nanoid ^5.1.7 dependency
- `packages/shared/src/__tests__/types.test.ts` - Updated fixtures for new fields
- `packages/client/src/__tests__/workflowStore.test.ts` - Updated fixtures for new defaults
- `packages/client/src/__tests__/workflows-api.test.ts` - Updated fixtures for new prompt field
- `packages/client/src/__tests__/runStore.test.ts` - Updated fixtures for prompt and taskName
- `packages/client/src/__tests__/useRunSocket.test.ts` - Updated fixtures for prompt and taskName

## Decisions Made
- Backslash escaping is performed first (before quote/dollar/backtick) to prevent double-escaping in assembled commands
- Context cleanup uses targeted file removal per the research Pitfall 4 recommendation, not recursive rm of context/ directory
- Updated 5 existing test files to include new type fields, preventing regression failures from type changes

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated existing test fixtures for new required type fields**
- **Found during:** Task 2 (full test suite verification)
- **Issue:** Adding required fields (prompt to NodeConfig/RunNode, taskName to Run) caused 5 existing test files to fail because their mock objects were missing the new fields
- **Fix:** Added prompt and taskName fields to mock objects in types.test.ts, workflowStore.test.ts, workflows-api.test.ts, runStore.test.ts, useRunSocket.test.ts
- **Files modified:** 5 test files across shared/client packages
- **Verification:** All 78 affected tests pass
- **Committed in:** c0e66ae (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug fix for test fixtures)
**Impact on plan:** Essential fix for test compatibility. No scope creep.

## Issues Encountered
None - plan executed smoothly with only the expected test fixture updates needed.

## Known Stubs
None - all modules are fully implemented with real logic, no placeholder data.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Shared types ready for Plan 02 (backend integration into WorkflowRunner/RunService/RunModel)
- command-assembler.ts ready to be called from WorkflowRunner.startNode
- context-relay.ts ready to be called from WorkflowRunner lifecycle hooks
- nanoid available on server for task name auto-generation
- DEFAULT_NODE_CONFIG ready for Plan 03 (frontend NodeConfigPanel restructuring)

## Self-Check: PASSED

- All 8 key files exist on disk
- Both task commits (5539b65, c0e66ae) found in git log
- 16 new tests passing (9 command-assembler + 7 context-relay)

---
*Phase: 14-pipeline-auto-config*
*Completed: 2026-03-24*
