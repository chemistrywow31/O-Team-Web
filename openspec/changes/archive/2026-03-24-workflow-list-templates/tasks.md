## 1. Store & API Extensions

- [x] 1.1 Add `fetchWorkflowList(isTemplate?: boolean)` method to workflowStore that returns `Workflow[]` without setting currentWorkflow
- [x] 1.2 Add `loadFromTemplate(template: Workflow)` method to workflowStore that resets canvas, copies template nodes/edges, sets isDirty=true, clears currentWorkflow
- [x] 1.3 Add `deleteWorkflowById(workflowId: string)` method to workflowStore that calls deleteWorkflow API and handles current-workflow reset
- [x] 1.4 Write unit tests for new store methods

## 2. WorkflowBrowserPanel Component

- [x] 2.1 Create `WorkflowListItem` component showing name, node count, relative time, and action buttons (Open/Use Template/Delete)
- [x] 2.2 Create `WorkflowBrowserPanel` component with two tabs (Workflows/Templates), list rendering, empty states, and loading state
- [x] 2.3 Add unsaved-changes confirmation guard (window.confirm) before Open, Use Template, and New actions when isDirty
- [x] 2.4 Add BEM CSS styling for the browser panel following Graffiti design system
- [x] 2.5 Write unit tests for WorkflowBrowserPanel and WorkflowListItem

## 3. Toolbar & CanvasPage Integration

- [x] 3.1 Add "New" button to Toolbar with unsaved-changes guard and navigate to `/canvas`
- [x] 3.2 Add workflow browser toggle button to Toolbar that opens/closes WorkflowBrowserPanel
- [x] 3.3 Integrate WorkflowBrowserPanel into CanvasPage layout (positioned below toolbar)
- [x] 3.4 Wire navigation: Open → `navigate(/canvas/:id)`, Use Template → reset + populate canvas, Delete → remove + toast
- [x] 3.5 Write unit tests for updated Toolbar and CanvasPage integration

## 4. i18n Translations

- [x] 4.1 Add EN translation keys for all new UI text (browser panel, tabs, buttons, empty states, confirmations, toasts)
- [x] 4.2 Add zh-TW translation keys matching EN coverage
