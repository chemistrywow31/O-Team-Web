---
phase: 25-guided-onboarding
plan: 01
subsystem: api
tags: [demo-teams, onboarding, workflow-templates, mongoose]

# Dependency graph
requires:
  - phase: 03-workflow-canvas
    provides: WorkflowService.create and WorkflowModel for template creation
  - phase: 02-team-upload
    provides: TeamModel, TeamService patterns, claude-md-parser utilities
provides:
  - DemoService with loadDemoTeams, createSampleWorkflow, autoSetup
  - 3 bundled demo team CLAUDE.md assets (Scout, Analyst, Advisor)
  - GET /api/v1/config/onboarding-status endpoint
  - Team source type extended with "demo" variant
  - Server startup auto-registration hook
affects: [25-guided-onboarding-plan-02, client-onboarding-ui]

# Tech tracking
tech-stack:
  added: []
  patterns: [bundled-asset-loading, idempotent-registration, server-startup-hooks]

key-files:
  created:
    - packages/server/assets/demo-teams/scout/CLAUDE.md
    - packages/server/assets/demo-teams/analyst/CLAUDE.md
    - packages/server/assets/demo-teams/advisor/CLAUDE.md
    - packages/server/src/services/demo-service.ts
    - packages/server/src/services/demo-service.test.ts
  modified:
    - packages/shared/src/types/team.ts
    - packages/server/src/models/team.model.ts
    - packages/server/src/services/config-service.ts
    - packages/server/src/api/config.router.ts
    - packages/server/src/index.ts

key-decisions:
  - "Used fs.cp recursive for demo team asset copying to data/teams/ directory"
  - "DemoService idempotency via TeamModel.findOne by slug and WorkflowModel.findOne by name+isTemplate"
  - "autoSetup wrapped in try/catch with warn log so demo failure does not crash server"
  - "Team source extended with 'demo' for distinguishing bundled teams from user-imported teams"

patterns-established:
  - "Bundled asset pattern: static files in packages/server/assets/ copied to data/ at runtime"
  - "Idempotent service pattern: check-before-create with slug/name lookup"
  - "Server startup hook pattern: async setup in main() after recoverRuns with non-fatal error handling"

requirements-completed: [ONBOARD-01, ONBOARD-02, ONBOARD-03, ONBOARD-04]

# Metrics
duration: 4min
completed: 2026-03-28
---

# Phase 25 Plan 01: Guided Onboarding Backend Summary

**DemoService with 3 bundled demo teams, Quick Insight sample workflow template, onboarding-status API, and server startup auto-registration**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-28T15:07:02Z
- **Completed:** 2026-03-28T15:11:18Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments
- Created DemoService with idempotent loadDemoTeams (3 bundled teams) and createSampleWorkflow (Quick Insight template with 3 connected nodes)
- Added GET /api/v1/config/onboarding-status endpoint returning needsOnboarding, teamCount, workflowCount
- Hooked DemoService.autoSetup() into server startup for automatic demo content on first launch
- Extended Team source type with "demo" variant for distinguishing bundled teams

## Task Commits

Each task was committed atomically:

1. **Task 1: Demo team assets, DemoService with loadDemoTeams + createSampleWorkflow** - `b8407d7` (feat) - TDD with 7 passing tests
2. **Task 2: Onboarding-status API endpoint and server startup auto-registration hook** - `8ab7bd5` (feat)

## Files Created/Modified
- `packages/server/assets/demo-teams/scout/CLAUDE.md` - Scout research agent definition
- `packages/server/assets/demo-teams/analyst/CLAUDE.md` - Analyst data analysis agent definition
- `packages/server/assets/demo-teams/advisor/CLAUDE.md` - Advisor strategic recommendation agent definition
- `packages/server/src/services/demo-service.ts` - DemoService with loadDemoTeams, createSampleWorkflow, autoSetup
- `packages/server/src/services/demo-service.test.ts` - 7 tests covering creation, idempotency, node config
- `packages/shared/src/types/team.ts` - Extended source union with "demo"
- `packages/server/src/models/team.model.ts` - Extended Mongoose enum with "demo"
- `packages/server/src/services/config-service.ts` - Added getOnboardingStatus method
- `packages/server/src/api/config.router.ts` - Added GET /onboarding-status route
- `packages/server/src/index.ts` - Added DemoService.autoSetup() startup hook

## Decisions Made
- Used fs.cp recursive for demo team asset copying (simple, handles nested dirs)
- DemoService idempotency via slug/name lookup before create (prevents duplicates on repeated calls)
- autoSetup wrapped in try/catch with warn log so demo failure is non-fatal to server startup
- Team source extended with "demo" to distinguish bundled teams from user-imported teams

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Backend infrastructure complete for guided onboarding
- Plan 02 can build client-side onboarding UI consuming the onboarding-status API and DemoService endpoints
- Demo teams and sample workflow will auto-register on first server launch

---
*Phase: 25-guided-onboarding*
*Completed: 2026-03-28*
