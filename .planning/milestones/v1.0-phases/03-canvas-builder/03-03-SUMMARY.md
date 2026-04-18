---
phase: 03-canvas-builder
plan: 03
subsystem: ui
tags: [react-flow, xyflow, canvas, drag-drop, undo-toast, graffiti-theme]

# Dependency graph
requires:
  - phase: 01-project-foundation
    provides: "shared types (WorkflowNode, WorkflowEdge, NodeConfig), React+Vite client skeleton"
  - phase: 03-canvas-builder
    plan: 02
    provides: "workflowStore with nodes/edges/addNode/deleteElements/undoDelete, Zustand selectors"
provides:
  - "AgentNode custom React Flow node component with Graffiti styling"
  - "WorkflowCanvas with drag-drop, edge creation, delete+undo handlers"
  - "UndoToast auto-dismiss component with 3s default"
affects: [03-canvas-builder, 04-single-node-execution, 10-visual-polish]

# Tech tracking
tech-stack:
  added: ["@xyflow/react"]
  patterns: [react-flow-node-type-registration, external-drag-drop-data-transfer, undo-toast-pattern]

key-files:
  created:
    - packages/client/src/components/canvas/AgentNode.tsx
    - packages/client/src/components/canvas/AgentNode.css
    - packages/client/src/components/canvas/WorkflowCanvas.tsx
    - packages/client/src/components/canvas/WorkflowCanvas.css
    - packages/client/src/components/canvas/UndoToast.tsx
    - packages/client/src/components/canvas/UndoToast.css
    - packages/client/src/__tests__/AgentNode.test.tsx
    - packages/client/src/__tests__/WorkflowCanvas.test.tsx
  modified:
    - packages/client/package.json

key-decisions:
  - "Installed @xyflow/react as dependency (not in initial package.json, required for canvas)"
  - "Used AgentNodeData interface with index signature for React Flow generic type compatibility"
  - "deleteKeyCode={null} on ReactFlow to disable default delete, custom onKeyDown for undo support"
  - "application/oteam-team MIME type for drag-and-drop data transfer from TeamLibraryPanel"
  - "Added cleanup() in afterEach for test DOM isolation (happy-dom does not auto-cleanup)"

patterns-established:
  - "React Flow nodeTypes registration: const nodeTypes = { agentNode: AgentNode } outside component"
  - "External drag-drop pattern: onDragOver preventDefault + onDrop with JSON.parse of dataTransfer"
  - "UndoToast pattern: useEffect setTimeout with cleanup, role=alert for accessibility"
  - "WorkflowNode to React Flow Node conversion: map with AgentNodeData type assertion"

requirements-completed: [CANV-01, CANV-02, CANV-04]

# Metrics
duration: 4min
completed: 2026-03-23
---

# Phase 3 Plan 3: Canvas Components Summary

**Custom AgentNode + WorkflowCanvas with React Flow, external drag-drop, edge creation with validation, and 3s auto-dismiss UndoToast**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-23T10:30:51Z
- **Completed:** 2026-03-23T10:35:15Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- AgentNode custom React Flow component with teamSlug, label, source/target handles, autoProceed badge, and Graffiti styling
- WorkflowCanvas wrapping React Flow with external drag-drop from TeamLibraryPanel, edge creation (self-connect and duplicate prevention), and keyboard delete with undo toast
- UndoToast with 3-second auto-dismiss, Undo button callback, role=alert for accessibility, and timer cleanup on unmount
- 15 tests passing (6 AgentNode + 9 WorkflowCanvas/UndoToast)

## Task Commits

Each task was committed atomically:

1. **Task 1: AgentNode custom component** - `2f114f8` (feat)
2. **Task 2: WorkflowCanvas + UndoToast + drag-drop + delete** - `838f8d2` (feat)

## Files Created/Modified
- `packages/client/src/components/canvas/AgentNode.tsx` - Custom React Flow node with team info and handles
- `packages/client/src/components/canvas/AgentNode.css` - BEM styling with Graffiti theme vars
- `packages/client/src/components/canvas/WorkflowCanvas.tsx` - React Flow wrapper with all canvas handlers
- `packages/client/src/components/canvas/WorkflowCanvas.css` - Canvas layout and controls theming
- `packages/client/src/components/canvas/UndoToast.tsx` - Auto-dismiss toast with Undo action
- `packages/client/src/components/canvas/UndoToast.css` - Toast positioning and Graffiti styling
- `packages/client/src/__tests__/AgentNode.test.tsx` - 6 tests for AgentNode rendering
- `packages/client/src/__tests__/WorkflowCanvas.test.tsx` - 9 tests for UndoToast and WorkflowCanvas
- `packages/client/package.json` - Added @xyflow/react dependency

## Decisions Made
- Installed @xyflow/react as production dependency (required for React Flow canvas, was not in initial package.json)
- Used AgentNodeData interface with `[key: string]: unknown` index signature for React Flow generic type compatibility
- Set deleteKeyCode={null} on ReactFlow to disable its built-in delete handling, allowing custom onKeyDown handler that triggers undo toast
- Used `application/oteam-team` as custom MIME type for drag-and-drop data transfer between TeamLibraryPanel and canvas
- Added explicit cleanup() in afterEach blocks because happy-dom test environment does not auto-cleanup the DOM between tests

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed @xyflow/react dependency**
- **Found during:** Task 1 (AgentNode implementation)
- **Issue:** @xyflow/react was not listed in client package.json; required for Handle, Position, ReactFlow imports
- **Fix:** Ran `npm install @xyflow/react` in packages/client
- **Files modified:** packages/client/package.json, package-lock.json
- **Verification:** Import succeeds, all tests pass
- **Committed in:** 2f114f8 (Task 1 commit)

**2. [Rule 1 - Bug] Added DOM cleanup between tests**
- **Found during:** Task 1 (AgentNode tests)
- **Issue:** happy-dom does not auto-cleanup between tests, causing DOM pollution (AUTO badge from previous test leaking into next)
- **Fix:** Added afterEach(() => cleanup()) in test describe blocks
- **Files modified:** packages/client/src/__tests__/AgentNode.test.tsx
- **Verification:** All 6 AgentNode tests pass without false positives
- **Committed in:** 2f114f8 (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both auto-fixes necessary for functionality and test correctness. No scope creep.

## Issues Encountered
- Pre-existing server build error in teams.router.ts (TS2345 type mismatch) -- out of scope for this plan, client code is unaffected

## Known Stubs
None -- all components are fully implemented with store integration wired.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- AgentNode and WorkflowCanvas ready for CanvasPage assembly (Plan 05)
- WorkflowCanvas expects TeamLibraryPanel to provide drag data via `application/oteam-team` MIME type (Plan 04)
- UndoToast pattern established for reuse in other delete operations

## Self-Check: PASSED

- All 9 created/modified files verified present on disk
- Both task commits (2f114f8, 838f8d2) verified in git log
- All 15 tests confirmed passing

---
*Phase: 03-canvas-builder*
*Completed: 2026-03-23*
