---
phase: 11-config-api
plan: 01
subsystem: api
tags: [express, middleware, auth, error-handling, typescript, validation]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: Express app, Mongoose models, shared types, ErrorResponse interface
  - phase: 02-team-mgmt
    provides: ServiceError class (extracted from team-service), handleValidationErrors pattern
provides:
  - AppConfig and ConfigResponse shared type interfaces
  - Standalone ServiceError class in utils/service-error.ts
  - Shared validateRequest middleware (replaces 5x duplicated handleValidationErrors)
  - Optional X-API-Key auth middleware with health endpoint exemption
  - Production-safe error handler (ServiceError, Mongoose ValidationError, generic Error)
affects: [11-config-api, future-api-routes]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Shared middleware pattern: validate-request.ts replaces per-router duplication"
    - "Auth middleware with env-based toggle: skip when API_KEY unset, enforce when set"
    - "Error handler chain: ServiceError -> Mongoose ValidationError -> generic Error"
    - "vi.hoisted pattern for sharing mock classes across vi.mock factories in Vitest"

key-files:
  created:
    - packages/shared/src/types/config.ts
    - packages/server/src/utils/service-error.ts
    - packages/server/src/middleware/validate-request.ts
    - packages/server/src/middleware/auth-middleware.ts
    - packages/server/src/__tests__/validate-request.test.ts
    - packages/server/src/__tests__/auth-middleware.test.ts
    - packages/server/src/__tests__/error-handler.test.ts
  modified:
    - packages/shared/src/index.ts
    - packages/server/src/services/team-service.ts
    - packages/server/src/middleware/error-handler.ts
    - packages/server/src/api/index.ts
    - packages/server/src/api/teams.router.ts
    - packages/server/src/api/workflows.router.ts
    - packages/server/src/api/runs.router.ts
    - packages/server/src/api/chat.router.ts
    - packages/server/src/api/workspace.router.ts

key-decisions:
  - "Extracted ServiceError to utils/service-error.ts with re-export from team-service.ts for backward compatibility"
  - "validateRequest uses 'Request validation failed' message (spec-aligned) vs old 'Invalid request'"
  - "authMiddleware checks req.originalUrl for health exemption (works regardless of mount point)"
  - "Error handler uses unknown->Record cast for spreading Error properties into log metadata"
  - "Used vi.hoisted() in all router tests to share MockServiceError across vi.mock factories"

patterns-established:
  - "Shared middleware: all new validation/auth middleware goes in packages/server/src/middleware/"
  - "ServiceError import: use ../utils/service-error.js (not team-service.js) for new code"
  - "Error handler categories: ServiceError (known) -> Mongoose ValidationError -> generic (500)"

requirements-completed: [CONF-03, CONF-04]

# Metrics
duration: 11min
completed: 2026-03-24
---

# Phase 11 Plan 01: Config API Infrastructure Summary

**Shared middleware infrastructure: validateRequest, authMiddleware, upgraded error handler, and AppConfig/ConfigResponse types with 14 new tests**

## Performance

- **Duration:** 11 min
- **Started:** 2026-03-24T02:31:41Z
- **Completed:** 2026-03-24T02:42:41Z
- **Tasks:** 2
- **Files modified:** 20

## Accomplishments

- Extracted ServiceError to standalone module, eliminating import coupling to team-service
- Created shared validateRequest middleware, removing 5 duplicated handleValidationErrors functions
- Built optional X-API-Key auth middleware with health endpoint exemption and env-based toggle
- Upgraded error handler to properly categorize ServiceError, Mongoose ValidationError, and unknown errors with production stack trace suppression
- Defined AppConfig and ConfigResponse shared types for config management API

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared types, ServiceError extraction, validateRequest and auth middleware** - `5a337a2` (feat)
2. **Task 2: Upgrade error handler + mount auth middleware + wire into app** - `37cccda` (feat)

## Files Created/Modified

