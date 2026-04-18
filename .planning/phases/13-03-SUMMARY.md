---
phase: 13-i18n
plan: 03
subsystem: testing
tags: [i18n, i18next, vitest, react-testing-library, language-switcher]

# Dependency graph
requires:
  - phase: 13-01
    provides: i18n framework setup, LanguageSwitcher component, en.json/zh-TW.json translations
  - phase: 13-02
    provides: all components using useTranslation() and t() calls
provides:
  - i18n test helper (i18n-test-helper.ts) for test environment initialization
  - all component tests updated to work with i18n
  - LanguageSwitcher component test coverage
affects: [any future component tests must import i18n-test-helper]

# Tech tracking
tech-stack:
  added: []
  patterns: [i18n test helper import pattern for component tests]

key-files:
  created:
    - packages/client/src/__tests__/i18n-test-helper.ts
    - packages/client/src/__tests__/LanguageSwitcher.test.tsx
  modified:
    - packages/client/src/__tests__/TeamsPage.test.tsx
    - packages/client/src/__tests__/App.test.tsx
    - packages/client/src/__tests__/DisconnectionBanner.test.tsx
    - packages/client/src/__tests__/AgentNode.test.tsx
    - packages/client/src/__tests__/TeamLibraryPanel.test.tsx
    - packages/client/src/__tests__/WorkflowCanvas.test.tsx
    - packages/client/src/__tests__/RunControls.test.tsx
    - packages/client/src/__tests__/Toolbar.test.tsx
    - packages/client/src/__tests__/NodeActions.test.tsx
    - packages/client/src/__tests__/CancelButton.test.tsx
    - packages/client/src/__tests__/ExecutionPanel.test.tsx
    - packages/client/src/__tests__/NodeConfigPanel.test.tsx
    - packages/client/src/__tests__/FileTree.test.tsx
    - packages/client/src/__tests__/FilePreview.test.tsx
    - packages/client/src/__tests__/renderers.test.tsx
    - packages/client/src/__tests__/WorkspaceViewer.test.tsx
    - packages/client/src/__tests__/FolderBrowser.test.tsx
    - packages/client/src/components/chat/ChatTab.test.tsx
    - packages/client/src/__tests__/teamStore.test.ts

key-decisions:
  - "i18n test helper includes LanguageDetector and zh-TW translations for full language switching test coverage"
  - "Import i18n-test-helper at top of each component test file rather than global vitest setup to keep test isolation explicit"

patterns-established:
  - "i18n test pattern: import ./i18n-test-helper at top of any component test that renders components using useTranslation()"
  - "DisconnectionBanner assertions use English translation strings instead of Chinese Unicode"

requirements-completed: []

# Metrics
duration: 5min
completed: 2026-03-24
---

# Phase 13 Plan 03: Test Updates for i18n Summary

**i18n test helper with English/zh-TW translations, all 19 component test files updated, 6 new LanguageSwitcher tests, full suite passes (298/298)**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-24T04:35:17Z
- **Completed:** 2026-03-24T04:41:07Z
- **Tasks:** 3
- **Files modified:** 21

## Accomplishments
- Created i18n test helper that initializes i18next with English translations, LanguageDetector, and zh-TW support for the test environment
- Updated all 19 component test files (18 in __tests__/ + 1 in components/chat/) with i18n import
- Wrote 6 LanguageSwitcher tests covering rendering, active state, language switching, persistence, and accessibility
- Full test suite passes: 33 files, 298 tests, 0 failures

## Task Commits

Each task was committed atomically:

1. **Task 1: Create i18n test helper and update all existing tests** - `8efe9ac` (test)
2. **Task 2: Write LanguageSwitcher component test** - `048f20b` (test)
3. **Task 3: Full test suite verification** - no commit (verification only)

## Files Created/Modified
- `packages/client/src/__tests__/i18n-test-helper.ts` - Test environment i18n initialization with English translations, LanguageDetector, and zh-TW support
- `packages/client/src/__tests__/LanguageSwitcher.test.tsx` - 6 tests for LanguageSwitcher component (render, active state, switching, persistence, accessibility)
- `packages/client/src/__tests__/DisconnectionBanner.test.tsx` - Updated assertions from Chinese Unicode to English translation strings
- `packages/client/src/__tests__/NodeConfigPanel.test.tsx` - Updated close button aria-label assertion from "Close config panel" to "Close"
- `packages/client/src/__tests__/teamStore.test.ts` - Fixed uploadTeam error test to handle re-thrown error from 13-02 changes
- 16 other component test files - Added `import "./i18n-test-helper"` at top

## Decisions Made
- Used i18n test helper with LanguageDetector and both en/zh-TW translations (not just English) to support LanguageSwitcher persistence tests
- Added i18n import at top of each test file individually rather than using a global vitest setup file, maintaining explicit test isolation and matching existing test patterns
- Updated DisconnectionBanner test assertions to use English strings ("Connection lost, reconnecting..." and "(attempt 3)") instead of Chinese Unicode escapes

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed NodeConfigPanel close button aria-label assertion**
- **Found during:** Task 1
- **Issue:** Close button aria-label changed from "Close config panel" to "Close" (via t("common.close")) during 13-02 string extraction
- **Fix:** Updated assertion to `screen.getByLabelText("Close")`
- **Files modified:** packages/client/src/__tests__/NodeConfigPanel.test.tsx
- **Verification:** Test passes
- **Committed in:** 8efe9ac (Task 1 commit)

**2. [Rule 1 - Bug] Fixed teamStore uploadTeam error test for re-thrown error**
- **Found during:** Task 1
- **Issue:** Phase 13-02 added `throw err` after `set({ error })` in uploadTeam, causing unhandled rejection in test
- **Fix:** Changed `await store.uploadTeam()` to `await expect(...).rejects.toThrow("Upload failed")`
- **Files modified:** packages/client/src/__tests__/teamStore.test.ts
- **Verification:** Test passes
- **Committed in:** 8efe9ac (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs from phase 13-02 changes)
**Impact on plan:** Both auto-fixes necessary for test correctness. No scope creep.

## Issues Encountered
- Pre-existing TypeScript compilation errors in test files (AgentNode, CancelButton, NodeActions, runs-api, runStore, date-group) and PdfRenderer component. These are not caused by i18n changes and existed before this plan. Logged but not fixed (out of scope).
- Pre-existing build failure (`npm run build`) due to same TypeScript errors. Not caused by this plan.

## Known Stubs
None - all tests are fully wired with working assertions.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- i18n integration is fully tested end-to-end
- All component tests use the i18n test helper pattern
- Future component tests should import `./i18n-test-helper` at the top

## Self-Check: PASSED

- FOUND: packages/client/src/__tests__/i18n-test-helper.ts
- FOUND: packages/client/src/__tests__/LanguageSwitcher.test.tsx
- FOUND: .planning/phases/13-03-SUMMARY.md
- FOUND: commit 8efe9ac
- FOUND: commit 048f20b

---
*Phase: 13-i18n*
*Completed: 2026-03-24*
