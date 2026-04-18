## Why

Users can save workflows and templates but have no way to browse, load, or manage them afterward. The only way to reopen a saved workflow is by knowing its MongoDB ObjectId and manually entering the URL (`/canvas/:workflowId`). The "Save as Template" feature is also incomplete — templates can be created but never browsed or used to create new workflows. This makes the save/template functionality effectively unusable.

## What Changes

- Add a workflow browser drawer/panel on the Canvas page that lists all saved workflows with name, node count, and last-updated timestamp
- Clicking a workflow in the list navigates to `/canvas/:workflowId` to load it
- Add delete capability with confirmation from the workflow list
- Add a template browser section (or tab) that lists saved templates
- "Use Template" action duplicates a template's nodes/edges into a new unsaved workflow on the canvas
- Add a "New Workflow" action to start fresh from the canvas
- Add i18n translations for all new UI text (EN + zh-TW)

## Capabilities

### New Capabilities
- `workflow-browser`: Browse, load, and delete saved workflows from the Canvas page
- `template-browser`: Browse templates and create new workflows from them

### Modified Capabilities

(none — no existing specs to modify)

## Impact

- **Frontend**: New components in `packages/client/src/components/canvas/`, updates to `CanvasPage.tsx`, `workflowStore.ts`, i18n translation files
- **Backend**: No changes needed — `GET /api/v1/workflows?isTemplate=true|false`, `DELETE /api/v1/workflows/:id` already exist
- **Shared types**: No changes needed — `Workflow` interface already includes `isTemplate`, `name`, `updatedAt`
