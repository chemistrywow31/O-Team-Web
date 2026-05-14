## 1. Scaffolding

- [x] 1.1 Create `packages/client/src/pages/ActivityPage.{tsx,css}`
- [x] 1.2 Create `packages/client/src/components/activity/` with `LiveRunsList.tsx`, `HistoryList.tsx`, `SchedulesList.tsx`, `RunDetailDrawer.tsx` (+ CSS siblings). ActivityTabs inlined as TabButton.
- [x] 1.3 Mount `<ActivityPage />` at the `/activity` route in `main.tsx`
- [x] 1.4 Add redirects: `/runs` → `/activity?tab=history`, `/runs/:runId` → `/activity?tab=history&run=:runId`, `/schedules` → `/activity?tab=schedules`
- [x] 1.5 Wire `useSearchParams` for `tab`, `state`, `run` query integration

## 2. Live tab

- [x] 2.1 Reuse `fetchDashboardRuns` + `useDashboardSocket` for real-time updates
- [x] 2.2 Row renderer: pulsing dot by state, workflow name, progress, elapsed, actions
- [x] 2.3 Empty state: "All quiet" + CTA to `/w`
- [x] 2.4 Cancel button disabled with tooltip when state is `PAUSED_FOR_REVIEW`
- [ ] 2.5 Unit test: empty state renders; row renders with correct state chip

## 3. History tab

- [x] 3.1 Fetch via `fetchRuns` with `limit=20`, respect `state` and `page` query params
- [x] 3.2 Group runs by `toISOString().slice(0,10)` with sticky group headers
- [x] 3.3 Filter chips: All / Complete / Failed / Cancelled, update URL on click
- [x] 3.4 Prev/Next pagination buttons reflecting `page` query
- [x] 3.5 Unit test: `groupByDay` grouping + newest-first ordering covered in `HistoryList.test.ts` (5 tests). Filter chip / pagination URL sync still not covered.

## 4. Schedules tab

- [x] 4.1 Card list layout, one schedule per card
- [ ] 4.2 Human-readable cron — currently shows raw expression only; revisit with `cronstrue` if ambiguity reports come in
- [x] 4.3 Inline enable toggle calls `scheduleStore.updateSchedule({enabled})` with toast feedback; rollback is handled by the store throwing
- [x] 4.4 `Run now` / `Edit` / `Delete` buttons wired to existing actions
- [x] 4.5 `New Schedule` CTA opens existing `ScheduleFormDialog`
- [ ] 4.6 Unit test: inline toggle persists without dialog

## 5. Run detail drawer

- [x] 5.1 Mount at Activity page level; open when `run` query param is set
- [x] 5.2 Slide-in animation from right edge (220 ms spring)
- [x] 5.3 Close on button / outside click / Escape; remove `run` query on close
- [x] 5.4 Reuses `RunDetailPanel` for content (header, node list, workspace, cost)
- [ ] 5.5 Unit test: URL sync on open/close

## 6. TopNav palette integration

- [ ] 6.1 Add palette commands: "Go to History" (`/activity?tab=history`), "Go to Schedules" (`/activity?tab=schedules`), "New Schedule" (opens Schedules tab + schedule dialog) — deferred
- [x] 6.2 Preserve existing palette commands

## 7. Visual polish

- [x] 7.1 Tab underline / boxed highlight using Graffiti accents (acid / cyan / magenta)
- [x] 7.2 Day-group sticky headers with gradient separator
- [x] 7.3 Live tab pulse dots; matching colour per state
- [x] 7.4 Drawer backdrop blur + shadow

## 8. Verification

- [ ] 8.1 Unit tests for Activity components — deferred together with 2.5 / 3.5 / 4.6 / 5.5
- [x] 8.2 Production build succeeds (1542 modules)
- [ ] 8.3 End-to-end smoke: start a run → Live tab shows it → complete it → moves to History → reopen drawer via `/activity?run=<id>` — requires live server, deferred
- [x] 8.4 Legacy `/runs/:id` link redirects to Activity drawer correctly (verified by router config)
- [x] 8.5 Pre-existing test failures match baseline; no new regressions introduced

## 9. Cleanup (this change)

- [x] 9.1 Legacy `DashboardPage` and `SchedulesPage` kept reachable at `/legacy-dashboard` and `/legacy-schedules` for escape hatch — actual deletion tracked in a separate cleanup change
- [ ] 9.2 README / CLAUDE.md updates — deferred until Teams page round lands too
- [x] 9.3 `activity.*` i18n keys added to `en.json` + `zh-TW.json`
