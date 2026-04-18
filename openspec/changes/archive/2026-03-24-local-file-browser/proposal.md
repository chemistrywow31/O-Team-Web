## Why

O-Team runs as a local-only tool. When importing teams via "Local Path", users must manually type absolute filesystem paths (e.g., `/Users/wow/wrk/my-team`), which is error-prone and unfriendly. A visual folder browser lets users click-navigate their filesystem and select directories directly, matching the UX of native desktop applications.

## What Changes

- New backend endpoint `GET /api/v1/fs/browse` that lists directory contents (folders only) for a given path
- New frontend `FolderBrowser` component: expandable folder tree with breadcrumb navigation
- Integrate `FolderBrowser` into the existing "Local Path" tab of `TeamUploadDialog`
- Path traversal protection and configurable root boundary on the server side

## Capabilities

### New Capabilities
- `fs-browse`: Server-side directory listing API with security constraints (path traversal protection, directory-only listing, configurable allowed roots)
- `folder-picker`: Client-side interactive folder browser component with tree navigation, breadcrumb bar, and selection callback

### Modified Capabilities

## Impact

- **Backend**: New route file `fs.router.ts`, new service `fs-browse-service.ts`
- **Frontend**: New `FolderBrowser` component, modification to `TeamUploadDialog.tsx`
- **Security**: Path traversal validation required; only directory names exposed, no file contents
- **Dependencies**: None — uses Node.js built-in `fs` module
