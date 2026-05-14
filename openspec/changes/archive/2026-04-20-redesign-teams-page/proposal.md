## Why

The Teams page has three separate import tabs (ZIP / Git / Local) with different layouts, different affordances, and different success indicators. New users don't know which tab applies to their situation, and experienced users context-switch between tabs depending on where the team lives. The detail panel is a fixed side-panel that competes with the grid for horizontal space and doesn't match the new Graffiti visual system set in Round 1.

This change rebuilds the Teams page to a single unified import flow and a slide-out detail drawer that matches the Workflow page's Right-panel idiom.

## What Changes

- **New** single unified import dialog that auto-detects source from user input:
  - File drop or file picker → ZIP
  - Input starting with `http://`, `https://`, or `git@` → Git clone
  - Input starting with `/` or `~` → Local path
  - Batch paste (newline-separated) → Batch import
- **New** team grid with hover effects, badge for entry-skill status (`/boss`, `/levi`, "plain prompt"), and agent count
- **New** team detail as a right-side slide-out drawer (same idiom as Activity's run drawer)
- **Modified** top of page: single hero band with brand gradient, one primary "Import Team" CTA, a Load Demo button next to it
- **Modified** empty state: bigger, warmer; includes both the Load Demo and Import Team options
- **Modified** visual system: match Round 1 tokens (acid / cyan / magenta accents, motion, glow)
- **Preserved** all underlying API calls and data flow — only the chrome changes

## Capabilities

### New Capabilities

_None._ This change renovates the existing Teams page without introducing new functional capabilities.

### Modified Capabilities

- `teams-library` — (new spec file under openspec/specs/teams-library) documenting the behaviour contract for team import, listing, and detail rendering at the new Teams page. This replaces the implicit behavioural documentation that lived only in component comments.

## Impact

- **Affected code**
  - Modified: `packages/client/src/pages/TeamsPage.{tsx,css}` — full rebuild
  - New: `packages/client/src/components/teams/UnifiedImportDialog.{tsx,css}` — replaces the 3-tab ZIP/Git/Local UI
  - Modified: `packages/client/src/components/teams/TeamGrid.tsx` — new card design
  - Modified: `packages/client/src/components/teams/TeamDetailPanel.tsx` → rename to `TeamDetailDrawer.tsx` + CSS
  - Modified: `packages/client/src/i18n/{en,zh-TW}.json` — consolidate redundant import-tab strings, add new unified-dialog keys
  - Retained (no change): `packages/client/src/stores/teamStore.ts`, `packages/client/src/lib/teams-api.ts`
- **Tests**:
  - New: `UnifiedImportDialog.test.tsx` — source detection, validation per source, batch paste
  - Modified: `TeamsPage.test.tsx` — align with new layout selectors
  - Existing: `TeamCard.test.tsx`, `TeamLibraryPanel.test.tsx` — ensure still green (TeamLibraryPanel is a separate component used inside Workflow page)
- **APIs**: no server changes
- **Runtime**: identical HTTP traffic; the import dialog just picks the right endpoint based on auto-detected source
- **Backward compatibility**: all existing teams render with the same slug, entry-skill, and agent count. Imports already-in-flight work as before.

## Out of Scope

- Team editing (rename, re-scan) — no existing capability, not requested here
- Team groups / tags — deferred
- Per-team permissions — deferred
- Team marketplace / remote catalog — deferred
