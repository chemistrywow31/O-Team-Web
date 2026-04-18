# References

## Spec
- `/Users/wow/wrk/side_proj/O-Team/openspec/specs/pipeline-dashboard/spec.md` — Pipeline dashboard requirements

## Pattern References
- `packages/client/src/pages/RunsPage.tsx` — Page layout pattern (dual-column, module CSS)
- `packages/client/src/components/runs/RunListItem.tsx` — Run display pattern (nodes, duration, status)
- `packages/client/src/components/runs/RunStatusIcon.tsx` — STATE_COLORS, icon/class maps
- `packages/client/src/stores/runStore.ts` — Zustand store with fetchHistoryRuns pattern
- `packages/client/src/lib/runs-api.ts` — fetchRuns({ state: 'RUNNING' }) API client
- `packages/client/src/utils/duration.ts` — formatDuration utility
- `packages/client/src/App.tsx` — Route registration pattern
- `packages/client/src/components/Sidebar.tsx` — NavLink pattern with aria-label
- `packages/client/src/components/Sidebar.css` — sidebar-link, active class, BEM naming
- `packages/client/src/hooks/useRunSocket.ts` — Socket.IO room join/leave pattern
- `packages/client/src/lib/socket-client.ts` — socket singleton and connectSocket
- `packages/client/src/stores/uiStore.ts` — nodeActivities, addToast, setNodeActivity
- `packages/client/src/__tests__/runStore.test.ts` — Store test pattern (vi.mock, beforeEach setState)
- `packages/client/src/__tests__/useRunSocket.test.ts` — Hook test pattern (renderHook, mockSocket)
- `packages/client/src/__tests__/App.test.tsx` — App test pattern (MemoryRouter, i18n-test-helper)
- `packages/client/src/__tests__/i18n-test-helper.ts` — i18n setup for tests
