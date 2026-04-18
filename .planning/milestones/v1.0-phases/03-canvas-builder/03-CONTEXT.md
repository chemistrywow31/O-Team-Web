# Phase 3: Canvas Builder - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-3-canvas-builder)

<domain>
## Phase Boundary

Phase 3 delivers the drag-and-drop workflow designer: users can drag team cards from a left Team Library panel onto an @xyflow/react canvas to create pipeline nodes, connect them via drag handles, configure each node (command, workingDir, readPaths, writePaths, timeout, autoProceed, envOverrides), delete nodes with undo support, save workflows to MongoDB, and save as reusable templates. This phase builds on Phase 2's team management and Phase 1's shared types/Mongoose schemas.

</domain>

<decisions>
## Implementation Decisions

### Backend - Workflows API
- GET /api/v1/workflows — list all, Query: ?isTemplate=true for template filtering
- POST /api/v1/workflows — create, Body: { name, description?, isTemplate?, nodes, edges }
- GET /api/v1/workflows/:workflowId — single workflow detail
- PUT /api/v1/workflows/:workflowId — full replace update, Error 409 WORKFLOW_HAS_ACTIVE_RUN
- DELETE /api/v1/workflows/:workflowId — Error 409 WORKFLOW_HAS_ACTIVE_RUN
- WorkflowService with controller+service layering (same pattern as TeamService)
- express-validator on all endpoints

### Frontend - Canvas
- @xyflow/react 12.x for the node graph canvas
- Custom AgentNode component: displays teamSlug, label, state (in exec mode), autoProceed
- Custom AgentEdge: dark line + Acid Yellow-Green highlight
- nanoid for node IDs (generated client-side on drag-drop)
- HTML5 Drag API: drag TeamCard from Library → drop on Canvas → create node
- Node deletion: select + Delete key → remove node + connected edges + 3s undo toast

### Frontend - Panels
- TeamLibraryPanel: left side 220px, searchable, draggable team cards, collapsible
- NodeConfigPanel: right side 320px float overlay, slide-in animation
  - Fields: command (text), workingDir (text), readPaths (tag input), writePaths (tag input), timeout (number, 60-86400), autoProceed (toggle), envOverrides (key-value editor), label (editable)
- Toolbar: Save, Save as Template, Run button (Run activates in Phase 4)

### Frontend - State
- workflowStore Zustand: currentWorkflow, isDirty, loadWorkflow, saveWorkflow, updateNodes, updateEdges
- Explicit save (not auto-save) — isDirty tracks unsaved changes
- Template = copy of workflow with isTemplate: true

### Claude's Discretion
- Exact React Flow node positioning on drop (center of viewport offset)
- Tag input component implementation for readPaths/writePaths
- Key-value editor for envOverrides
- Undo stack implementation depth
- Toast component reuse vs new implementation
- Workflow list/selection UI (may be minimal — main focus is canvas)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### OpenSpec Specs (Source of Truth)
- `openspec/changes/phase-3-canvas-builder/proposal.md` — Phase scope and capabilities
- `openspec/changes/phase-3-canvas-builder/design.md` — Architectural decisions (8 decisions)
- `openspec/changes/phase-3-canvas-builder/specs/workflow-api/spec.md` — Workflows REST API specs
- `openspec/changes/phase-3-canvas-builder/specs/canvas-builder/spec.md` — React Flow canvas specs
- `openspec/changes/phase-3-canvas-builder/specs/node-config/spec.md` — Node Config Panel specs
- `openspec/changes/phase-3-canvas-builder/specs/team-library-panel/spec.md` — Team Library Panel specs
- `openspec/changes/phase-3-canvas-builder/specs/workflow-persistence/spec.md` — Save/template specs

### Technical Spec
- `o-team-technical-spec.md` — Section 5.5 (Workflows API), Section 8.2 (Component Tree), Section 8.4 (React Flow), Section 9.1 (/canvas layout)

### Phase 1+2 Implementation (Build On)
- `packages/shared/src/types/workflow.ts` — Workflow, WorkflowNode, WorkflowEdge interfaces
- `packages/server/src/models/Workflow.ts` — Mongoose Workflow schema
- `packages/server/src/api/index.ts` — API router (mount workflows router here)
- `packages/client/src/stores/workflowStore.ts` — Zustand store shell
- `packages/client/src/pages/CanvasPage.tsx` — Placeholder page
- `packages/client/src/stores/teamStore.ts` — Team store (for Library panel)
- `packages/client/src/components/teams/TeamCard.tsx` — TeamCard (reference for Library draggable)

</canonical_refs>

<specifics>
## Specific Ideas

- WorkflowNode.id uses nanoid (client-generated on drop)
- WorkflowNode.config defaults: command="", workingDir=".", readPaths=[], writePaths=[], autoProceed=false, timeoutSeconds=1800, envOverrides={}
- Canvas should support zoom/pan (React Flow built-in)
- Toolbar position: top-right of canvas area
- Run button is visible but disabled until Phase 4 implementation

</specifics>

<deferred>
## Deferred Ideas

- Non-linear DAG pipeline (v2 - PIPE-01)
- Conditional nodes (v2 - PIPE-02)
- Loop nodes (v2 - PIPE-03)
- Graffiti asset slots on nodes (Phase 10)
- Execution mode canvas (Phase 4)

</deferred>

---

*Phase: 03-canvas-builder*
*Context gathered: 2026-03-23 via OpenSpec artifacts*
