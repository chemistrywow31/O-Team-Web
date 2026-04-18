# Phase 7: File Preview & Workspace - Context

**Gathered:** 2026-03-24
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-7-file-preview)

<domain>
## Phase Boundary

Phase 7 delivers workspace file browsing and multi-format preview: REST APIs for workspace directory tree and file content (with path traversal protection), WorkspaceViewer component (FileTree + FilePreview), 8 renderer types (Markdown, PDF, code syntax highlighting, images, HTML sandbox, CSV table, plain text, binary download), file size truncation (>5MB shows first 50KB), real-time file tree updates via fs.watch + Socket.IO workspace:change events, and a Preview tab in the ExecutionPanel.

</domain>

<decisions>
## Implementation Decisions

### Backend - Workspace APIs
- GET /runs/:runId/workspace — directory tree, Response: { tree: FileNode[] }
- FileNode: { name, path (relative), type: 'file'|'directory', size?, mtime?, children? }
- GET /runs/:runId/workspace/file — file content, Query: ?path=relative/path
- Response: { path, mimeType, encoding: 'utf8'|'base64', content, size }
- Path traversal protection: resolve + startsWith check, reject ".." patterns
- Files > 5MB: truncate to first 50KB, add truncated flag
- Binary files: base64 encoding

### Backend - Real-time Updates
- fs.watch on workspace directory (recursive)
- 200ms debounce for rapid file changes
- workspace:change Socket.IO event: { event, runId, path, changeType: 'add'|'change'|'unlink' }
- Watcher lifecycle: start on run RUNNING, stop on run COMPLETE/ERROR/CANCELLED

### Frontend - Renderers (8 types)
- Markdown: react-markdown 9.x with GFM, code blocks via react-syntax-highlighter
- PDF: react-pdf 9.x with page-by-page scroll, fallback to download
- Code: react-syntax-highlighter 15.x (Prism, dark theme) for .ts/.js/.py/.go/.rs/.sh/.yaml/.json/.xml/.toml
- Images: img tag for png/jpg/gif/webp/svg
- HTML: sandboxed iframe (no scripts)
- CSV: custom CsvTable (max 1000 rows)
- Plain text: pre + JetBrains Mono for .txt/.log/.env
- Binary: download button with filename + size

### Frontend - Components
- WorkspaceViewer: FileTree (left) + FilePreview (right)
- FileTree: collapsible directory tree with file icons
- FilePreview: renders based on mimeType/extension
- Preview tab in ExecutionPanel: visible when output files exist

### Fallback Strategy
1. MIME detection fails → use extension mapping
2. Extension unknown → try UTF-8, success=plain text, fail=download
3. File > 5MB → warning + first 50KB
4. PDF render fail → download button

### Claude's Discretion
- FileTree expand/collapse state management
- File icon mapping
- Extension-first vs MIME-first detection order
- Debounce timing for fs.watch events
- WorkspaceViewer split pane ratio

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs
- `openspec/changes/phase-7-file-preview/proposal.md`
- `openspec/changes/phase-7-file-preview/design.md`
- `openspec/changes/phase-7-file-preview/specs/workspace-api/spec.md`
- `openspec/changes/phase-7-file-preview/specs/file-renderers/spec.md`
- `openspec/changes/phase-7-file-preview/specs/workspace-viewer/spec.md`
- `openspec/changes/phase-7-file-preview/specs/workspace-realtime/spec.md`
- `openspec/changes/phase-7-file-preview/specs/file-safety/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 10 (File Preview System), Section 5.6 (workspace APIs)

### Phase 4-5 Implementation (Extend)
- `packages/server/src/services/run-service.ts` — Run workspace paths
- `packages/server/src/api/runs.router.ts` — Add workspace endpoints
- `packages/client/src/components/execution/ExecutionPanel.tsx` — Add Preview tab

</canonical_refs>

<deferred>
## Deferred Ideas

- Workspace file editing (not in v1)
- File diff view
- Image annotation

</deferred>

---

*Phase: 07-file-preview*
*Context gathered: 2026-03-24 via OpenSpec artifacts*