- `packages/shared/src/types/config.ts` - AppConfig and ConfigResponse interfaces
- `packages/shared/src/index.ts` - Added config type exports
- `packages/server/src/utils/service-error.ts` - Standalone ServiceError class
- `packages/server/src/services/team-service.ts` - Re-exports ServiceError for backward compat
- `packages/server/src/middleware/validate-request.ts` - Shared validation middleware
- `packages/server/src/middleware/auth-middleware.ts` - Optional X-API-Key auth
- `packages/server/src/middleware/error-handler.ts` - Upgraded with 3-tier error categorization
- `packages/server/src/api/index.ts` - Mounted authMiddleware before all routes
- `packages/server/src/api/teams.router.ts` - Replaced handleValidationErrors + ServiceError import
- `packages/server/src/api/workflows.router.ts` - Replaced handleValidationErrors + ServiceError import
- `packages/server/src/api/runs.router.ts` - Replaced handleValidationErrors + ServiceError import
- `packages/server/src/api/chat.router.ts` - Replaced handleValidationErrors + ServiceError import
- `packages/server/src/api/workspace.router.ts` - Replaced handleValidationErrors + ServiceError import
- `packages/server/src/__tests__/validate-request.test.ts` - 3 tests for validation middleware
- `packages/server/src/__tests__/auth-middleware.test.ts` - 6 tests for auth middleware
- `packages/server/src/__tests__/error-handler.test.ts` - 5 tests for error handler
- `packages/server/src/__tests__/teams.router.test.ts` - Updated mock to use vi.hoisted
- `packages/server/src/__tests__/workflows.router.test.ts` - Updated mock to use vi.hoisted
- `packages/server/src/__tests__/runs.router.test.ts` - Updated mock to use vi.hoisted
- `packages/server/src/__tests__/chat.router.test.ts` - Updated mock to use vi.hoisted
- `packages/server/src/__tests__/workspace-router.test.ts` - Updated mock to use vi.hoisted

## Decisions Made

- **ServiceError extraction with re-export**: Moved class to utils/ but kept re-export from team-service.ts to avoid breaking any indirect imports. New code should import from utils/service-error.js.
- **validateRequest message change**: New middleware uses "Request validation failed" (spec-aligned) instead of the old "Invalid request". This is more descriptive.
- **authMiddleware health exemption via originalUrl**: Checking `req.originalUrl === "/api/v1/health"` works regardless of where the middleware is mounted in the Express chain.
- **Error handler cast pattern**: Used `as unknown as Record<string, unknown>` for spreading Error properties into sanitizeForLog to satisfy TypeScript strict mode.
- **vi.hoisted for test mocks**: Required because Vitest hoists vi.mock calls above all other code. The MockServiceError class must be available at hoist time.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed test mocks after ServiceError import path change**
- **Found during:** Task 2 (router refactoring)
- **Issue:** All 5 router test files mocked ServiceError via `../services/team-service.js`, but routers now import from `../utils/service-error.js`. instanceof checks failed, causing 17 test failures.
- **Fix:** Added `vi.mock("../utils/service-error.js")` with shared MockServiceError class using `vi.hoisted()` pattern in all 5 test files.
- **Files modified:** teams.router.test.ts, workflows.router.test.ts, runs.router.test.ts, chat.router.test.ts, workspace-router.test.ts
- **Verification:** All 375 tests pass
- **Committed in:** 37cccda (Task 2 commit)

**2. [Rule 3 - Blocking] Refactored workspace.router.ts (5th duplicate not in plan)**
- **Found during:** Task 2 (duplicate check)
- **Issue:** Plan listed 4 routers to refactor, but workspace.router.ts also had duplicated handleValidationErrors and imported ServiceError from team-service.
- **Fix:** Applied same refactoring: replaced handleValidationErrors with validateRequest, updated ServiceError import.
- **Files modified:** workspace.router.ts, workspace-router.test.ts
- **Verification:** grep confirms 0 handleValidationErrors remain in api/ directory
- **Committed in:** 37cccda (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both auto-fixes necessary for correctness. Workspace router was an oversight in the plan scope.

## Issues Encountered

None - execution proceeded smoothly after identifying the vi.mock hoisting requirement.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All shared middleware infrastructure is in place for Plan 02 (config routes and router hardening)
- authMiddleware is mounted and active; config endpoint can be added to api/index.ts
- AppConfig and ConfigResponse types are exported from @o-team/shared
- Error handler properly categorizes all known error types
- All 375 server tests pass

## Self-Check: PASSED

- All 8 created files verified on disk
- Both task commits (5a337a2, 37cccda) verified in git log
- All 375 server tests passing

---
*Phase: 11-config-api*
*Completed: 2026-03-24*
