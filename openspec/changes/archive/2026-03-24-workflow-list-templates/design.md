## Context

The Canvas page currently only supports creating and editing a single workflow at a time. Users can save workflows and templates via the Toolbar, but there is no UI to browse, load, or manage saved items. The backend API is fully functional — `GET /api/v1/workflows?isTemplate=true|false` returns filtered lists, `DELETE /api/v1/workflows/:id` deletes with active-run guard. This change is frontend-only.

Existing patterns to follow:
- **TeamLibraryPanel**: Left-side collapsible panel with BEM CSS, consistent UX reference
- **workflowStore (Zustand)**: Already has `loadWorkflow`, `resetWorkflow`, `saveAsTemplate`
- **workflows-api.ts**: Already exports `fetchWorkflows(isTemplate?)`, `deleteWorkflow(id)`
- **i18n**: All UI text uses `t()` with keys in `en.json` / `zh-TW.json`
- **Toast system**: `useUIStore` with `showToast()` for success/error feedback

## Goals / Non-Goals

**Goals:**
- Users can browse, load, and delete saved workflows from the Canvas page
- Users can browse templates and create new workflows from them
- Seamless integration with existing Canvas page layout and Graffiti design system
- Unsaved-changes guard before any destructive navigation

**Non-Goals:**
- Workflow search or filtering (beyond isTemplate)
- Workflow tagging, folders, or organization
- Drag-and-drop reordering of workflows
- Workflow versioning or history
- Export/import workflows as files
- Backend API changes

## Decisions

### D1: Drawer panel integrated into Toolbar (not a separate page)

Add a dropdown/drawer panel triggered from the Toolbar, positioned below the toolbar area. This keeps the workflow browser contextual to the canvas and avoids adding a new route.

**Alternatives considered:**
- Separate `/workflows` page: Would break the canvas-centric flow and require a new page component. Users would lose their canvas context when browsing.
- Sidebar section: Sidebar is icon-only navigation, adding a list there breaks the established pattern.

### D2: Two-tab design within the drawer (Workflows / Templates)

The drawer panel has two tabs: "Workflows" and "Templates". Both tabs share the same list item layout but with different actions ("Open" vs "Use Template").

**Alternatives considered:**
- Single list with filter toggle: Less clear distinction between workflows and templates.
- Two separate buttons in toolbar: Clutters the toolbar, and the lists share 90% UI code.

### D3: WorkflowBrowserPanel as a new component

Create `WorkflowBrowserPanel` in `packages/client/src/components/canvas/`. It manages its own local state for the list data (fetched on open) and delegates navigation/loading to existing store actions.

**Component structure:**
```
WorkflowBrowserPanel (drawer container + tabs)
├── WorkflowList (shared list component)
│   └── WorkflowListItem (name, node count, time, actions)
```

### D4: Store additions — `fetchWorkflowList` and `loadFromTemplate`

Add to `workflowStore`:
- `fetchWorkflowList(isTemplate: boolean)` → returns `Workflow[]` (thin wrapper, does NOT set currentWorkflow)
- `loadFromTemplate(template: Workflow)` → resets canvas, sets nodes/edges from template, sets isDirty=true, clears currentWorkflow

The `fetchWorkflowList` method intentionally returns data without storing it in the global store — the browser panel manages its own list state to avoid polluting the editing store.

### D5: Unsaved-changes guard via confirmation dialog

Use `window.confirm()` for the unsaved-changes guard, consistent with the existing `CancelButton` pattern (Phase 5 decision). No custom modal needed.

### D6: "New" button added to Toolbar

Add a "New" button before Save in the Toolbar. Clicking it navigates to `/canvas` and resets the canvas. Uses the same unsaved-changes guard as D5.

## Risks / Trade-offs

- **[Stale list data]** → The browser panel fetches on open. If another session creates/deletes a workflow, the list may be stale. Mitigation: re-fetch on every open, which is cheap for small-to-medium workflow counts.
- **[No pagination]** → For v1, load all workflows at once. This is fine for typical usage (<100 workflows). If lists grow large, add pagination later as a separate change.
- **[Template duplication creates orphaned nodes]** → Templates reference teamId which could be deleted. Mitigation: Accept this — same risk exists for regular workflows. Nodes with missing teams still render (label is stored on the node).
