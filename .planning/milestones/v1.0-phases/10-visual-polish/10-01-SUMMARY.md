---
phase: 10-visual-polish
plan: 01
subsystem: ui
tags: [css-custom-properties, design-tokens, animations, accessibility, aria]

# Dependency graph
requires:
  - phase: 01-project-foundation
    provides: "React client with Vite, App.css base structure"
  - phase: 03-canvas-builder
    provides: "AgentNode component with state classes"
provides:
  - "Complete Graffiti design system CSS tokens (primitive + semantic + state + spacing)"
  - "AgentNode spec-compliant state colors and jitter/pulse animations"
  - "Dark scrollbar styling"
  - "prefers-reduced-motion global override"
  - "AgentNode aria-label for accessibility"
affects: [10-02, 10-03, 10-04]

# Tech tracking
tech-stack:
  added: []
  patterns: ["Two-layer CSS tokens (primitive -> semantic -> state)", "CSS keyframe animations for node state", "aria-label for dynamic component state"]

key-files:
  created: []
  modified:
    - packages/client/src/App.css
    - packages/client/src/components/canvas/AgentNode.css
    - packages/client/src/components/canvas/AgentNode.tsx

key-decisions:
  - "Used hardcoded hex values in AgentNode.css state classes for direct spec compliance rather than var() references"
  - "Added opacity to transition property alongside border-color for smooth state changes"

patterns-established:
  - "Semantic token layer: --color-bg, --color-surface, --color-primary reference primitives"
  - "NodeState token pattern: --color-state-running maps to design primitives"
  - "Spacing scale: --space-xs through --space-2xl for consistent spacing"

requirements-completed: [VIZZ-01, VIZZ-02, VIZZ-04]

# Metrics
duration: 3min
completed: 2026-03-24
---

# Phase 10 Plan 01: Graffiti Design System Tokens + AgentNode State Animations Summary

**Complete CSS design system with 9 primitive + 13 semantic + 5 state tokens, spacing scale, dark scrollbar, and AgentNode jitter/pulse animations with aria-label**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-24T02:12:02Z
- **Completed:** 2026-03-24T02:15:19Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- Extended App.css with full Graffiti design system: 8 semantic color tokens, 5 NodeState tokens, 6 spacing scale tokens, dark scrollbar, and upgraded prefers-reduced-motion
- Rewrote AgentNode.css with spec-compliant state border colors (7 states), jitter animation (150ms infinite for RUNNING), and pulse animation (1s infinite magenta glow for PAUSED_FOR_REVIEW)
- Added aria-label to AgentNode.tsx describing node name and current state for screen reader support

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend App.css with complete Graffiti design system tokens** - `42d513c` (feat)
2. **Task 2: Rewrite AgentNode state styles with spec colors, jitter/pulse animations, and ARIA** - `760324d` (feat)

## Files Created/Modified
- `packages/client/src/App.css` - Added semantic tokens, state tokens, spacing scale, dark scrollbar, updated reduced-motion and body background
- `packages/client/src/components/canvas/AgentNode.css` - Replaced state classes with spec hex colors, added jitter/pulse keyframes, updated transition to 200ms ease-out
- `packages/client/src/components/canvas/AgentNode.tsx` - Added aria-label with node name and state

## Decisions Made
- Used hardcoded hex values (#C8FF00, #FF2D78, #00E5FF, #FF6B00, #444) in AgentNode.css state classes rather than var() references, matching the spec exactly and avoiding indirection
- Added opacity to the transition property alongside border-color (both 200ms ease-out) for smooth opacity changes on CHECKING, ERROR, and SKIPPED states
- Body background uses semantic var(--color-bg) instead of direct var(--color-asphalt) for consistency with the semantic token layer

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Pre-existing TypeScript compilation errors in test files (CancelButton.test.tsx, NodeActions.test.tsx, date-group.test.ts, runs-api.test.ts, runStore.test.ts), PdfRenderer.tsx, and toast.ts prevent `tsc -b` from succeeding. These are all in files not touched by this plan. Vite production build succeeds (1438 modules transformed). Out of scope per deviation rules.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- CSS design system tokens are ready for consumption by Plan 02 (AgentEdge, Toast system) and Plans 03-04
- Spacing scale tokens (--space-xs through --space-2xl) available for all component styling
- prefers-reduced-motion override is in place for all future animations

## Self-Check: PASSED

All 3 modified files exist on disk. Both task commits (42d513c, 760324d) verified in git log. SUMMARY.md created successfully.

---
*Phase: 10-visual-polish*
*Completed: 2026-03-24*
