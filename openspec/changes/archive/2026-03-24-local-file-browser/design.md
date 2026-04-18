## Context

O-Team is a single-user, localhost-only tool. The TeamUploadDialog already supports a "Local Path" tab where users type an absolute path. The backend `createFromLocal` method validates the path and creates a symlink. Currently there is no way to visually browse the filesystem from the UI.

Since O-Team binds to `127.0.0.1` by default and is designed as a local development tool, exposing a directory listing API is acceptable — no remote users can access it.

## Goals / Non-Goals

**Goals:**
- Users can visually browse their local filesystem directories from the TeamUploadDialog
- Path traversal attacks are prevented even though the tool is local-only (defense in depth)
- The folder browser integrates seamlessly into the existing "Local Path" tab UX

**Non-Goals:**
- File content reading or preview (this is a directory picker, not a file manager)
- Remote filesystem browsing or network shares
- Drag-and-drop from OS file manager into the browser
- Configurable allowed-root restrictions (local-only tool, full filesystem access is acceptable)

## Decisions

### 1. Single flat-list endpoint, not recursive tree

**Decision**: `GET /api/v1/fs/browse?path=/some/dir` returns immediate children (directories only) of the given path. The client requests children lazily on expand.

**Why**: A recursive tree would be expensive for deep directory structures. Lazy loading keeps responses fast and predictable.

**Alternatives considered**:
- Full recursive tree scan — rejected due to performance risk on large filesystems
- WebSocket streaming of directory contents — over-engineered for simple directory listing

### 2. Directory-only listing

**Decision**: The API only returns directories, never files. Each entry includes `name`, `path` (absolute), and `hasChildren` (boolean hint).

**Why**: The purpose is to select a team directory. Listing files adds noise and potential security surface. The `hasChildren` flag lets the UI show expand arrows without an extra request.

### 3. Client-side component: inline folder tree in Local Path tab

**Decision**: Replace the plain text input in the Local Path tab with a folder tree browser that has a breadcrumb bar at the top and an expandable folder list below. The text input remains for direct path entry (power users). Clicking a folder in the tree populates the text input.

**Why**: Users get both click-to-browse and type-to-enter workflows. No UX regression for power users.

### 4. Starting path: user home directory

**Decision**: The browser defaults to the user's home directory (`os.homedir()`). Users can navigate up from there or type any path directly.

**Why**: Most development projects live under the home directory. Starting at `/` would require too many clicks.

## Risks / Trade-offs

- **[Security]** Exposing directory listing on localhost — Mitigation: O-Team is explicitly a single-user local tool. The existing auth middleware (`API_KEY` header) applies if configured. Directory-only listing exposes no file contents.
- **[Performance]** Directories with thousands of subdirectories — Mitigation: Sort alphabetically, return all entries (no pagination in v1). Filesystem readdir is fast for flat listing. Can add pagination later if needed.
- **[Symlinks]** Symlink loops could cause confusion — Mitigation: Resolve symlinks for `hasChildren` check but display the symlink name. Do not follow symlinks recursively.
