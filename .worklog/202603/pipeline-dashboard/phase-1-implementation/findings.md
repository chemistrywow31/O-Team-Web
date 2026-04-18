# Findings

## Store Pattern
- The existing runStore uses Zustand with `create<RunStore>()(set, get)` — dashboard state follows the same pattern (separate interface fields + separate action implementations at bottom of store)
- `fetchRuns` accepts a `RunsQueryParams` type with optional `state: RunState` field — can fetch RUNNING and PAUSED in parallel with `Promise.all`
- Sort order: `startedAt` descending, null values sorted to end (treated as timestamp 0)

## Socket Pattern
- `useRunSocket` joins a single room; dashboard needs to join N rooms for N active runs
- The dependency array trick `[runIds.join(",")]` allows the effect to re-run when run list changes without requiring array identity equality
- `connectSocket()` is idempotent (checks `socket.connected` before connecting)

## Component Pattern
- CSS Modules (`.module.css`) for component-specific styles, plain `.css` for page-level styles — this matches RunListItem vs RunsPage
- RunStatusIcon uses `role="img"` with `aria-label={state}` — reusable for dashboard cards
- BEM naming in plain CSS (`dashboard-page__section-header`), camelCase in CSS Modules

## i18n
- `dashboard.*` key namespace created in both en.json and zh-TW.json
- `sidebar.dashboard` key added for sidebar navigation
- Template literal keys like `{{completed}}/{{total}} nodes` use same pattern as existing `runs.nodeProgress`

## Testing Patterns
- `cleanup()` from `@testing-library/react` must be called in `afterEach` when multiple renders happen in a describe block — otherwise DOM accumulates
- `vi.mock()` factories are hoisted; state mutations need mutable variables captured by getter functions in the mock (see DashboardPage test pattern)
- `require()` does not work with ES module mocks in vitest — use mutable captured variables instead
- CSS Modules must be mocked: `vi.mock("path.module.css", () => ({ default: {} }))`

## Type Findings
- `Workflow` type does NOT have a `slug` field (only `_id`, `name`, `description`, `isTemplate`, `nodes`, `edges`, `createdAt`, `updatedAt`)
- Other existing tests also incorrectly include `slug` — this is a pre-existing type error, not introduced by this implementation
- Pre-existing test failures: `ExecutionPanel.test.tsx` (5 tests) and `run-service.test.ts` (server) fail due to pre-existing modified files (phase 16 in-progress work)
