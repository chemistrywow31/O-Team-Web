## 1. Backend Dependencies & WorkflowService

- [ ] 1.1 Create packages/server/src/services/workflow-service.ts — WorkflowService class with create, getAll, getById, update, deleteById methods
- [ ] 1.2 Implement create: validate body → save Workflow document → return Workflow
- [ ] 1.3 Implement getAll: query all workflows, support optional isTemplate filter, sort by updatedAt descending
- [ ] 1.4 Implement getById: find workflow by _id, return 404 if not found
- [ ] 1.5 Implement update: find workflow → check for active runs (PENDING/RUNNING in Run collection by workflowId) → full replace name, description, nodes, edges → return updated Workflow. Return 409 if active run exists.
- [ ] 1.6 Implement deleteById: find workflow → check for active runs → delete document. Return 409 if active run exists, 404 if not found.
- [ ] 1.7 Write unit tests for WorkflowService (mock Mongoose model and Run model for active run check)

## 2. Workflows API Routes

- [ ] 2.1 Create packages/server/src/api/workflows.router.ts — Express router with all 5 endpoints
- [ ] 2.2 Implement POST /api/v1/workflows — validate body (name required, nodes/edges arrays), call WorkflowService.create()
- [ ] 2.3 Implement GET /api/v1/workflows — parse isTemplate query param, call WorkflowService.getAll()
- [ ] 2.4 Implement GET /api/v1/workflows/:workflowId — validate workflowId as ObjectId, call WorkflowService.getById()
- [ ] 2.5 Implement PUT /api/v1/workflows/:workflowId — validate workflowId and body, call WorkflowService.update()
- [ ] 2.6 Implement DELETE /api/v1/workflows/:workflowId — validate workflowId, call WorkflowService.deleteById()
- [ ] 2.7 Add express-validator validation rules: workflowId is ObjectId, name is non-empty string, nodes/edges are arrays, isTemplate is optional boolean
- [ ] 2.8 Mount workflows router on Express app at /api/v1/workflows in packages/server/src/index.ts
- [ ] 2.9 Write integration tests for all 5 API endpoints (use supertest, test active run conflict scenarios)

## 3. Frontend API Client for Workflows

- [ ] 3.1 Create packages/client/src/lib/workflows-api.ts — typed functions: fetchWorkflows(isTemplate?), fetchWorkflow(id), createWorkflow(data), updateWorkflow(id, data), deleteWorkflow(id)
- [ ] 3.2 Write unit tests for workflows API client

## 4. workflowStore Zustand Implementation

- [ ] 4.1 Update packages/client/src/stores/workflowStore.ts — full state interface: currentWorkflow, nodes (React Flow Node[]), edges (React Flow Edge[]), isDirty, isLoading, error
- [ ] 4.2 Implement loadWorkflow action: call workflows-api.fetchWorkflow(id), transform WorkflowNode[] to React Flow Node[], set isDirty false
- [ ] 4.3 Implement createWorkflow action: transform React Flow nodes/edges to WorkflowNode[]/WorkflowEdge[], POST to API, set currentWorkflow
- [ ] 4.4 Implement updateWorkflow action: transform and PUT to API, set isDirty false
- [ ] 4.5 Implement saveAsTemplate action: POST to API with isTemplate: true, do not change currentWorkflow
- [ ] 4.6 Implement updateNodes/updateEdges actions: update local state, set isDirty true
- [ ] 4.7 Implement updateNodeConfig action: find node by id, merge config, set isDirty true
- [ ] 4.8 Implement addNode action: create new React Flow Node from team data + position, append to nodes, set isDirty true
- [ ] 4.9 Implement deleteElements action: remove nodes/edges, store deleted items for undo, set isDirty true
- [ ] 4.10 Implement undoDelete action: restore last deleted items, re-add to nodes/edges
- [ ] 4.11 Write unit tests for all workflowStore actions

## 5. Custom AgentNode Component

- [ ] 5.1 Create packages/client/src/components/canvas/AgentNode.tsx — custom React Flow node with teamSlug, label, source/target handles
- [ ] 5.2 Style AgentNode with Graffiti design system (dark background, accent border on selected, monospace teamSlug, body font label)
- [ ] 5.3 Add source handle (bottom) and target handle (top) with custom styling
- [ ] 5.4 Display autoProceed indicator icon when config.autoProceed is true
- [ ] 5.5 Register AgentNode as custom nodeType in React Flow
- [ ] 5.6 Write unit tests for AgentNode rendering (props, selected state, handles)

## 6. Team Library Panel

- [ ] 6.1 Create packages/client/src/components/canvas/TeamLibraryPanel.tsx — 220px left panel with header, search input, team card list
- [ ] 6.2 Implement search filtering: case-insensitive match on team name and slug, keyup instant filter
- [ ] 6.3 Create packages/client/src/components/canvas/LibraryTeamCard.tsx — compact draggable team card (name, source icon, agentCount)
- [ ] 6.4 Implement HTML5 drag: set draggable="true", onDragStart sets dataTransfer with JSON { teamId, teamSlug, teamName }
- [ ] 6.5 Implement panel collapse/expand toggle with smooth CSS transition (220px ↔ 32px)
- [ ] 6.6 Store collapse state in uiStore.libraryPanelCollapsed
- [ ] 6.7 Style panel with Graffiti design system (dark background, search input styling, card styling)
- [ ] 6.8 Write unit tests for TeamLibraryPanel (search filter, drag events, collapse toggle)

