---
phase: 25-guided-onboarding
verified: 2026-03-28T15:22:54Z
status: human_needed
score: 5/5
human_verification:
  - test: "Full onboarding flow walkthrough on fresh database"
    expected: "Overlay appears, 5 steps complete, demo teams loaded, canvas navigated, overlay does not reappear after refresh"
    why_human: "Visual rendering, step transitions, navigation behavior, and localStorage persistence require real browser interaction"
  - test: "Skip onboarding at each step"
    expected: "Overlay closes immediately, localStorage flag set, overlay does not reappear on refresh"
    why_human: "Requires browser interaction and visual confirmation"
  - test: "Load Demo Teams button on TeamsPage"
    expected: "Button visible in header, clicking loads demo teams with loading spinner, success toast appears, team grid refreshes"
    why_human: "Requires visual confirmation of button placement, loading state, and toast feedback"
---

# Phase 25: Guided Onboarding Verification Report

**Phase Goal:** Built-in demo teams, sample workflow, and first-time guided walkthrough for new users
**Verified:** 2026-03-28T15:22:54Z
**Status:** human_needed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| #   | Truth                                                                 | Status   | Evidence                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 3 demo teams (Scout, Analyst, Advisor) bundled as server assets       | VERIFIED | All 3 CLAUDE.md files exist at `packages/server/assets/demo-teams/{scout,analyst,advisor}/CLAUDE.md` with substantive agent definitions (17 lines each)                                                                |
| 2   | Auto-registered on first launch when teams collection is empty        | VERIFIED | `DemoService.autoSetup()` in `index.ts:33` checks `TeamModel.countDocuments() === 0` then calls `loadDemoTeams()` + `createSampleWorkflow()`. Wrapped in try/catch for non-fatal error handling.                       |
| 3   | "Quick Insight" sample workflow template auto-created with demo teams | VERIFIED | `DemoService.createSampleWorkflow()` creates workflow with `name: "Quick Insight"`, `isTemplate: true`, 3 nodes (scout/analyst/advisor), 2 edges, pre-written prompts. Idempotent via `WorkflowModel.findOne`.         |
| 4   | First-time onboarding overlay with step wizard                        | VERIFIED | `OnboardingOverlay.tsx` implements 5-step wizard (Welcome, Load Teams, Success, Canvas Explanation, Complete). `App.tsx` conditionally renders it based on `fetchOnboardingStatus()` API + localStorage check.         |
| 5   | Skip and completion flags stored in localStorage                      | VERIFIED | `localStorage.setItem("oteam:onboarding-complete", "true")` called in `markComplete()` on both skip and completion paths. `App.tsx` checks `localStorage.getItem("oteam:onboarding-complete")` before showing overlay. |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact                                                          | Expected                                                | Status   | Details                                                                                                                                                |
| ----------------------------------------------------------------- | ------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/server/assets/demo-teams/scout/CLAUDE.md`               | Scout demo team definition                              | VERIFIED | 17 lines, research agent with capabilities and instructions                                                                                            |
| `packages/server/assets/demo-teams/analyst/CLAUDE.md`             | Analyst demo team definition                            | VERIFIED | 17 lines, data analysis agent with capabilities and instructions                                                                                       |
| `packages/server/assets/demo-teams/advisor/CLAUDE.md`             | Advisor demo team definition                            | VERIFIED | 17 lines, strategic recommendation agent with capabilities and instructions                                                                            |
| `packages/server/src/services/demo-service.ts`                    | DemoService with loadDemoTeams and createSampleWorkflow | VERIFIED | 196 lines, exports `DemoService` class with `loadDemoTeams`, `createSampleWorkflow`, `autoSetup` methods                                               |
| `packages/server/src/services/demo-service.test.ts`               | Tests for DemoService                                   | VERIFIED | 243 lines, 7 tests all passing (creation, idempotency, file copy, node config, prompts)                                                                |
| `packages/server/src/api/config.router.ts`                        | onboarding-status and load-demo endpoints               | VERIFIED | GET `/onboarding-status` calls `ConfigService.getOnboardingStatus()`, POST `/load-demo` calls `DemoService.loadDemoTeams()` + `createSampleWorkflow()` |
| `packages/server/src/services/config-service.ts`                  | getOnboardingStatus method                              | VERIFIED | Returns `{ needsOnboarding, teamCount, workflowCount }` based on `TeamModel.countDocuments()` and `WorkflowModel.countDocuments()`                     |
| `packages/server/src/index.ts`                                    | Server startup auto-registration hook                   | VERIFIED | `DemoService.autoSetup()` called after `recoverRuns()`, before `httpServer.listen()`, wrapped in try/catch with warn log                               |
| `packages/client/src/lib/onboarding-api.ts`                       | API client for onboarding-status and load-demo-teams    | VERIFIED | Exports `fetchOnboardingStatus` and `loadDemoTeams` using `apiGet`/`apiPost`                                                                           |
| `packages/client/src/components/onboarding/OnboardingOverlay.tsx` | Step wizard overlay component                           | VERIFIED | 191 lines, 5-step wizard with skip/complete, localStorage persistence, navigation, template loading                                                    |
| `packages/client/src/components/onboarding/OnboardingOverlay.css` | Overlay styling                                         | VERIFIED | 116 lines, BEM naming, backdrop, modal, step dots, spinner animation                                                                                   |
| `packages/client/src/App.tsx`                                     | Onboarding mount point                                  | VERIFIED | Imports OnboardingOverlay, checks localStorage + API on mount, conditionally renders overlay                                                           |
| `packages/client/src/pages/TeamsPage.tsx`                         | Load Demo Teams button                                  | VERIFIED | `handleLoadDemo` handler with loading state, success/error toast, button in header and EmptyTeamsState                                                 |
| `packages/shared/src/types/team.ts`                               | Team source union includes "demo"                       | VERIFIED | `source: "zip" \| "git" \| "local" \| "demo"`                                                                                                          |
| `packages/server/src/models/team.model.ts`                        | Mongoose enum includes "demo"                           | VERIFIED | `enum: ["zip", "git", "local", "demo"]`                                                                                                                |
| `packages/client/src/i18n/en.json`                                | EN onboarding translations                              | VERIFIED | 18 onboarding._ keys + 4 teams._ demo keys present                                                                                                     |
| `packages/client/src/i18n/zh-TW.json`                             | zh-TW onboarding translations                           | VERIFIED | 18 onboarding._ keys + 4 teams._ demo keys present                                                                                                     |

### Key Link Verification

| From                    | To                                 | Via                               | Status | Details                                                                                                   |
| ----------------------- | ---------------------------------- | --------------------------------- | ------ | --------------------------------------------------------------------------------------------------------- |
| `demo-service.ts`       | `assets/demo-teams/`               | `fs.readFile + fs.cp`             | WIRED  | Line 51: `fs.readFile(claudeMdPath, "utf-8")`, Line 56: `fs.cp(assetDir, targetDir, { recursive: true })` |
| `demo-service.ts`       | `team.model.ts`                    | `TeamModel.create`                | WIRED  | Line 64: `TeamModel.create({...})`, Line 41: `TeamModel.findOne({ slug })` for idempotency                |
| `demo-service.ts`       | `workflow-service.ts`              | `WorkflowService.create`          | WIRED  | Line 113: `WorkflowService.create({...})` with full workflow data                                         |
| `config.router.ts`      | `config-service.ts`                | `getOnboardingStatus`             | WIRED  | Line 31: `ConfigService.getOnboardingStatus()` in GET /onboarding-status handler                          |
| `index.ts`              | `demo-service.ts`                  | `DemoService.autoSetup()`         | WIRED  | Line 9: import, Line 33: `await DemoService.autoSetup()`                                                  |
| `onboarding-api.ts`     | `/api/v1/config/onboarding-status` | `apiGet`                          | WIRED  | Line 17: `apiGet<OnboardingStatus>("/config/onboarding-status")`                                          |
| `onboarding-api.ts`     | `/api/v1/config/load-demo`         | `apiPost`                         | WIRED  | Line 21: `apiPost<LoadDemoResult>("/config/load-demo", {})`                                               |
| `App.tsx`               | `OnboardingOverlay.tsx`            | conditional render                | WIRED  | Line 7: import, Line 35-37: `{showOnboarding && <OnboardingOverlay onClose={...} />}`                     |
| `OnboardingOverlay.tsx` | `localStorage`                     | `setItem` for skip/complete       | WIRED  | Line 36: `localStorage.setItem(STORAGE_KEY, "true")` via `markComplete()`                                 |
| `config.router.ts`      | `demo-service.ts`                  | POST /load-demo calls DemoService | WIRED  | Line 6: import, Lines 47-48: `DemoService.loadDemoTeams()` + `DemoService.createSampleWorkflow()`         |

### Requirements Coverage

| Requirement | Source Plan | Description                        | Status    | Evidence                                                          |
| ----------- | ----------- | ---------------------------------- | --------- | ----------------------------------------------------------------- |
| ONBOARD-01  | 25-01       | Demo team assets bundled           | SATISFIED | 3 CLAUDE.md files exist with substantive content                  |
| ONBOARD-02  | 25-01       | Idempotent team registration       | SATISFIED | `findOne` slug check before `create`, tested in 7 passing tests   |
| ONBOARD-03  | 25-01       | Sample workflow creation           | SATISFIED | Quick Insight template with 3 nodes, 2 edges, pre-written prompts |
| ONBOARD-04  | 25-01       | Onboarding status API + auto-setup | SATISFIED | GET /onboarding-status endpoint + `autoSetup()` in server startup |
| ONBOARD-05  | 25-02       | Frontend onboarding overlay        | SATISFIED | 5-step wizard component with i18n                                 |
| ONBOARD-06  | 25-02       | Skip/complete persistence          | SATISFIED | localStorage flag `oteam:onboarding-complete`                     |
| ONBOARD-07  | 25-02       | TeamsPage Load Demo button         | SATISFIED | Button in header + EmptyTeamsState with loading/toast             |

Note: ONBOARD-01 through ONBOARD-07 are defined in the plan frontmatter but not found in `.planning/REQUIREMENTS.md`. They originate from the OpenSpec spec at `openspec/changes/cli-parity-enhancements/specs/guided-onboarding/spec.md`.

### Anti-Patterns Found

| File                    | Line | Pattern       | Severity | Impact                                                                                 |
| ----------------------- | ---- | ------------- | -------- | -------------------------------------------------------------------------------------- |
| `demo-service.ts`       | 101  | `return null` | Info     | Intentional: idempotency return when workflow already exists (`Workflow \| null` type) |
| `OnboardingOverlay.tsx` | 172  | `return null` | Info     | Default switch case -- unreachable defensive guard                                     |

No TODO/FIXME/HACK/PLACEHOLDER patterns found. No empty implementations. No hardcoded empty data flowing to rendering. No console.log debug statements.

**Pre-existing TypeScript errors (not introduced by Phase 25):** 25 errors in test files and PdfRenderer.tsx, all in files not modified by Phase 25. Error count is identical before and after Phase 25 commits.

### Test Results

| Suite                  | Tests | Passed | Failed |
| ---------------------- | ----- | ------ | ------ |
| `demo-service.test.ts` | 7     | 7      | 0      |

Server TypeScript compiles cleanly (`tsc --noEmit` exits 0).

### Human Verification Required

### 1. Full Onboarding Flow Walkthrough

**Test:** Start with fresh database (`mongosh --eval "use oteam; db.dropDatabase()"`), start server, open browser to http://localhost:5174.
**Expected:** Onboarding overlay appears with "Welcome to O-Team!" title. Step through all 5 steps: Get Started -> Load Demo Teams (loading spinner, then success) -> Open Canvas (navigates to /canvas) -> Let's Run It! (loads Quick Insight template) -> Start Exploring (overlay closes). Refresh page -- overlay does NOT reappear.
**Why human:** Visual rendering, step transitions, navigation behavior, canvas template loading, and localStorage persistence require real browser interaction.

### 2. Skip Onboarding at Each Step

**Test:** Clear localStorage and refresh. Click "Skip" at step 0, step 1, step 2, and step 3 separately.
**Expected:** Overlay closes immediately. On page refresh, overlay does not reappear.
**Why human:** Requires browser interaction to confirm skip behavior at each step.

### 3. Load Demo Teams Button on TeamsPage

**Test:** Navigate to Teams page. Click "Load Demo Teams" button in the header.
**Expected:** Button shows loading state (text changes to "Loading..."), then success toast appears, team grid refreshes to show 3 demo teams (Scout, Analyst, Advisor). When teams already exist, button still visible but load is idempotent.
**Why human:** Requires visual confirmation of button placement, loading spinner, toast feedback, and team grid refresh.

### 4. Returning User Does Not See Onboarding

**Test:** After completing or skipping onboarding, close and reopen the browser tab.
**Expected:** Onboarding overlay does NOT appear. Page loads directly to normal app state.
**Why human:** Requires browser session persistence verification.

### Gaps Summary

No gaps found. All 5 success criteria from ROADMAP.md are fully implemented and verified at all three levels (existence, substantive implementation, and wiring). The backend provides 3 demo team assets, an idempotent DemoService, onboarding-status and load-demo API endpoints, and automatic setup on first launch. The frontend provides a 5-step onboarding overlay, first-time detection via API + localStorage, a Load Demo Teams button on TeamsPage, and complete i18n in EN and zh-TW.

The only remaining verification is human testing of the visual flow and browser behavior, which cannot be verified programmatically.

---

_Verified: 2026-03-28T15:22:54Z_
_Verifier: Claude (gsd-verifier)_
