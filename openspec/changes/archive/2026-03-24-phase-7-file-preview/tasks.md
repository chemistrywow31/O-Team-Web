## 1. FileService 核心邏輯

- [ ] 1.1 Create `packages/server/src/services/file-service.ts` — FileService class with workspace navigation, file reading, MIME type detection, encoding determination
- [ ] 1.2 Implement `safeWorkspacePath()` — path traversal protection using `path.resolve()` and prefix validation
- [ ] 1.3 Implement MIME type mapping — extension-to-MIME lookup table covering all supported file types (md, html, pdf, png, jpg, gif, webp, svg, ts, tsx, js, jsx, py, go, rs, sh, yaml, yml, json, xml, toml, txt, log, env, csv)
- [ ] 1.4 Implement MIME fallback detection — UTF-8 content probe for unknown extensions, `application/octet-stream` for binary
- [ ] 1.5 Implement encoding determination — `utf8` for text/* and application/json/xml/javascript, `base64` for all others
- [ ] 1.6 Implement file size truncation — read only first 50KB for files > 5MB, include `truncated` and `originalSize` in response

## 2. Shared Types

- [ ] 2.1 Add `FileNode` interface to shared types: `{ name: string, path: string, type: 'file' | 'directory', size?: number, mtime?: string, children?: FileNode[] }`
- [ ] 2.2 Add `WorkspaceFileResponse` interface: `{ path: string, mimeType: string, encoding: 'utf8' | 'base64', content: string, size: number, truncated?: boolean, originalSize?: number }`
- [ ] 2.3 Verify `WorkspaceChangeEvent` interface exists in shared types (defined in Phase 1)

## 3. Workspace REST API

- [ ] 3.1 Create `packages/server/src/api/workspace.router.ts` — Express router for workspace endpoints
- [ ] 3.2 Implement `GET /api/v1/runs/:runId/workspace` — directory tree endpoint with recursive scan, excluding node_modules/.git/__pycache__/.DS_Store, max depth 10
- [ ] 3.3 Implement `GET /api/v1/runs/:runId/workspace/file` — file content endpoint with path query parameter, path traversal check, MIME detection, encoding, truncation
- [ ] 3.4 Add express-validator validation for path parameter and runId
- [ ] 3.5 Mount workspace router in Express app

## 4. Workspace Realtime (fs.watch + Socket.IO)

- [ ] 4.1 Create `packages/server/src/services/workspace-watcher.ts` — fs.watch wrapper with recursive directory monitoring
- [ ] 4.2 Implement debounced event emission (200ms) — aggregate rapid file changes into single Socket.IO events
- [ ] 4.3 Implement `workspace:change` Socket.IO event emission — emit to run room with relative path and changeType (add/change/unlink)
- [ ] 4.4 Implement watcher lifecycle management — start on run execution, stop on run end (COMPLETE/ERROR/CANCELLED), cleanup on server shutdown
- [ ] 4.5 Integrate workspace watcher start/stop with RunnerService lifecycle hooks

## 5. FileTree Component

- [ ] 5.1 Create `packages/client/src/components/workspace/FileTree.tsx` — tree component with expand/collapse directories, file selection, visual highlighting
- [ ] 5.2 Implement directory expand/collapse with folder icons (open/closed state)
- [ ] 5.3 Implement file type icons based on extension
- [ ] 5.4 Apply Graffiti design system styling — JetBrains Mono font, proper indentation, color scheme
- [ ] 5.5 Wire Socket.IO `workspace:change` events to update FileTree in real-time (add/remove nodes)

## 6. FilePreview Component

- [ ] 6.1 Create `packages/client/src/components/workspace/FilePreview.tsx` — container component with renderer selection based on MIME type / extension
- [ ] 6.2 Implement renderer mapping — extension-to-renderer-component lookup
- [ ] 6.3 Implement loading state (spinner) and error state (message + retry button)
- [ ] 6.4 Implement truncation warning banner — display "檔案過大（X MB），僅顯示前 50KB" when truncated

## 7. File Renderers

- [ ] 7.1 Create `packages/client/src/components/workspace/renderers/MarkdownRenderer.tsx` — react-markdown 9.x with GFM plugin and react-syntax-highlighter for code blocks
- [ ] 7.2 Create `packages/client/src/components/workspace/renderers/PdfRenderer.tsx` — react-pdf 9.x with vertical page scroll, download fallback on render failure
- [ ] 7.3 Create `packages/client/src/components/workspace/renderers/CodeRenderer.tsx` — react-syntax-highlighter 15.x Prism dark theme with language detection from extension
- [ ] 7.4 Create `packages/client/src/components/workspace/renderers/ImageRenderer.tsx` — img tag with responsive sizing, support png/jpg/gif/webp/svg
- [ ] 7.5 Create `packages/client/src/components/workspace/renderers/HtmlRenderer.tsx` — sandboxed iframe without allow-scripts/allow-forms/allow-top-navigation
- [ ] 7.6 Create `packages/client/src/components/workspace/renderers/CsvRenderer.tsx` — CSV parsing to HTML table, max 1000 rows with truncation notice
- [ ] 7.7 Create `packages/client/src/components/workspace/renderers/TextRenderer.tsx` — pre element with JetBrains Mono for .txt/.log/.env files
- [ ] 7.8 Create `packages/client/src/components/workspace/renderers/BinaryRenderer.tsx` — download button with file name and size display

## 8. WorkspaceViewer & Integration

- [ ] 8.1 Create `packages/client/src/components/workspace/WorkspaceViewer.tsx` — split layout with FileTree (left) and FilePreview (right)
- [ ] 8.2 Implement file selection flow — FileTree click → API call → FilePreview render
- [ ] 8.3 Implement auto-reload on workspace:change for currently previewed file
- [ ] 8.4 Add Preview Tab to ExecutionPanel — show when workspace has files, hide when empty
- [ ] 8.5 Wire workspace:change events to check file existence for Preview Tab visibility

## 9. Testing

- [ ] 9.1 Write unit tests for FileService: safeWorkspacePath (path traversal cases), MIME detection, encoding determination, file truncation
- [ ] 9.2 Write integration tests for workspace directory tree API: normal tree, empty workspace, excluded directories, depth limit
- [ ] 9.3 Write integration tests for workspace file API: text file, binary file, path traversal rejection, file not found, truncation
- [ ] 9.4 Write unit tests for workspace watcher: debounce behavior, event emission, lifecycle management
- [ ] 9.5 Write component tests for FileTree: expand/collapse, file selection, real-time updates
- [ ] 9.6 Write component tests for FilePreview: renderer selection, loading state, error state, truncation warning
- [ ] 9.7 Write component tests for each renderer: MarkdownRenderer, CodeRenderer, CsvRenderer, TextRenderer, BinaryRenderer

## 10. Verification

- [ ] 10.1 Run all existing tests to ensure no regressions
- [ ] 10.2 Run npm run build to verify compilation with new components
- [ ] 10.3 Manual verification: create a run with output files, verify directory tree loads correctly
- [ ] 10.4 Manual verification: preview Markdown, code, image, text, and CSV files
- [ ] 10.5 Manual verification: confirm path traversal attacks are blocked (try ../../etc/passwd)
- [ ] 10.6 Manual verification: add file during run execution, verify it appears in FileTree via Socket.IO