## 7. Canvas Core (React Flow Setup)

- [ ] 7.1 Create packages/client/src/components/canvas/WorkflowCanvas.tsx — React Flow wrapper with onNodesChange, onEdgesChange, onConnect handlers wired to workflowStore
- [ ] 7.2 Implement onDragOver handler (prevent default to allow drop)
- [ ] 7.3 Implement onDrop handler: read dataTransfer, calculate canvas position via reactFlowInstance.screenToFlowPosition(), call workflowStore.addNode()
- [ ] 7.4 Implement onConnect handler: validate no self-connect, no duplicate edge, call workflowStore edge update
- [ ] 7.5 Implement delete handler: capture Delete keydown on selected nodes/edges, call workflowStore.deleteElements(), show undo toast
- [ ] 7.6 Create packages/client/src/components/canvas/UndoToast.tsx — 3-second auto-dismiss toast with Undo button
- [ ] 7.7 Wire undo button to workflowStore.undoDelete()
- [ ] 7.8 Configure React Flow: custom nodeTypes (AgentNode), edge styling (color from CSS vars), background (dots pattern)
- [ ] 7.9 Write unit tests for WorkflowCanvas (drop handler, connect handler, delete + undo flow)

## 8. Node Config Panel

- [ ] 8.1 Create packages/client/src/components/canvas/NodeConfigPanel.tsx — 320px right float overlay with slide-in CSS transition
- [ ] 8.2 Implement Label input field (text, top of panel, immediate update to AgentNode display)
- [ ] 8.3 Implement Command input field (text, monospace, placeholder)
- [ ] 8.4 Implement Working Directory input field (text, optional)
- [ ] 8.5 Implement Read Paths tag input (Enter to add, X to remove, display as tags)
- [ ] 8.6 Implement Write Paths tag input (same pattern as Read Paths)
- [ ] 8.7 Implement Timeout number input with human-readable helper text (e.g., "5m 0s")
- [ ] 8.8 Implement Auto Proceed toggle switch
- [ ] 8.9 Implement Environment Variables key-value editor (add row, delete row, key + value inputs)
- [ ] 8.10 Wire all inputs to workflowStore.updateNodeConfig() on change
- [ ] 8.11 Implement close button (X) and selectedNodeId clearing
- [ ] 8.12 Style all inputs with Graffiti design system
- [ ] 8.13 Write unit tests for NodeConfigPanel (each input type, config updates)

## 9. Toolbar

- [ ] 9.1 Create packages/client/src/components/canvas/Toolbar.tsx — top bar with workflow name, Save, Save as Template, Run buttons
- [ ] 9.2 Implement workflow name display (show currentWorkflow.name or "Untitled Workflow", isDirty dot indicator)
- [ ] 9.3 Implement Save button: disabled when !isDirty, click triggers save flow (new → name dialog + POST, existing → PUT)
- [ ] 9.4 Create packages/client/src/components/canvas/NameDialog.tsx — simple modal dialog for workflow name input
- [ ] 9.5 Implement Save as Template button: click opens NameDialog with default "{name} Template", POST with isTemplate: true
- [ ] 9.6 Implement Run button: disabled state with tooltip "Execution available in future update"
- [ ] 9.7 Style toolbar with Graffiti design system
- [ ] 9.8 Write unit tests for Toolbar (button states, save flow, template flow)

## 10. CanvasPage Assembly & Integration

- [ ] 10.1 Update packages/client/src/pages/CanvasPage.tsx — compose TeamLibraryPanel, WorkflowCanvas, NodeConfigPanel, Toolbar
- [ ] 10.2 Wire URL param: if workflowId present in route, call workflowStore.loadWorkflow(workflowId) on mount
- [ ] 10.3 Wire node selection: click node → set uiStore.selectedNodeId → open NodeConfigPanel
- [ ] 10.4 Wire save success for new workflow: after POST, update URL via react-router navigate to /canvas/:newWorkflowId
- [ ] 10.5 Handle panel layout: LibraryPanel (left 220px) + Canvas (flex fill) + ConfigPanel (right 320px overlay, conditional)
- [ ] 10.6 Write integration test: full page render with mocked API, verify drag-drop → node creation → config → save flow

## 11. Verification

- [ ] 11.1 Run full test suite (npm test) and verify all new tests pass with >= 80% coverage
- [ ] 11.2 Run npm run lint and verify no linting errors
- [ ] 11.3 Run npm run build and verify compilation succeeds
- [ ] 11.4 Manual smoke test: open Canvas, drag team from library, connect nodes, configure node, save workflow, save as template, delete node with undo
