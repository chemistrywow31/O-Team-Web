---
phase: 13-i18n-support
plan: 02
subsystem: ui
tags: [react, i18n, react-i18next, useTranslation, translation-keys]

requires:
  - phase: 13-01
    provides: i18n framework initialization, translation files (en.json, zh-TW.json), LanguageSwitcher component

provides:
  - All React component strings extracted to i18n t() calls
  - 8 new translation keys added (batch import UI, common.done)
  - Locale-aware date formatting in TeamDetailPanel

affects: [13-03-tests]

tech-stack:
  added: []
  patterns: [useTranslation hook in every component with user-facing strings, dot-notation translation keys, interpolation for dynamic values]

key-files:
  created: []
  modified:
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json
    - packages/client/src/components/DisconnectionBanner.tsx
    - packages/client/src/components/teams/TeamUploadDialog.tsx
    - packages/client/src/components/canvas/NodeConfigPanel.tsx
    - packages/client/src/components/workspace/FilePreview.tsx

key-decisions:
  - "TAB_CONFIG changed from static labels to labelKey pattern for i18n compatibility"
  - "formatDuration returns null instead of 'No limit' for i18n fallback in JSX"
  - "formatDate accepts locale parameter from i18n.language for locale-aware formatting"
  - "RunListFilter state names (COMPLETE, ERROR, etc.) kept as technical identifiers, only All translated"

patterns-established:
  - "useTranslation pattern: import at top, destructure t in component body, replace all hardcoded strings"
  - "Interpolation pattern: t('key', { variable: value }) for dynamic content"
  - "Module-level functions returning null for i18n fallback in JSX: formatDuration returns null, JSX uses ?? t('key')"

requirements-completed: []

duration: 14min
completed: 2026-03-24
---

# Phase 13 Plan 02: String Extraction Summary

**Replaced all hardcoded English strings across 34 React components with useTranslation() hook calls using 120+ translation keys**

## Performance

- **Duration:** 14 min
- **Started:** 2026-03-24T04:17:47Z
- **Completed:** 2026-03-24T04:31:51Z
- **Tasks:** 3
- **Files modified:** 34

## Accomplishments

- Extracted all user-facing strings from core layout, teams, library, canvas, execution, runs, workspace, and chat components
- Added 8 new translation keys to both en.json and zh-TW.json for batch import UI and common.done
- Made TeamDetailPanel date formatting locale-aware via i18n.language
- Adapted to current TeamUploadDialog code (multi-file ZIP, batch import, FolderBrowser) which had changed since plan was written

## Task Commits

Each task was committed atomically:

1. **Task 1: Core layout, teams, and library components** - `d92b647` (feat)
2. **Task 2: Canvas components** - `d82b497` (feat)
3. **Task 3: Execution, runs, workspace, and chat components** - `0155b6d` (feat)

## Files Created/Modified

### Translation files
- `packages/client/src/i18n/en.json` - Added 8 new keys (batch import, common.done, dropZipOnly)
- `packages/client/src/i18n/zh-TW.json` - Added 8 new keys with Traditional Chinese translations

### Core layout components
- `packages/client/src/components/DisconnectionBanner.tsx` - Banner and attempt text use t()
- `packages/client/src/components/ui/ToastItem.tsx` - Dismiss aria-label uses t()
- `packages/client/src/pages/TeamsPage.tsx` - Title, import button, loading text use t()

### Teams components
- `packages/client/src/components/teams/EmptyTeamsState.tsx` - Heading, subtext, button use t()
- `packages/client/src/components/teams/TeamCard.tsx` - Agent count uses t() with interpolation
- `packages/client/src/components/teams/TeamDetailPanel.tsx` - Labels, delete confirm, locale-aware dates
- `packages/client/src/components/teams/TeamUploadDialog.tsx` - Tabs, dropzone, placeholders, batch labels

