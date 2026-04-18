---
phase: 15-workflow-template-browser
plan: "01"
subsystem: client-store-i18n
tags: [zustand, i18n, workflow-store, template-browser, tdd]
dependency_graph:
  requires: []
  provides:
    - fetchWorkflowList store method
    - loadFromTemplate store method
    - deleteWorkflowById store method
    - browser.* i18n keys (EN + zh-TW)
  affects:
    - packages/client/src/stores/workflowStore.ts
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json
tech_stack:
  added: []
  patterns:
    - Zustand store method for list-only fetch (no state mutation)
    - Shallow copy pattern for template node/edge loading
    - Conditional canvas reset on delete (current workflow check)
key_files:
  created: []
  modified:
    - packages/client/src/stores/workflowStore.ts
    - packages/client/src/__tests__/workflowStore.test.ts
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json
decisions:
  - fetchWorkflowList returns data without mutating store state (panel manages its own list)
  - loadFromTemplate shallow-copies nodes/edges to prevent reference sharing with template source
  - deleteWorkflowById conditionally resets canvas only when deleting the currently-loaded workflow
metrics:
  duration: 2min
  completed: "2026-03-24T12:50:00Z"
  tasks_completed: 2
  tasks_total: 2
  test_count: 37
  test_pass: 37
---

# Phase 15 Plan 01: Store Methods + i18n Keys Summary

Three new workflowStore methods (fetchWorkflowList, loadFromTemplate, deleteWorkflowById) with 12 TDD tests, plus 12 browser.* i18n keys in both EN and zh-TW.

## What Was Done

### Task 1: Add fetchWorkflowList, loadFromTemplate, deleteWorkflowById to workflowStore (TDD)
- **RED**: Wrote 12 failing tests covering all three new methods
- **GREEN**: Implemented three methods in workflowStore with proper interface declarations
- `fetchWorkflowList(isTemplate)` - calls `workflowsApi.fetchWorkflows()` and returns `Workflow[]` without setting currentWorkflow
- `loadFromTemplate(template)` - resets canvas, copies template nodes/edges via shallow clone, sets isDirty=true, clears currentWorkflow
- `deleteWorkflowById(id)` - calls `workflowsApi.deleteWorkflow()`, resets canvas only if deleted workflow is the current one, propagates errors
- **Commit**: 44a0416

### Task 2: Add all i18n translation keys for browser panel (EN + zh-TW)
- Added 12 `browser.*` keys to both en.json and zh-TW.json
- Keys cover: tab labels (workflows/templates), actions (open/useTemplate/new), empty states (noWorkflows/noTemplates), confirmation dialogs (deleteConfirm/unsavedChanges), toast messages (deleted/deleteFailed), and node count display
- Both JSON files validated as valid JSON
- **Commit**: 263fb14

## Verification Results

- All 37 workflowStore tests pass (25 existing + 12 new)
- Both en.json and zh-TW.json are valid JSON
- All 12 browser.* keys present in both language files

## Deviations from Plan

None - plan executed exactly as written.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 44a0416 | feat(15-01): add fetchWorkflowList, loadFromTemplate, deleteWorkflowById to workflowStore |
| 2 | 263fb14 | feat(15-01): add browser panel i18n keys for EN and zh-TW |

## Self-Check: PASSED

All files exist, all commits verified, all tests passing (37/37).
