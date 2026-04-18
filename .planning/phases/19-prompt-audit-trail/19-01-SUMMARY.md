---
phase: 19-prompt-audit-trail
plan: 01
subsystem: api, runner
tags: [prompt-audit, command-assembler, workflow-runner, rest-api]

requires:
  - phase: 16-chat-first-execution
    provides: "assembleCommand string return, ChatPtyManager spawn, stream-json execution"
provides:
  - "AssembledCommand interface with { command, fullPrompt } dual return"
  - "prompt.md audit trail written per node execution (before spawn)"
  - "Follow-up prompt appending to prompt.md with timestamp separator"
  - "GET /runs/:runId/nodes/:nodeId/prompt REST endpoint"
affects: [19-prompt-audit-trail, frontend-prompt-viewer]

tech-stack:
  added: []
  patterns: ["prompt audit trail via filesystem (prompt.md per node per run)"]

key-files:
  created: []
  modified:
    - "packages/server/src/runner/command-assembler.ts"
    - "packages/server/src/runner/workflow-runner.ts"
    - "packages/server/src/api/runs.router.ts"
    - "packages/server/src/runner/__tests__/command-assembler.test.ts"
    - "packages/server/src/__tests__/command-assembler.test.ts"
    - "packages/server/src/runner/__tests__/workflow-runner.test.ts"
    - "packages/server/src/__tests__/workflow-runner.test.ts"

key-decisions:
  - "AssembledCommand stores raw unescaped prompt (rawPrompt) separate from shell-escaped command"
  - "prompt.md written via fs.writeFileSync (sync) before spawn to guarantee ordering"
  - "Follow-up appends use fs.appendFileSync with --- separator and ISO timestamp"
  - "GET prompt endpoint returns { content: null } for missing files rather than 404"

patterns-established:
  - "Prompt audit trail: {workingDir}/{runId}/prompt.md contains full prompt history"
  - "Follow-up separator format: \\n---\\n[Follow-up: ISO timestamp]\\n"

requirements-completed: [prompt-audit]

duration: 5min
completed: 2026-03-28
---

# Phase 19 Plan 01: Prompt Audit Trail Summary

**AssembledCommand dual return with prompt.md filesystem audit trail and GET endpoint for prompt retrieval**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-28T10:58:04Z
- **Completed:** 2026-03-28T11:03:46Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- assembleCommand now returns { command, fullPrompt } via AssembledCommand interface, preserving raw unescaped prompt text
- WorkflowRunner writes prompt.md before spawn and appends follow-up prompts with timestamped separators
- GET /runs/:runId/nodes/:nodeId/prompt endpoint reads prompt.md for debugging and audit workflows
- All 74 tests pass across 4 test files (25 command-assembler + 49 workflow-runner)

## Task Commits

Each task was committed atomically:

1. **Task 1: Modify assembleCommand to return { command, fullPrompt } and update all call sites** - `ba03d4b` (feat)
2. **Task 2: Add GET /runs/:runId/nodes/:nodeId/prompt API endpoint** - `63183aa` (feat)

## Files Created/Modified
- `packages/server/src/runner/command-assembler.ts` - Added AssembledCommand interface, changed return type from string to object
- `packages/server/src/runner/workflow-runner.ts` - Destructured assembled result, writes prompt.md before spawn, appends on follow-up
- `packages/server/src/api/runs.router.ts` - Added GET prompt endpoint with path/fsPromises imports
- `packages/server/src/runner/__tests__/command-assembler.test.ts` - Updated destructuring, added 5 fullPrompt tests
- `packages/server/src/__tests__/command-assembler.test.ts` - Updated destructuring for AssembledCommand return type
- `packages/server/src/runner/__tests__/workflow-runner.test.ts` - Updated mock to return AssembledCommand, added fs mock methods
- `packages/server/src/__tests__/workflow-runner.test.ts` - Updated mock to return AssembledCommand, added fs mock methods

## Decisions Made
- AssembledCommand stores rawPrompt (unescaped) as fullPrompt field, separate from shell-escaped command string
- prompt.md written synchronously (writeFileSync) before spawn to guarantee file exists when process starts
- Follow-up prompts appended with `\n---\n[Follow-up: ISO timestamp]\n` separator for clear delineation
- GET prompt endpoint returns `{ content: null }` for missing prompt.md files (graceful fallback for old runs)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all functionality is fully wired.

## Next Phase Readiness
- prompt.md audit trail is fully functional on the server side
- Plan 02 (frontend prompt viewer) can now read prompts via GET /runs/:runId/nodes/:nodeId/prompt
- All existing tests continue to pass with the updated return type

---
*Phase: 19-prompt-audit-trail*
*Completed: 2026-03-28*
