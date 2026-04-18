---
phase: 02-teams-management
plan: 01
subsystem: api
tags: [slug, zip-validation, claude-md, adm-zip, multer, express-validator, tdd]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: Mongoose TeamModel schema, shared Team type, server package structure
provides:
  - slugify() and generateUniqueSlug() for kebab-case slug generation with collision resolution
  - parseName(), parsePreview(), countAgents() for CLAUDE.md content extraction
  - validateZip() with 6 security checks for ZIP upload validation
affects: [02-teams-management, team-service, teams-routes]

# Tech tracking
tech-stack:
  added: [multer, adm-zip, simple-git, express-validator, "@types/multer", "@types/adm-zip"]
  patterns: [vi.mock for Mongoose model mocking, AdmZip in-memory ZIP construction for tests]

key-files:
  created:
    - packages/server/src/utils/slug.ts
    - packages/server/src/utils/claude-md-parser.ts
    - packages/server/src/services/zip-validator.ts
    - packages/server/src/__tests__/slug.test.ts
    - packages/server/src/__tests__/claude-md-parser.test.ts
    - packages/server/src/__tests__/zip-validator.test.ts
  modified:
    - packages/server/package.json
    - package-lock.json

key-decisions:
  - "Used AdmZip entry name manipulation for path traversal tests since addFile() sanitizes paths"
  - "ZIP symlink detection uses Unix attribute bit (0o120000) from entry.header.attr"

patterns-established:
  - "Utility module TDD: vi.mock model imports, test pure functions directly, mock fs/promises for filesystem ops"
  - "ZIP validation pattern: buffer-based validation before extraction, check order matters for security"

requirements-completed: [TEAM-04, TEAM-08]

# Metrics
duration: 5min
completed: 2026-03-23
---

# Phase 02 Plan 01: Backend Utilities and ZIP Validation Summary

**Slug generation, CLAUDE.md parsing, and ZIP validation with 6 security checks using TDD (34 tests passing)**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-23T09:41:15Z
- **Completed:** 2026-03-23T09:46:55Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Slug generation with kebab-case conversion, special char removal, 100-char limit, collision resolution via -2/-3 suffix
- CLAUDE.md parser extracting team name (H1), preview (500 chars), and agent count (.md files under .claude/agents/)
- ZIP validation with 6 security checks: path traversal, symlinks, ZIP bomb (size+count), CLAUDE.md required, empty ZIP
- Single top-level directory auto-detection for GitHub-style ZIPs
- 34 passing TDD tests covering all edge cases

## Task Commits

Each task was committed atomically:

1. **Task 1: Install backend dependencies and create slug + CLAUDE.md parser utilities** - `0166511` (feat)
2. **Task 2: Create ZIP validation module with security checks** - `d64e2f9` (feat)

## Files Created/Modified
- `packages/server/src/utils/slug.ts` - slugify() and generateUniqueSlug() functions
- `packages/server/src/utils/claude-md-parser.ts` - parseName(), parsePreview(), countAgents() functions
- `packages/server/src/services/zip-validator.ts` - validateZip() with ZipValidationResult and ZipValidationOptions types
- `packages/server/src/__tests__/slug.test.ts` - 13 tests for slug utilities
- `packages/server/src/__tests__/claude-md-parser.test.ts` - 12 tests for CLAUDE.md parser
- `packages/server/src/__tests__/zip-validator.test.ts` - 9 tests for ZIP validation
- `packages/server/package.json` - Added multer, adm-zip, simple-git, express-validator dependencies
- `package-lock.json` - Updated lockfile

## Decisions Made
- Used AdmZip entry name manipulation post-creation for path traversal test since AdmZip.addFile() sanitizes `..` paths automatically
- ZIP symlink detection uses Unix attribute bit `(entry.header.attr >>> 16) & 0o120000` rather than checking file content
- countAgents uses fs/promises readdir with withFileTypes for efficient directory scanning

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed path traversal test using AdmZip entry manipulation**
- **Found during:** Task 2 (ZIP validation TDD)
- **Issue:** AdmZip.addFile() sanitizes path traversal characters, making `../../etc/passwd` become `etc/passwd`
- **Fix:** Create entry with normal name, then manipulate entry.entryName directly before calling toBuffer()
- **Files modified:** packages/server/src/__tests__/zip-validator.test.ts
- **Verification:** Test correctly validates that path traversal entries are detected and rejected
- **Committed in:** d64e2f9 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Necessary fix for test correctness. No scope creep.

## Issues Encountered
None beyond the AdmZip path sanitization behavior documented above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All three utility modules ready for TeamService integration (02-02)
- slugify/generateUniqueSlug provides slug generation for team creation
- parseName/parsePreview/countAgents provides CLAUDE.md metadata extraction
- validateZip provides security-validated ZIP upload handling

## Self-Check: PASSED

All 6 created files verified on disk. Both commit hashes (0166511, d64e2f9) verified in git log. SUMMARY file exists.

---
*Phase: 02-teams-management*
*Completed: 2026-03-23*
