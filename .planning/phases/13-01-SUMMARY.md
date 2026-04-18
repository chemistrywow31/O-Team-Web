---
phase: 13-i18n
plan: 01
subsystem: ui
tags: [react-i18next, i18next, i18n, translation, zh-TW, language-switcher]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: React client with Sidebar, Vite, CSS custom properties
provides:
  - i18n initialization module with EN/zh-TW resources and browser language detection
  - 112 translation keys across 10 namespaces (common, sidebar, teams, canvas, execution, runs, workspace, chat, disconnection, toast)
  - LanguageSwitcher component with EN/中 toggle in Sidebar footer
affects: [13-02-PLAN (string extraction), 13-03-PLAN (test i18n wrapper)]

# Tech tracking
tech-stack:
  added: [react-i18next 16.x, i18next 25.x, i18next-browser-languagedetector 8.x]
  patterns: [i18n flat dot-notation keys, useTranslation hook, LanguageDetector with localStorage persistence]

key-files:
  created:
    - packages/client/src/i18n/index.ts
    - packages/client/src/i18n/en.json
    - packages/client/src/i18n/zh-TW.json
    - packages/client/src/components/LanguageSwitcher.tsx
    - packages/client/src/components/LanguageSwitcher.css
  modified:
    - packages/client/src/main.tsx
    - packages/client/src/components/Sidebar.tsx
    - packages/client/package.json

key-decisions:
  - "Flat dot-notation keys (section.element) for translation files instead of nested JSON objects"
  - "i18n import placed at line 1 of main.tsx to ensure initialization before any React component renders"
  - "LanguageSwitcher uses radiogroup ARIA pattern with explicit aria-checked for accessibility"
  - "Language detection uses startsWith('zh') to match zh-TW language code from i18next"

patterns-established:
  - "Translation key convention: section.element with camelCase elements (e.g., teams.importTeam)"
  - "useTranslation() hook pattern for accessing t() function in components"
  - "Common namespace for shared strings reused across components"

requirements-completed: []

# Metrics
duration: 5min
completed: 2026-03-24
---

# Phase 13 Plan 01: i18n Framework Setup Summary

**react-i18next framework with 112 EN/zh-TW translation keys, browser language detection, localStorage persistence, and LanguageSwitcher toggle in Sidebar**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-24T04:08:59Z
- **Completed:** 2026-03-24T04:14:27Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments
- Installed react-i18next, i18next, and i18next-browser-languagedetector with browser language detection and localStorage persistence
- Created complete EN and Traditional Chinese translation files with 112 keys across 10 namespaces covering all UI strings from every component
- Built LanguageSwitcher component with EN/中 compact toggle using graffiti design tokens, positioned at Sidebar footer

## Task Commits

Each task was committed atomically:

1. **Task 1: Install dependencies and create i18n initialization** - `22a6c98` (feat)
2. **Task 2: Create en.json and zh-TW.json translation files** - `53c2423` (feat)
3. **Task 3: Create LanguageSwitcher component and add to Sidebar** - `2640fad` (feat)

## Files Created/Modified
- `packages/client/src/i18n/index.ts` - i18n initialization with browser detection, EN/zh-TW resources, localStorage caching
- `packages/client/src/i18n/en.json` - 112 English translation keys across 10 namespaces
- `packages/client/src/i18n/zh-TW.json` - 112 Traditional Chinese translation keys matching en.json
- `packages/client/src/components/LanguageSwitcher.tsx` - Compact EN/中 toggle with radiogroup ARIA pattern
- `packages/client/src/components/LanguageSwitcher.css` - Graffiti-themed styles with acid/rust design tokens
- `packages/client/src/main.tsx` - Added i18n import before React render
- `packages/client/src/components/Sidebar.tsx` - Added LanguageSwitcher import and translated aria-labels
- `packages/client/package.json` - Added react-i18next, i18next, i18next-browser-languagedetector dependencies

## Decisions Made
- Used flat dot-notation keys (section.element) rather than nested JSON for simplicity and i18next compatibility with default separator
- Placed i18n import at line 1 of main.tsx (before all other imports) to ensure initialization completes before React rendering
- LanguageSwitcher uses startsWith("zh") for language detection to handle both "zh" and "zh-TW" codes that i18next may resolve
- Used radiogroup ARIA pattern with aria-checked for accessibility compliance
- Sidebar.css not modified since LanguageSwitcher.css handles its own positioning with margin-top: auto

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- i18n framework ready for Plan 02 (string extraction from all 40+ component files)
- Translation files contain all keys; Plan 02 will replace hardcoded strings with t() calls
- Plan 03 will add I18nextProvider wrapper to test setup for test compatibility

## Self-Check: PASSED

All 5 created files verified present on disk. All 3 task commits (22a6c98, 53c2423, 2640fad) verified in git log.

---
*Phase: 13-i18n*
*Completed: 2026-03-24*
