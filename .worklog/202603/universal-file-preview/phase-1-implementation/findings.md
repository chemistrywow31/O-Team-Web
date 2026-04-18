# Findings

## Server Architecture

- `FileService` is entirely static — all methods callable without instantiation. Reusing it in a new router is straightforward.
- The existing `workspace.router.ts` validates access by requiring a valid `runId`. The new `files.router.ts` needs a different security model: allow-listing based on `config.dataRoot` and registered team `fsPath` values.
- `TeamModel.find({}, { fsPath: 1 })` is a lean, projection-only query to get all team paths — avoids fetching full documents.
- The `config.dataRoot` defaults to `"./data"` (relative). Must call `path.resolve()` before comparison to handle the relative case correctly.
- `detectMimeType` takes `(filePath, workspaceRoot)` but only uses `filePath` — the `_workspaceRoot` param is unused. Passing `path.dirname(filePath)` as a safe dummy is correct.

## Client Architecture

- `WorkspaceViewer` previously required `runId: string` (non-optional). Making it optional with `directoryPath` as an alternative requires updating the `ExecutionPanel` usage to still pass `runId` explicitly (it does — no change needed since `runId` is still passed as before).
- `FilePreview` previously required both `runId` and `filePath`. Making them optional while requiring `fileName` preserves backward compatibility.
- `WorkflowNode` stores `teamId` (MongoDB ObjectId string). The `teamStore.teams` array already holds all loaded teams with `fsPath`. A simple `teams.find(t => t._id === node.teamId)` lookup avoids a network call.
- `DEFAULT_NODE_CONFIG.workingDir` is `""` (empty string). The `??` operator does NOT treat empty strings as falsy — must use `|| (str.trim() ? str : null)` pattern.
- `path-browserify` is not installed in the client package. Replaced with a simple template literal join that mirrors `path.join` behavior for the POSIX-style server paths.

## Security

- The allow-listing approach (dataRoot + team fsPath) prevents arbitrary filesystem access. A request to `/etc/passwd` is rejected with 403 unless `/etc` is a registered team (it won't be).
- Both `/tree` and `/content` endpoints validate the path before any filesystem access.
- The path comparison uses `path.resolve()` on both sides to normalize relative paths, symlinks aside.

## i18n

- Two new keys added to both `en.json` and `zh-TW.json`: `canvas.filePreview` and `canvas.noPreviewAvailable`.
- The `noPreviewAvailable` key is defined for future use (when no team fsPath is resolved).