### Canvas components
- `packages/client/src/components/canvas/LibraryTeamCard.tsx` - Agent count uses t()
- `packages/client/src/components/canvas/Toolbar.tsx` - Save, template buttons and dialog titles
- `packages/client/src/components/canvas/RunControls.tsx` - Mode labels and run button
- `packages/client/src/components/canvas/TeamLibraryPanel.tsx` - Title, search, expand/collapse, empty states
- `packages/client/src/components/canvas/NodeConfigPanel.tsx` - All field labels and placeholders
- `packages/client/src/components/canvas/AgentNode.tsx` - Auto-proceed badge
- `packages/client/src/components/canvas/NameDialog.tsx` - Placeholder, cancel, confirm
- `packages/client/src/components/canvas/KeyValueEditor.tsx` - KEY/value placeholders, add/delete
- `packages/client/src/components/canvas/WorkflowCanvas.tsx` - Toast message and undo label
- `packages/client/src/components/canvas/UndoToast.tsx` - Undo button text

### Execution components
- `packages/client/src/components/execution/ExecutionPanel.tsx` - Tab labels
- `packages/client/src/components/execution/CancelButton.tsx` - Confirm dialog and button text
- `packages/client/src/components/execution/NodeActions.tsx` - Approve/rerun buttons

### Runs components
- `packages/client/src/components/runs/RunList.tsx` - Title, loading, empty state
- `packages/client/src/components/runs/RunListFilter.tsx` - "All" label, state names kept technical
- `packages/client/src/components/runs/RunListPagination.tsx` - Prev/next buttons
- `packages/client/src/components/runs/RunMeta.tsx` - Duration, created, started, finished labels
- `packages/client/src/components/runs/RunDetailPanel.tsx` - Loading, not found, workspace title
- `packages/client/src/components/runs/NodeStateList.tsx` - Exit code with interpolation

### Workspace components
- `packages/client/src/components/workspace/WorkspaceViewer.tsx` - Loading, empty, deleted, select file
- `packages/client/src/components/workspace/FilePreview.tsx` - Loading, retry, truncation warning, no data
- `packages/client/src/components/workspace/renderers/BinaryRenderer.tsx` - Download button
- `packages/client/src/components/workspace/renderers/PdfRenderer.tsx` - Loading PDF text

### Chat components
- `packages/client/src/components/chat/ChatInput.tsx` - Placeholder text
- `packages/client/src/components/chat/ChatBubble.tsx` - You/Agent role labels
- `packages/client/src/components/chat/ChatTab.tsx` - Approve button

## Decisions Made

- **TAB_CONFIG labelKey pattern**: Changed TeamUploadDialog TAB_CONFIG from `{ key, label }` to `{ key, labelKey }` with `t(tab.labelKey)` rendering for i18n compatibility
- **formatDuration null return**: Changed NodeConfigPanel's formatDuration to return `null` instead of "No limit" when seconds <= 0, using `?? t("common.noLimit")` in JSX for i18n
- **Locale-aware dates**: TeamDetailPanel formatDate now accepts locale parameter from `i18n.language` for proper date localization
- **Technical identifiers preserved**: RunListFilter state names (COMPLETE, ERROR, etc.) kept as English technical identifiers; only "All" label translated
- **Batch import keys added**: 8 new translation keys added for TeamUploadDialog batch features not in original plan (component had changed)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Added translation keys for batch import UI**
- **Found during:** Task 1 (TeamUploadDialog extraction)
- **Issue:** TeamUploadDialog had been updated since plan was written with multi-file ZIP upload, batch import, FolderBrowser integration. New strings existed that weren't in the plan's key mapping.
- **Fix:** Added 8 new keys to both en.json and zh-TW.json: teams.dropZipOnly, teams.uploadCount, teams.batchImport, teams.filesSelected, teams.batchImportLabel, teams.batchSuccess, teams.batchFailed, common.done
- **Files modified:** en.json, zh-TW.json, TeamUploadDialog.tsx
- **Verification:** TypeScript compiles clean, all strings extracted
- **Committed in:** d92b647 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Necessary adaptation to current code state. No scope creep.

## Issues Encountered

- Pre-existing TypeScript errors in test files and PdfRenderer.tsx (react-pdf `data` prop) were present throughout. These are out of scope for this plan and do not affect the i18n work.

## Known Stubs

None - all translation keys are wired to both en.json and zh-TW.json with actual translated values.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All component strings extracted and ready for language switching
- Plan 13-03 (test updates) can proceed to update test assertions for i18n-wrapped components

## Self-Check: PASSED

- All 9 key files verified present
- All 3 task commits verified (d92b647, d82b497, 0155b6d)

---
*Phase: 13-i18n-support*
*Completed: 2026-03-24*
