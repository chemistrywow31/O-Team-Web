---
phase: 03-canvas-builder
plan: 02
subsystem: ui
tags: [zustand, api-client, workflows, nanoid, typescript]

# Dependency graph
requires:
  - phase: 01-project-foundation
    provides: "shared types (Workflow, WorkflowNode, WorkflowEdge, NodeConfig), api-client base"
  - phase: 02-teams-management
    provides: "api-client pattern (apiGet/apiPost/apiDelete), teamStore pattern, teams-api pattern"
provides:
  - "apiPut generic function in api-client.ts"
  - "workflows-api.ts with typed functions for all 5 workflow CRUD endpoints"
  - "workflowStore with full node/edge management, isDirty tracking, delete with undo"
affects: [03-canvas-builder, 04-single-node-execution]

# Tech tracking
tech-stack:
  added: [nanoid]
  patterns: [workflow-store-pattern, api-put-helper]

key-files:
  created:
    - packages/client/src/lib/workflows-api.ts
    - packages/client/src/__tests__/workflows-api.test.ts
    - packages/client/src/__tests__/workflowStore.test.ts
  modified:
    - packages/client/src/lib/api-client.ts
    - packages/client/src/stores/workflowStore.ts
    - packages/client/package.json

key-decisions:
  - "Used nanoid for client-side node ID generation (lightweight, URL-safe, no collision risk for local use)"
  - "Store separates nodes/edges from currentWorkflow for independent canvas manipulation"
  - "deleteElements cascades to connected edges automatically (prevents orphaned edges)"
  - "saveAsTemplate does NOT update currentWorkflow (template is a copy, not a state change)"

patterns-established:
  - "apiPut pattern: same as apiPost but with PUT method, placed after apiPost in api-client.ts"
  - "Workflow store pattern: nodes/edges as top-level arrays (not nested in currentWorkflow) for direct canvas binding"
  - "DeletedElements snapshot pattern: store last deleted batch for single-level undo"

requirements-completed: [CANV-05, CANV-06]

# Metrics
duration: 4min
completed: 2026-03-23
---

# Phase 3 Plan 2: Workflow Data Layer Summary

**Zustand workflowStore with 12 actions (CRUD, node management, undo, isDirty tracking) and typed workflows-api client with apiPut helper**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-23T10:22:27Z
- **Completed:** 2026-03-23T10:26:18Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Added apiPut to api-client.ts completing the HTTP method set (GET/POST/PUT/DELETE)
- Created workflows-api.ts with typed functions for all 5 workflow endpoints (list, detail, create, update, delete) with isTemplate query filter
- Replaced the shell workflowStore with a full 12-action Zustand implementation including loadWorkflow, createWorkflow, updateWorkflow, saveAsTemplate, addNode, deleteElements, undoDelete, updateNodeConfig, updateNodes, updateEdges, resetWorkflow, clearError
- All 33 tests pass (8 for workflows-api, 25 for workflowStore)

## Task Commits

Each task was committed atomically:

1. **Task 1: apiPut + workflows-api client + tests** - `49b7b6c` (feat)
2. **Task 2: workflowStore full implementation + tests** - `cf67104` (feat)

_Note: TDD tasks had RED-GREEN phases verified for each task._

## Files Created/Modified
- `packages/client/src/lib/api-client.ts` - Added apiPut generic function for PUT requests
- `packages/client/src/lib/workflows-api.ts` - Typed API functions for all 5 workflow endpoints
- `packages/client/src/__tests__/workflows-api.test.ts` - 8 tests for workflows-api
- `packages/client/src/stores/workflowStore.ts` - Full Zustand store with 12 actions
- `packages/client/src/__tests__/workflowStore.test.ts` - 25 tests for workflowStore
- `packages/client/package.json` - Added nanoid dependency

## Decisions Made
- Used nanoid for client-side node ID generation (lightweight, URL-safe, no collision risk for single-user local tool)
- Stored nodes/edges as top-level arrays in store (not nested in currentWorkflow) for direct @xyflow/react canvas binding
- deleteElements cascades to connected edges automatically to prevent orphaned edges
- saveAsTemplate does NOT update currentWorkflow (creates a separate copy as template)
- DEFAULT_NODE_CONFIG uses timeoutSeconds: 300 and autoProceed: false as spec defaults

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed nanoid dependency**
- **Found during:** Task 2 (workflowStore implementation)
- **Issue:** nanoid not in client package.json, required for addNode ID generation
- **Fix:** Ran `npm install nanoid` in packages/client
- **Files modified:** packages/client/package.json, package-lock.json
- **Verification:** Import succeeds, tests pass
- **Committed in:** cf67104 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Necessary dependency installation. No scope creep.

## Issues Encountered
- Pre-existing server build error in teams.router.ts (TS2345 type mismatch) -- out of scope for this plan, client build succeeds

## Known Stubs
None -- all store actions are fully implemented with API integration wired.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- workflowStore is ready for canvas UI components (Plan 03+) to consume
- All store actions match the interface expected by @xyflow/react integration
- workflows-api is ready for backend workflow endpoints (already implemented in Plan 01)

---
*Phase: 03-canvas-builder*
*Completed: 2026-03-23*
