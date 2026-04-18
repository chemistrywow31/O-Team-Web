## 1. Backend Dependencies & Utilities

- [ ] 1.1 Install backend dependencies: multer, adm-zip, simple-git, and their TypeScript type definitions
- [ ] 1.2 Create packages/server/src/utils/slug.ts — slugify function (kebab-case, remove special chars, 100 char limit) with unique suffix logic (query DB, append -2, -3, etc.)
- [ ] 1.3 Create packages/server/src/utils/claude-md-parser.ts — parseName (extract H1 from first 10 lines, fallback to provided name), parsePreview (first 500 chars), countAgents (recursive .md count under .claude/agents/)

## 2. ZIP Validation Module

- [ ] 2.1 Create packages/server/src/services/zip-validator.ts — validateZip function that takes Buffer and returns validation result
- [ ] 2.2 Implement path traversal check (reject entries containing "..")
- [ ] 2.3 Implement symlink entry detection and rejection
- [ ] 2.4 Implement ZIP bomb detection (total uncompressed size > maxUncompressedMb, entry count > maxEntries)
- [ ] 2.5 Implement CLAUDE.md existence check (root or single top-level directory)
- [ ] 2.6 Implement single top-level directory auto-detection (GitHub ZIP format handling)
- [ ] 2.7 Write unit tests for all validation scenarios (path traversal, symlink, ZIP bomb, missing CLAUDE.md, valid ZIP)

## 3. TeamService Business Logic

- [ ] 3.1 Create packages/server/src/services/team-service.ts — TeamService class with createFromZip, createFromGit, createFromLocal, getAll, getById, deleteById methods
- [ ] 3.2 Implement createFromZip: validate ZIP → extract to temp → detect top-level dir → parse CLAUDE.md → generate slug → move to DATA_ROOT/teams/{slug}/ → create DB document
- [ ] 3.3 Implement createFromGit: validate URL → clone with simple-git (timeout 120s) → verify CLAUDE.md exists → parse CLAUDE.md → generate slug → rename to DATA_ROOT/teams/{slug}/ → create DB document. Cleanup on failure.
- [ ] 3.4 Implement createFromLocal: validate path exists and is directory → verify CLAUDE.md → parse CLAUDE.md → generate slug → create symlink at DATA_ROOT/teams/{slug} → create DB document
- [ ] 3.5 Implement getAll: query all teams sorted by createdAt descending
- [ ] 3.6 Implement getById: find team by _id, read CLAUDE.md full content from fsPath, return team with claudeMdFull
- [ ] 3.7 Implement deleteById: find team → delete DB document → remove filesystem (rm -rf for zip/git, unlink for local symlink). Log warning if fs deletion fails.
- [ ] 3.8 Write unit tests for TeamService (mock Mongoose model, mock fs operations, mock simple-git)

## 4. Teams API Routes

- [ ] 4.1 Create packages/server/src/api/teams.router.ts — Express router with all 4 endpoints
- [ ] 4.2 Implement POST /api/v1/teams with multer middleware (memoryStorage, fileSize limit from UPLOAD_MAX_MB) — route to appropriate TeamService method based on source field
- [ ] 4.3 Implement GET /api/v1/teams — call TeamService.getAll()
- [ ] 4.4 Implement GET /api/v1/teams/:teamId — validate teamId as ObjectId, call TeamService.getById()
- [ ] 4.5 Implement DELETE /api/v1/teams/:teamId — validate teamId, call TeamService.deleteById()
- [ ] 4.6 Add express-validator validation rules: source in ['zip','git','local'], gitUrl is URL for git source, localPath is string for local source, teamId is valid ObjectId
- [ ] 4.7 Mount teams router on Express app at /api/v1/teams in packages/server/src/index.ts
- [ ] 4.8 Write integration tests for all 4 API endpoints (use supertest, mock/stub TeamService or use test DB)

## 5. Frontend API Client

- [ ] 5.1 Create packages/client/src/lib/api-client.ts — generic fetch wrapper with base URL, JSON parsing, ErrorResponse handling, multipart support
- [ ] 5.2 Create packages/client/src/lib/teams-api.ts — typed functions: fetchTeams(), fetchTeamDetail(id), uploadTeamZip(file, name?), importTeamGit(gitUrl, name?), importTeamLocal(localPath, name?), deleteTeam(id)
- [ ] 5.3 Write unit tests for API client error handling

