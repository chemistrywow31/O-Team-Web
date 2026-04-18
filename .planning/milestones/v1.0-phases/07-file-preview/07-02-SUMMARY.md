---
phase: 07-file-preview
plan: 02
subsystem: api
tags: [fs.watch, socket.io, workspace, real-time, debounce]

# Dependency graph
requires:
  - phase: 04-single-node-execution
    provides: WorkflowRunner, PTYManager, Socket.IO infrastructure
  - phase: 05-multi-node-pipeline
    provides: Node state machine, terminal state handling
provides:
  - WorkspaceWatcher service with fs.watch recursive monitoring
  - Debounced workspace:change Socket.IO event emission
  - Runner lifecycle integration (auto-start/stop with run state)
affects: [07-file-preview, frontend-file-tree]

# Tech tracking
tech-stack:
  added: []
  patterns: [fs.watch recursive monitoring, per-file debounce timers, stat-based changeType detection]

key-files:
  created:
    - packages/server/src/services/workspace-watcher.ts
    - packages/server/src/__tests__/workspace-watcher.test.ts
  modified:
    - packages/server/src/runner/workflow-runner.ts
    - packages/server/src/__tests__/workflow-runner.test.ts

key-decisions:
  - "stat-based changeType detection normalizes platform differences (macOS rename vs Linux add/delete)"
  - "Per-file debounce key (runId:filename) rather than global debounce for precise event deduplication"
  - "Watcher stops only on true terminal states (COMPLETE, CANCELLED) not PAUSED"

patterns-established:
  - "Singleton service pattern for WorkspaceWatcher matching workflowRunner/ptyManager pattern"
  - "fs.watch callback with stat check for cross-platform changeType normalization"

requirements-completed: [FILE-14]

# Metrics
duration: 4min
completed: 2026-03-23
---

# Phase 7 Plan 2: Workspace Watcher Summary

**WorkspaceWatcher service with fs.watch recursive monitoring, 200ms debounced Socket.IO workspace:change events, and automatic runner lifecycle integration**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-23T16:47:17Z
- **Completed:** 2026-03-23T16:51:46Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- WorkspaceWatcher class monitors workspace directories using fs.watch with recursive flag
- Events debounced at 200ms per file to coalesce rapid writes into single Socket.IO emissions
- changeType detection via stat check: file exists = "add"/"change", ENOENT = "unlink"
- Watcher automatically starts when run begins and stops on COMPLETE or CANCELLED terminal states
- 9 new tests covering emit, debounce, relative paths, stop, cleanup, idempotency, and changeType detection

## Task Commits

Each task was committed atomically:

1. **Task 1: WorkspaceWatcher service with TDD** - `5eca095` (feat)
2. **Task 2: Integrate watcher with WorkflowRunner lifecycle** - `fc7594f` (feat)

## Files Created/Modified
- `packages/server/src/services/workspace-watcher.ts` - WorkspaceWatcher class with start/stop/stopAll, debounced event emission
- `packages/server/src/__tests__/workspace-watcher.test.ts` - 9 tests covering all watcher behaviors
- `packages/server/src/runner/workflow-runner.ts` - Added watcher start/stop calls at run lifecycle boundaries
- `packages/server/src/__tests__/workflow-runner.test.ts` - Added workspace-watcher mock to prevent test breakage

## Decisions Made
- Used stat-based changeType detection to normalize platform differences (macOS fires "rename" for both add and delete, Linux varies). Checking file existence after the event is reliable cross-platform.
- Per-file debounce key pattern (runId:filename) ensures rapid writes to the same file produce a single event, while writes to different files are not blocked by each other.
- Watcher only stops on true terminal states (COMPLETE, CANCELLED). PAUSED runs keep the watcher active since execution may resume via approve or rerun.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- WorkspaceWatcher is ready for frontend file tree integration
- workspace:change events are being emitted to the correct Socket.IO rooms
- Plans 03 and 04 can implement the frontend FileTree component and preview UI

---
*Phase: 07-file-preview*
*Completed: 2026-03-23*
