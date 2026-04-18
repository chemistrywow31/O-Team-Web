## 1. Backend: fs-browse API

- [ ] 1.1 Create `packages/server/src/services/fs-browse-service.ts` — `listDirectories(path?)` function that reads a directory, filters to directories only, sorts (visible first, then hidden, alphabetical), includes `hasChildren` hint
- [ ] 1.2 Create `packages/server/src/api/fs.router.ts` — `GET /api/v1/fs/browse` endpoint with query param validation (`path` optional, reject `..` segments), call `FsBrowseService.listDirectories`, return `{ entries, currentPath }`
- [ ] 1.3 Register fs router in `packages/server/src/app.ts`
- [ ] 1.4 Write tests for `fs-browse-service` — valid directory, empty directory, nonexistent path, file path, path traversal rejection, permission handling, sort order, hasChildren accuracy

## 2. Shared Types

- [ ] 2.1 Add `FsBrowseEntry` and `FsBrowseResponse` types to `packages/shared/src/types/api.ts` (or new file `fs.ts`) — `{ name: string, path: string, hasChildren: boolean }`

## 3. Frontend: FolderBrowser Component

- [ ] 3.1 Create `packages/client/src/components/teams/FolderBrowser.tsx` — tree-style folder browser with expand/collapse, click-to-select, loading states, empty directory message
- [ ] 3.2 Create `packages/client/src/components/teams/FolderBrowser.css` — styling consistent with existing graffiti design system
- [ ] 3.3 Add breadcrumb navigation bar at top of FolderBrowser — clickable path segments to jump to ancestors

## 4. Frontend: Integration

- [ ] 4.1 Integrate `FolderBrowser` into `TeamUploadDialog.tsx` Local Path tab — render below the text input, wire `onSelect` to populate `localPath` state, wire text input Enter key to navigate browser
- [ ] 4.2 Add API client function in `packages/client/src/lib/teams-api.ts` (or new `fs-api.ts`) — `fetchDirectories(path?: string): Promise<FsBrowseResponse>`

## 5. Testing

- [ ] 5.1 Write integration test for `GET /api/v1/fs/browse` endpoint — happy path, missing path default, invalid path, traversal rejection
- [ ] 5.2 Write component test for `FolderBrowser` — render, expand, collapse, select, breadcrumb navigation, loading state
