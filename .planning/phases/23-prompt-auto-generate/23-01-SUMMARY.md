---
phase: 23-prompt-auto-generate
plan: 01
subsystem: api
tags: [claude-cli, prompt-generation, topological-sort, child_process]

requires:
  - phase: 03-workflow-canvas
    provides: Workflow model with nodes, edges, and node config
  - phase: 02-team-management
    provides: TeamService.getById with claudeMdFull content

provides:
  - PromptGenService with assembleMetaPrompt and generatePrompts methods
  - POST /workflows/:workflowId/generate-prompts API endpoint
  - Topological ordering utility for workflow nodes

affects: [23-prompt-auto-generate plan 02, frontend prompt generation UI]

tech-stack:
  added: []
  patterns: [child_process.execFile for one-shot CLI calls, Kahn BFS topological sort]

key-files:
  created:
    - packages/server/src/services/prompt-gen-service.ts
    - packages/server/src/services/__tests__/prompt-gen-service.test.ts
  modified:
    - packages/server/src/api/workflows.router.ts

key-decisions:
  - "Used child_process.execFile (not node-pty) for one-shot claude -p calls - no interactive PTY needed"
  - "Single meta-prompt for all target nodes with JSON array response - reduces API calls"
  - "Team CLAUDE.md truncated to 2000 chars in meta-prompt to prevent token overflow"
  - "resolveTopologicalOrder made static (not private) for testability"

patterns-established:
  - "execFile + promisify for non-interactive CLI subprocess calls"
  - "MetaPromptNode interface for structured prompt assembly input"

requirements-completed: [prompt-autogen]

duration: 4min
completed: 2026-03-28
---

# Phase 23 Plan 01: Prompt Auto-Generate Server Service Summary

**PromptGenService assembles meta-prompts with workflow objective, team CLAUDE.md, and pipeline topology, then spawns claude -p for AI-generated node prompts**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-28T14:17:39Z
- **Completed:** 2026-03-28T14:21:43Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- PromptGenService with assembleMetaPrompt (pure function) and generatePrompts (async with claude -p spawn)
- POST /workflows/:workflowId/generate-prompts endpoint with express-validator input validation
- 14 unit tests covering all behaviors: position detection, objective resolution, error handling, filtering

## Task Commits

Each task was committed atomically:

1. **Task 1: Create PromptGenService with meta-prompt assembly and claude -p generation** - `246e7d8` (feat)
2. **Task 2: Add POST /workflows/:workflowId/generate-prompts endpoint** - `31b92c0` (feat)

_TDD Task 1 had a separate RED phase commit: `f3e01fb` (test)_

## Files Created/Modified
- `packages/server/src/services/prompt-gen-service.ts` - PromptGenService with generatePrompts, assembleMetaPrompt, resolveTopologicalOrder, determinePosition
- `packages/server/src/services/__tests__/prompt-gen-service.test.ts` - 14 unit tests covering all behaviors
- `packages/server/src/api/workflows.router.ts` - Added POST /:workflowId/generate-prompts route with validation

## Decisions Made
- Used child_process.execFile (promisified) instead of node-pty for claude -p calls since this is a one-shot non-interactive command, not an interactive PTY session
- Single meta-prompt instructs Claude to generate prompts for ALL target nodes at once, returning a JSON array; reduces subprocess spawns
- Team CLAUDE.md content truncated to 2000 characters in meta-prompt to prevent token overflow while preserving key capabilities
- Made resolveTopologicalOrder static (not private) for direct testability via bracket notation access

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all data sources wired, no placeholder data.

## Next Phase Readiness
- Server-side prompt generation service and API endpoint complete
- Ready for Plan 02 to add frontend UI (auto-generate button, generate-all toolbar action)
- PromptGenService exports are available for import by the workflows router

## Self-Check: PASSED

- All 3 created/modified files verified on disk
- All 2 task commits verified in git log (246e7d8, 31b92c0)
- 14 tests passing, TypeScript compiles cleanly

---
*Phase: 23-prompt-auto-generate*
*Completed: 2026-03-28*
