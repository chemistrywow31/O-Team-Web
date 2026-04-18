---
name: file-preview-system
description: Multi-format file preview system with react-markdown, react-pdf, react-syntax-highlighter for O-Team workspace viewer
metadata:
  author: o-team
  version: "1.0"
  stack: "react-markdown 9.x, react-pdf 9.x, react-syntax-highlighter 15.x"
---

# File Preview System Skill

Workspace file preview patterns for O-Team.

## Stack Versions

- react-markdown 9.x — Markdown rendering (GFM support)
- react-pdf 9.x — PDF page-by-page rendering
- react-syntax-highlighter 15.x (Prism) — Code syntax highlighting

## MIME Type → Renderer Mapping

| Extensions | Renderer | Notes |
|------------|----------|-------|
| `.md` | react-markdown 9.x | GFM, code blocks via react-syntax-highlighter |
| `.html` | `<iframe sandbox>` | Sandboxed, scripts disabled |
| `.pdf` | react-pdf 9.x | Page-by-page, scrollable |
| `.png .jpg .jpeg .gif .webp .svg` | `<img>` | Direct display |
| `.ts .tsx .js .jsx .py .go .rs .sh .yaml .json .xml .toml` | react-syntax-highlighter (Prism) | Dark theme |
| `.txt .log .env` | `<pre>` + JetBrains Mono | Plain text |
| `.csv` | CsvTable component | HTML table, max 1000 rows |
| Other binary | Download button | Show filename, size, download link |

## FilePreview Component

```typescript
interface FilePreviewProps {
  runId: string;
  filePath: string;         // Relative to workspace root
  fileName: string;
  mimeType: string;
  size: number;
}
```

Content fetched via `GET /runs/:runId/workspace/file?path={filePath}`. Binary files: base64 decoded → Blob URL.

## Fallback Strategy

1. MIME detection fails → fallback to file extension mapping
2. Extension unknown → try UTF-8 read; success = plain text renderer; fail = download button
3. File > 5MB → warning "File too large, showing first 50KB", truncate and render
4. PDF render fails → fallback to download button

## WorkspaceViewer Component Structure

```
WorkspaceViewer
├── FileTree (directory tree, recursive)
│   └── FileNode[] (expandable folders, clickable files)
└── FilePreview (selected file renderer)
```

### Real-Time Updates

Listen for `workspace:change` Socket.IO events:

```typescript
interface WorkspaceChangeEvent {
  event: 'workspace:change';
  runId: string;
  path: string;             // Relative path
  changeType: 'add' | 'change' | 'unlink';
}
```

On `add`/`change`: refresh file tree and re-fetch if selected file changed.
On `unlink`: remove from tree, clear preview if selected file was deleted.

## Workspace File API

### Directory Tree

```
GET /runs/:runId/workspace
→ { tree: FileNode[] }

interface FileNode {
  name: string;
  path: string;           // Relative to workspace root
  type: 'file' | 'directory';
  size?: number;
  mtime?: string;         // ISO 8601
  children?: FileNode[];
}
```

### File Content

```
GET /runs/:runId/workspace/file?path=relative/path
→ { path, mimeType, encoding: 'utf8'|'base64', content, size }
```

## CsvTable Component

Custom component that:
1. Parses CSV content
2. Renders as HTML `<table>`
3. Max 1000 rows displayed
4. Horizontal scroll for wide tables

## Anti-Patterns

- Never render HTML without sandbox iframe — XSS risk
- Never load files > 5MB without truncation warning
- Never skip the fallback chain — always have a download button as final fallback
- Never allow path traversal in file requests — validate on server side
