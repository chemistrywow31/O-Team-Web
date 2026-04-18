---
phase: 11-config-api
plan: 02
subsystem: api
tags: [express, config, validation, winston, security, typescript]

# Dependency graph
requires:
  - phase: 11-config-api
    provides: AppConfig/ConfigResponse shared types, ServiceError, validateRequest middleware, auth middleware
  - phase: 01-foundation
    provides: Express app, Mongoose models, shared types, logger
  - phase: 02-team-mgmt
    provides: Team router, TeamService, multer upload
  - phase: 03-workflow-builder
    provides: Workflow router, WorkflowService
provides:
  - ConfigService with config.json persistence and API key resolution
  - GET/PUT /api/v1/config endpoints with validation
  - Hardened input validation on teams router (name max 200, gitUrl https-only, localPath absolute)
  - Hardened input validation on workflows router (name max 200 + trim)
  - BIND_HOST=0.0.0.0 security warning on startup
  - Winston apiKey log redaction
affects: [runner, future-phases]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "ConfigService static class pattern: all methods static, config.json at DATA_ROOT"
    - "API key priority resolution: env > config.json > throw"
    - "apiKeyConfigured boolean in ConfigResponse (never expose raw key)"
    - "Winston custom format for sensitive field redaction"
    - "express-validator chains after multer for multipart form validation"

key-files:
  created:
    - packages/server/src/services/config-service.ts
    - packages/server/src/api/config.router.ts
    - packages/server/src/__tests__/config-service.test.ts
    - packages/server/src/__tests__/config-router.test.ts
  modified:
    - packages/server/src/api/index.ts
    - packages/server/src/api/teams.router.ts
    - packages/server/src/api/workflows.router.ts
    - packages/server/src/index.ts
    - packages/server/src/logger.ts
    - packages/server/src/__tests__/teams.router.test.ts
    - packages/server/src/__tests__/workflows.router.test.ts

key-decisions:
  - "ConfigService uses static methods (consistent with TeamService, WorkflowService pattern)"
  - "API key never in ConfigResponse -- converted to boolean apiKeyConfigured"
  - "updateConfig uses Omit<AppConfig, 'apiKey'> to prevent API-level key changes"
  - "express-validator chains placed after multer middleware for multipart body access"
  - "Winston redactSensitive format applied before both production and dev formatters"

patterns-established:
  - "ConfigService pattern: static class with loadConfig/saveConfig/getConfigResponse"
  - "Config.json at DATA_ROOT: defaults merge, malformed JSON fallback"
  - "Sensitive field redaction: winston custom format scans all log objects recursively"

requirements-completed: [CONF-01, CONF-02, CONF-03, CONF-04]

# Metrics
duration: 9min
completed: 2026-03-24
---

# Phase 11 Plan 02: Config API Endpoints Summary

**ConfigService with config.json persistence, GET/PUT /config endpoints, hardened router validation, BIND_HOST warning, and apiKey log redaction with 26 new tests**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-24T02:46:19Z
- **Completed:** 2026-03-24T02:56:05Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- Implemented ConfigService with config.json loading/saving, defaults fallback, malformed JSON recovery
- Built GET/PUT /config API with input validation (uploadMaxMb >= 1, defaultTimeoutSeconds 60-86400)
- API key resolution with env > config.json > throw priority, never exposed in API responses
- Hardened teams router: name max 200 + trim, gitUrl HTTPS-only, localPath absolute path
- Hardened workflows router: name max 200 + trim on POST and PUT
- Added BIND_HOST=0.0.0.0 security warning on startup
- Added Winston apiKey field redaction across all log output

## Task Commits

Each task was committed atomically:

1. **Task 1: ConfigService + config router** - `76a07aa` (test RED), `486d39c` (feat GREEN)
2. **Task 2: Router validation hardening + BIND_HOST + log redaction** - `a58fddb` (test RED), `86f1b42` (feat GREEN)

_TDD: each task has separate test and implementation commits_

## Files Created/Modified

- `packages/server/src/services/config-service.ts` - ConfigService with loadConfig, saveConfig, getConfigResponse, resolvedApiKey, updateConfig
- `packages/server/src/api/config.router.ts` - GET/PUT /config endpoints with validation
- `packages/server/src/api/index.ts` - Mounted configRouter at /api/v1/config
- `packages/server/src/api/teams.router.ts` - Added name max 200, gitUrl https-only, localPath absolute validators
- `packages/server/src/api/workflows.router.ts` - Added name max 200 + trim on POST and PUT
- `packages/server/src/index.ts` - Added BIND_HOST=0.0.0.0 security warning
- `packages/server/src/logger.ts` - Added redactSensitive winston format for apiKey fields
- `packages/server/src/__tests__/config-service.test.ts` - 12 unit tests for ConfigService
- `packages/server/src/__tests__/config-router.test.ts` - 7 integration tests for config API
- `packages/server/src/__tests__/teams.router.test.ts` - 5 new validation tests
- `packages/server/src/__tests__/workflows.router.test.ts` - 2 new validation tests

## Decisions Made

- **ConfigService static methods**: Consistent with TeamService/WorkflowService pattern in the codebase
- **apiKey never in ConfigResponse**: Converted to boolean apiKeyConfigured. updateConfig uses Omit<AppConfig, "apiKey"> to prevent API-level key changes (key can only be set by editing config.json directly)
- **express-validator after multer**: For POST /teams, validation chains placed after multer middleware because multer processes the multipart body first
- **Winston redaction placement**: redactSensitive format applied before both production JSON and dev printf formatters to catch all log output
- **vi.hoisted pattern continued**: Used import-after-mock pattern for config router tests (consistent with Phase 11 Plan 01 pattern)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- This is the FINAL plan of the entire O-Team v1.0 milestone
- All CONF-01 through CONF-04 requirements are now complete
- 401 server tests passing (26 new tests added in this plan)
- Config API is ready for client integration (GET/PUT /api/v1/config)
- All router validation hardened per spec requirements

## Self-Check: PASSED

- All 4 created files verified on disk
- All 4 task commits (76a07aa, 486d39c, a58fddb, 86f1b42) verified in git log
- All 401 server tests passing

---
*Phase: 11-config-api*
*Completed: 2026-03-24*
