# Phase 10: Visual Polish - Context

**Gathered:** 2026-03-24
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-10-visual-polish)

<domain>
## Phase Boundary

Phase 10 applies the full Graffiti design system: CSS custom properties (9 colors + 3 fonts), AgentNode state animations (jitter for RUNNING, pulse for PAUSED), AgentEdge dynamic colors, prefers-reduced-motion support, Toast notification system (bottom-right, max 3, auto-dismiss rules), Socket disconnection banner (already partially done in Phase 6), NodeConfigPanel slide-in animation, ExecutionPanel height resize (20-70vh), TeamLibraryPanel width resize, and Lighthouse accessibility score >= 85.

</domain>

<decisions>
## Implementation Decisions

### Design System
- CSS custom properties: 9 color tokens + 3 font families + spacing scale
- Two layers: primitive tokens (--color-asphalt: #0D0D0D) + semantic tokens (--node-running: var(--color-acid))
- Desktop breakpoints: 1280px, 1440px, 1920px — no layout breaks

### Animations
- jitter: 150ms infinite for RUNNING nodes (translate + rotate micro-movements)
- pulse: 1s infinite for PAUSED_FOR_REVIEW (Magenta box-shadow)
- AgentEdge: source node state determines edge highlight color
- All animations: prefers-reduced-motion disables completely

### Toast System
- Toast model: { id, type, message, action?, autoDismiss }
- Rules: bottom-right, max 3, success 3s, error persistent, info/warning 5s
- Undo action support (for node delete)
- Global toast() helper function

### Resizable Panels
- ExecutionPanel: vertical drag on top edge, 20-70vh range
- TeamLibraryPanel: horizontal drag on right edge
- NodeConfigPanel: slide-in 320px, 320ms ease-out transition
- Custom useResizeHandle hook

### Accessibility
- prefers-reduced-motion: global override (animation: none !important)
- WCAG AA color contrast
- Keyboard navigation with visible focus indicators
- ARIA labels for dynamic content
- Lighthouse >= 85

### Claude's Discretion
- Exact transition timing curves
- Focus ring color and style
- Toast stacking animation
- Resize handle visual indicator

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs
- `openspec/changes/phase-10-visual-polish/proposal.md`
- `openspec/changes/phase-10-visual-polish/design.md`
- `openspec/changes/phase-10-visual-polish/specs/graffiti-design-system/spec.md`
- `openspec/changes/phase-10-visual-polish/specs/node-animations/spec.md`
- `openspec/changes/phase-10-visual-polish/specs/accessibility/spec.md`
- `openspec/changes/phase-10-visual-polish/specs/toast-system/spec.md`
- `openspec/changes/phase-10-visual-polish/specs/resizable-panels/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 9.3 (Graffiti Visual System), Section 9.4 (Toast)

### Existing Implementation (Polish)
- `packages/client/src/styles/global.css` — Already has basic CSS variables
- `packages/client/src/components/canvas/AgentNode.tsx` — Add state animations
- `packages/client/src/components/canvas/WorkflowCanvas.tsx` — AgentEdge styling
- `packages/client/src/components/execution/ExecutionPanel.tsx` — Add resize
- `packages/client/src/components/canvas/TeamLibraryPanel.tsx` — Add resize
- `packages/client/src/components/canvas/NodeConfigPanel.tsx` — Add slide-in
- `packages/client/src/components/canvas/UndoToast.tsx` — Replace with Toast system
- `packages/client/src/stores/uiStore.ts` — Add toast state

</canonical_refs>

<deferred>
## Deferred Ideas
- Graffiti SVG/PNG asset slots (v2 - FEAT-04)
- Theme switching (dark/light)

</deferred>

---

*Phase: 10-visual-polish*
*Context gathered: 2026-03-24 via OpenSpec artifacts*
