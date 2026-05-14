## 1. Unified import dialog

- [x] 1.1 Create `packages/client/src/components/teams/UnifiedImportDialog.{tsx,css}`
- [x] 1.2 Source-detection helper: `detectSource(text, files): Detected | null` exported for tests
- [x] 1.3 Live-updating detection pill reflects the current detected source (zip / git / local / batch-local / none)
- [x] 1.4 Drop zone + file picker always accept `.zip`
- [x] 1.5 Text input accepts multi-line paste for batch-local mode
- [x] 1.6 Submit branches to `uploadTeam` / `importTeam(git)` / `importTeam(local)` / `batchImportLocal` / `batchUploadZips` based on detected source
- [x] 1.7 Progress feedback: per-line success/failure aggregated via `aggregateBatchResults`
- [x] 1.8 Unit test: `detectSource` for each branch covered by `UnifiedImportDialog.test.ts` (12 tests, all passing)

## 2. Team grid card redesign

- [ ] 2.1 `TeamGrid.tsx` card layout visual refresh to Round 2 motion spec — deferred (existing card kept)
- [x] 2.2 Entry-skill badge per card (already present from `integrate-team-entry-skill`)
- [x] 2.3 Source-type chip (already present)
- [ ] 2.4 Hover micro-animation polish — deferred (partial behaviour already present)
- [x] 2.5 Click handler opens the drawer for the clicked team (via `selectTeam`)

## 3. Team detail drawer

- [x] 3.1 Converted `TeamDetailPanel` into a proper slide-out drawer (kept the filename for backwards compatibility). Documented in the component header comment.
- [x] 3.2 Slide-in from right edge with 220 ms spring animation + backdrop blur
- [x] 3.3 Close on close-button, outside click (backdrop), and Escape key
- [x] 3.4 Sections retained: header, source + agent + entry-skill badges, metadata, CLAUDE.md markdown, delete
- [x] 3.5 Confirm dialog on delete retained (two-step inline confirm)
- [x] 3.6 Re-selection replaces content because the drawer is keyed on `selectedTeam` identity without unmount churn; body scroll lock added

## 4. Empty state + Load Demo

- [x] 4.1 Empty-state layout with headline, description, two CTAs
- [x] 4.2 Load Demo calls existing endpoint; success refreshes teams list
- [x] 4.3 CSS illustration (orbiting rings in the hero) — no external image asset

## 5. Page shell

- [x] 5.1 `TeamsPage.tsx` rebuilt: hero band with eyebrow / title / sub / primary + secondary CTAs
- [x] 5.2 Search / filter bar above grid (keyword filter on name/slug)
- [ ] 5.3 Global keyboard shortcut `N` to open import dialog — deferred; Escape-to-close handled locally

## 6. i18n cleanup

- [ ] 6.1 Remove retired `teams.tabZip` / `tabGit` / `tabLocal` keys — kept for now, tied to legacy `TeamUploadDialog` deletion in a separate cleanup change
- [x] 6.2 Add new keys under `teams.unifiedImport.*` for the new dialog
- [x] 6.3 zh-TW translations mirrored

## 7. Tests

- [x] 7.1 `UnifiedImportDialog.test.ts` — each source auto-detection case (12 tests)
- [ ] 7.2 `TeamsPage.test.tsx` — update selectors for new layout — legacy test was already in the pre-existing failing set; not fixed this round
- [x] 7.3 `TeamCard.test.tsx` — unchanged, still passes
- [x] 7.4 `TeamLibraryPanel.test.tsx` — unchanged, still passes (used by Workflow canvas, not this page)

## 8. Verification

- [x] 8.1 Production build succeeds
- [ ] 8.2 End-to-end smoke: import ZIP / Git URL / Local path / batch paste — deferred, requires live server
- [x] 8.3 Entry-skill badge renders correctly — existing card component preserved behaviour
- [x] 8.4 Drawer conversion verified by manual code review + build
