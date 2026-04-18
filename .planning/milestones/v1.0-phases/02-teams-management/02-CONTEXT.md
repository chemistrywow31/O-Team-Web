# Phase 2: Teams Management - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-2-teams-management)

<domain>
## Phase Boundary

Phase 2 delivers complete Teams CRUD workflow: users can upload AI agent teams via ZIP, Git clone (HTTPS), or local path (symlink), browse teams in a card grid, view team details including full CLAUDE.md content and agent count, and delete teams with MongoDB + filesystem sync cleanup. Includes ZIP validation (size limit, path traversal protection, ZIP bomb detection, CLAUDE.md requirement) and automatic team name parsing from CLAUDE.md H1.

</domain>

<decisions>
## Implementation Decisions

### Backend - Team Import
- ZIP upload via multer multipart/form-data, extracted with adm-zip
- Git clone via simple-git (HTTPS only, no SSH in v1)
- Local path via fs.symlink (symlink to source directory)
- Team name auto-parsed from CLAUDE.md first H1 line
- Slug generated as kebab-case of name, unique index in MongoDB
- Team stored at DATA_ROOT/teams/{slug}/
- claudeMdPreview: first 500 chars of CLAUDE.md
- agentCount: count of .md files in .claude/agents/ directory

### Backend - Validation
- ZIP size limit: UPLOAD_MAX_MB env (default 100MB)
- Path traversal: reject entries containing ".."
- Symlinks in ZIP: forbidden
- Required file: CLAUDE.md must exist in root
- ZIP bomb protection: maxEntries 5000, maxUncompressedMb 500
- Git URL: must be valid HTTPS URL
- Local path: must be absolute, must exist, must contain CLAUDE.md

### Backend - API Design
- GET /api/v1/teams — list all teams, Response: { teams: Team[] }
- POST /api/v1/teams — create (multipart for ZIP, JSON for git/local), Response 201: { team: Team }
- GET /api/v1/teams/:teamId — detail with claudeMdFull, Response: { team: Team & { claudeMdFull: string } }
- DELETE /api/v1/teams/:teamId — delete MongoDB + filesystem, Response 204
- Error codes: INVALID_ZIP, ZIP_TOO_LARGE, GIT_CLONE_FAILED, LOCAL_PATH_INVALID, TEAM_SLUG_EXISTS, TEAM_NOT_FOUND
- Controller + Service layer separation (TeamService handles business logic)

### Frontend - UI
- TeamsPage with TeamGrid (card list) + TeamUploadDialog (modal with 3 tabs: ZIP/Git/Local)
- TeamDetailPanel: right slide-in 360px, shows TeamMeta + ClaudeMdViewer
- teamStore Zustand: teams[], selectedTeamId, fetchTeams, uploadTeam, deleteTeam, selectTeam
- API client module for HTTP requests

### Claude's Discretion
- Exact multer configuration (temp dir, file size middleware)
- adm-zip vs yauzl choice for ZIP extraction
- Simple-git clone depth and options
- Slug collision handling strategy (append number or reject)
- Card grid responsive layout breakpoints
- Upload progress indication approach

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### OpenSpec Specs (Source of Truth for Requirements)
- `openspec/changes/phase-2-teams-management/proposal.md` — Phase scope and capabilities
- `openspec/changes/phase-2-teams-management/design.md` — Architectural decisions (8 decisions)
- `openspec/changes/phase-2-teams-management/specs/team-upload/spec.md` — ZIP/Git/Local import requirements
- `openspec/changes/phase-2-teams-management/specs/team-crud-api/spec.md` — REST API endpoint specs
- `openspec/changes/phase-2-teams-management/specs/team-validation/spec.md` — Validation rules and security
- `openspec/changes/phase-2-teams-management/specs/team-ui/spec.md` — Frontend UI components

### Technical Spec
- `o-team-technical-spec.md` — Section 5.4 (Teams API), Section 11.3 (ZIP validation), Section 4.1 (Team interface)

### Phase 1 Implementation (Build On)
- `packages/shared/src/types/team.ts` — Team interface definition
- `packages/server/src/models/Team.ts` — Mongoose Team schema
- `packages/server/src/index.ts` — Express server setup
- `packages/server/src/config/env.ts` — Environment configuration
- `packages/server/src/middleware/error-handler.ts` — Error handling pattern
- `packages/client/src/stores/teamStore.ts` — Zustand store shell
- `packages/client/src/pages/TeamsPage.tsx` — Placeholder page
- `packages/client/src/styles/global.css` — Graffiti CSS variables

</canonical_refs>

<specifics>
## Specific Ideas

- ZIP upload uses multipart/form-data with field name "file"
- Git clone body: { source: 'git', gitUrl: string, name?: string }
- Local import body: { source: 'local', localPath: string, name?: string }
- Team detail endpoint returns claudeMdFull (full CLAUDE.md content) in addition to standard Team fields
- Delete must synchronously remove both MongoDB record and DATA_ROOT/teams/{slug}/ directory
- Express-validator for request validation on all endpoints

</specifics>

<deferred>
## Deferred Ideas

- Git SSH clone support (v2 - FEAT-01)
- Team versioning / update (not in v1 scope)
- Team export functionality
- Batch team import

</deferred>

---

*Phase: 02-teams-management*
*Context gathered: 2026-03-23 via OpenSpec artifacts*