## 6. Zustand teamStore Actions

- [ ] 6.1 Update packages/client/src/stores/teamStore.ts — add full state interface: teams[], selectedTeam (with claudeMdFull), isLoading, error
- [ ] 6.2 Implement fetchTeams action — call teams-api.fetchTeams(), update teams state
- [ ] 6.3 Implement uploadTeam action — call appropriate teams-api function based on source, then fetchTeams to refresh
- [ ] 6.4 Implement selectTeam action — call teams-api.fetchTeamDetail(id), update selectedTeam state
- [ ] 6.5 Implement deleteTeam action — call teams-api.deleteTeam(id), remove from teams array, clear selectedTeam if needed
- [ ] 6.6 Write unit tests for teamStore actions (mock API calls)

## 7. Frontend Components — TeamGrid & Cards

- [ ] 7.1 Create packages/client/src/components/teams/TeamCard.tsx — card component showing name, source icon (ZIP/Git/Local), agentCount badge, claudeMdPreview first 2 lines, onClick handler
- [ ] 7.2 Create packages/client/src/components/teams/TeamGrid.tsx — responsive grid layout rendering TeamCard[] from teamStore.teams
- [ ] 7.3 Create packages/client/src/components/teams/EmptyTeamsState.tsx — empty state component with illustration and upload CTA
- [ ] 7.4 Apply Graffiti design system styles (CSS custom properties, fonts) to all team components
- [ ] 7.5 Write unit tests for TeamCard and TeamGrid (mock store, snapshot or behavior tests)

## 8. Frontend Components — TeamUploadDialog

- [ ] 8.1 Create packages/client/src/components/teams/TeamUploadDialog.tsx — modal dialog with 3 tabs (ZIP, Git, Local)
- [ ] 8.2 Implement ZIP tab: file dropzone/picker for .zip files, optional name input, Upload button with loading state
- [ ] 8.3 Implement Git tab: URL text input with validation, optional name input, Import button with loading state
- [ ] 8.4 Implement Local tab: path text input, optional name input, Import button with loading state
- [ ] 8.5 Implement error display within dialog (show API error messages)
- [ ] 8.6 Create packages/client/src/components/teams/TeamUploadButton.tsx — button that opens TeamUploadDialog
- [ ] 8.7 Write unit tests for TeamUploadDialog (form submission, validation, error display)

## 9. Frontend Components — TeamDetailPanel

- [ ] 9.1 Create packages/client/src/components/teams/TeamDetailPanel.tsx — right 360px slide-in overlay with CSS transition
- [ ] 9.2 Implement team metadata display: name, source badge, agentCount, createdAt, fsPath
- [ ] 9.3 Implement CLAUDE.md full content display with react-markdown rendering
- [ ] 9.4 Implement close button (X) and click-outside-to-close behavior
- [ ] 9.5 Implement delete button with confirmation dialog
- [ ] 9.6 Write unit tests for TeamDetailPanel (open/close animation trigger, delete flow)

## 10. TeamsPage Assembly & Integration

- [ ] 10.1 Update packages/client/src/pages/TeamsPage.tsx — compose TeamUploadButton, TeamGrid, TeamDetailPanel, auto-fetch on mount
- [ ] 10.2 Wire TeamGrid card click to selectTeam → open TeamDetailPanel
- [ ] 10.3 Wire TeamUploadDialog success callback to refresh team list
- [ ] 10.4 Wire TeamDetailPanel delete to deleteTeam → close panel → refresh list
- [ ] 10.5 Write integration test: full page render with mocked API, verify upload → list refresh → detail → delete flow

## 11. Verification

- [ ] 11.1 Run full test suite (npm test) and verify all new tests pass with >= 80% coverage
- [ ] 11.2 Run npm run lint and verify no linting errors
- [ ] 11.3 Run npm run build and verify compilation succeeds
- [ ] 11.4 Manual smoke test: start dev servers, upload ZIP, import via Git URL, import via local path, view list, view detail, delete team
