# Decisions

## D1: New router `files.router.ts` instead of extending workspace router

**Decision**: Create a new `files.router.ts` under `/api/v1/files` rather than adding new routes to `workspace.router.ts`.

**Rationale**: The workspace router is tightly coupled to run-scoped access (requires `runId`, validates against a run's `workspaceRoot`). The new endpoints are fundamentally different — they use path allow-listing, not run-scoping. Separating concerns prevents the workspace router from growing into a dual-purpose module.

**Alternative rejected**: Adding two new routes to workspace router with optional `runId`. Rejected because it would require conditional security logic and break the single-responsibility principle of the workspace router.

**Evidence**: References to `workspace.router.ts` structure showing the `runId`-centric design. New router is 130 lines, well within the 800-line file limit.

## D2: `isAllowedPath` checks both `config.dataRoot` and all team `fsPath` values

**Decision**: The security helper queries `TeamModel.find({}, { fsPath: 1 })` on every request to get the current list of allowed team roots.

**Rationale**: Teams can be added/deleted at any time. Caching team paths would require cache invalidation. The query is a lean, projection-only MongoDB operation — fast enough for this use case. Alternative of reading from a static list would require a cache layer.

**Alternative rejected**: Cache team paths in memory on startup. Rejected because it adds complexity and introduces a race condition window after team creation.

## D3: `WorkspaceViewer` uses both `runId?` and `directoryPath?` as optional props

**Decision**: Both props are made optional with the component detecting the mode via `const isDirectoryMode = !runId && !!directoryPath`.

**Rationale**: Keeps the component interface clean and backwards-compatible. `ExecutionPanel` passes `runId` and gets existing behavior. `NodeConfigPanel` passes `directoryPath` and gets the new behavior.

**Alternative rejected**: Two separate components (`WorkspaceViewer` and `DirectoryViewer`). Rejected because 90% of the rendering logic is shared — duplicating would create maintenance debt.

## D4: Team fsPath lookup from `teamStore.teams` (no API call)

**Decision**: In `NodeConfigPanel`, resolve `teamFsPath` by looking up `teams.find(t => t._id === node.teamId)` from the Zustand teamStore.

**Rationale**: The `teamStore.teams` array is already loaded when the canvas is active (teams are fetched on the Teams page and TeamLibraryPanel). Adding a per-node API call would create network overhead and loading states for a simple path lookup.

**Alternative rejected**: Fetch team detail on node selection via `fetchTeamDetail(node.teamId)`. Rejected due to extra network request and the need for async state management just to get an fsPath string.

**Evidence**: `teamStore.ts` shows `teams: Team[]` in the store where `Team` includes `fsPath`. `DEFAULT_NODE_CONFIG.workingDir = ""` found in workflowStore — confirmed empty-string fallback must use `||` not `??`.

## D5: Path join uses template literal not path-browserify

**Decision**: Client-side path concatenation uses `${base}${nodePath}` where `base` is ensured to end with `/`.

**Rationale**: `path-browserify` is not installed. Installing a new npm dependency for a single-line path join introduces supply chain risk and bundle weight disproportionate to the need. The server uses POSIX-style paths for `fsPath` (it is a Node.js server), and the relative paths from `scanDirectory` never start with `/`.

**Alternative rejected**: Install `path-browserify`. Rejected per rationale above.
