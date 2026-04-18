---
phase: 23-prompt-auto-generate
plan: 02
subsystem: ui
tags: [react, zustand, i18n, prompt-generation, canvas]

requires:
  - phase: 23-prompt-auto-generate
    provides: POST /workflows/:workflowId/generate-prompts API endpoint and PromptGenService

provides:
  - generatePrompts API client function in workflows-api.ts
  - generateNodePrompt and generateAllPrompts workflowStore actions
  - Auto-generate prompt button in NodeConfigPanel
  - Generate All Prompts button in Toolbar

affects: []

tech-stack:
  added: []
  patterns: [useUIStore.getState().addToast() for cross-store toast in workflowStore actions]

key-files:
  created: []
  modified:
    - packages/client/src/lib/workflows-api.ts
    - packages/client/src/stores/workflowStore.ts
    - packages/client/src/components/canvas/NodeConfigPanel.tsx
    - packages/client/src/components/canvas/NodeConfigPanel.css
    - packages/client/src/components/canvas/Toolbar.tsx
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json

key-decisions:
  - "Used useUIStore.getState().addToast() for cross-store access in workflowStore (consistent with Phase 4/5 pattern)"
  - "Generate All Prompts button placed between Save as Template and RunControls in toolbar"
  - "Auto-generate button styled with acid green border matching design system, not toolbar__btn class"

patterns-established:
  - "isGenerating flag pattern for async AI generation state in workflowStore"

requirements-completed: [prompt-autogen]

duration: 3min
completed: 2026-03-28
---

# Phase 23 Plan 02: Prompt Auto-Generate Frontend UI Summary

**Frontend UI for AI prompt generation with Auto-generate button in NodeConfigPanel and Generate All Prompts in Toolbar, calling backend generate-prompts API with loading/error toast feedback**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-28T14:23:53Z
- **Completed:** 2026-03-28T14:27:08Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- generatePrompts API client function calling POST /workflows/:id/generate-prompts
- workflowStore actions: generateNodePrompt (single node) and generateAllPrompts (batch for empty nodes) with isGenerating state
- Auto-generate button in NodeConfigPanel below prompt textarea with acid green styling
- Generate All Prompts button in Toolbar with disabled state when no workflow saved
- 9 i18n keys added for both EN and zh-TW translations

## Task Commits

Each task was committed atomically:

1. **Task 1: Add generatePrompts API client function and workflowStore actions** - `4e6d8a6` (feat)
2. **Task 2: Add Auto-generate button to NodeConfigPanel, Generate All to Toolbar, and i18n** - `7d9e843` (feat)

## Files Created/Modified
- `packages/client/src/lib/workflows-api.ts` - Added generatePrompts function, GeneratePromptsRequest/Response types
- `packages/client/src/stores/workflowStore.ts` - Added isGenerating state, generateNodePrompt and generateAllPrompts actions with toast feedback
- `packages/client/src/components/canvas/NodeConfigPanel.tsx` - Added Auto-generate button below prompt textarea
- `packages/client/src/components/canvas/NodeConfigPanel.css` - Added config-panel__generate-btn styles with acid green border
- `packages/client/src/components/canvas/Toolbar.tsx` - Added Generate All Prompts button between Template and RunControls
- `packages/client/src/i18n/en.json` - Added 9 canvas.generate* i18n keys
- `packages/client/src/i18n/zh-TW.json` - Added 9 matching zh-TW translation keys

## Decisions Made
- Used useUIStore.getState().addToast() for cross-store toast access in workflowStore actions (consistent with Phase 4/5 established pattern)
- Placed Generate All Prompts button between Save as Template and RunControls in the toolbar for logical grouping
- Auto-generate button uses dedicated config-panel__generate-btn CSS class with acid green border styling rather than reusing toolbar__btn class (different context, more compact)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Known Stubs
None - all data sources wired, no placeholder data.

## Next Phase Readiness
- Phase 23 (prompt-auto-generate) is fully complete
- Backend service (Plan 01) and frontend UI (Plan 02) both operational
- Users can generate prompts for individual nodes via NodeConfigPanel or batch-generate for all empty nodes via Toolbar

## Self-Check: PASSED

- All 7 modified files verified on disk
- All 2 task commits verified in git log (4e6d8a6, 7d9e843)
- TypeScript compiles cleanly (no errors in modified source files)

---
*Phase: 23-prompt-auto-generate*
*Completed: 2026-03-28*
